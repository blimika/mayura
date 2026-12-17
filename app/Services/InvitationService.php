<?php

namespace App\Services;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventInvitationModeEnum;
use App\Enums\EventStatusEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaSentStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\EventInvitationMail;
use App\Models\Event;
use App\Models\EventInstitutionQuota;
use App\Models\EventRequirement;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use App\Support\AuditLogger;
use App\Support\PhoneNormalizer;
use App\Support\QrCodeRenderer;
use App\Support\SatkerContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class InvitationService
{
    public const string QR_STORAGE_DISK = 'local';

    private const string SAFE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    public function __construct(
        private readonly VisitorService $visitorService,
        private readonly VisitService $visitService,
        private readonly WhatsAppService $whatsAppService,
        private readonly MessageTemplateService $messageTemplateService,
    ) {}

    /**
     * Create a single invitation for an event (enforcing event max_participants & institution quotas).
     *
     * @param  array<string, mixed>  $data
     */
    public function addParticipant(
        Event $event,
        array $data,
        ?User $actor = null,
        ?Request $request = null,
        bool $isPublicConfirmation = false,
    ): Invitation {
        $event->loadMissing('satker');
        /** @var Satker $satker */
        $satker = $event->satker;
        $normalizedPhone = PhoneNormalizer::normalize((string) $data['invitee_phone_wa']);
        $finalPhone = $normalizedPhone !== '' ? $normalizedPhone : trim((string) $data['invitee_phone_wa']);

        return SatkerContext::forSatker($satker->id, function () use ($event, $satker, $data, $finalPhone, $actor, $request, $isPublicConfirmation): Invitation {
            return DB::transaction(function () use ($event, $satker, $data, $finalPhone, $actor, $request, $isPublicConfirmation): Invitation {
                /** @var Event $lockedEvent */
                $lockedEvent = Event::withoutGlobalScope(SatkerScope::class)
                    ->lockForUpdate()
                    ->findOrFail($event->id);

                if ($isPublicConfirmation) {
                    if ($lockedEvent->status !== EventStatusEnum::ACTIVE) {
                        throw ValidationException::withMessages([
                            'event' => ['Kegiatan ini tidak sedang aktif menerima konfirmasi kehadiran.'],
                        ]);
                    }
                    if ($lockedEvent->invitation_mode !== EventInvitationModeEnum::CONFIRMATION) {
                        throw ValidationException::withMessages([
                            'event' => ['Kegiatan ini tidak menggunakan mode konfirmasi kehadiran publik.'],
                        ]);
                    }
                }

                $currentCount = Invitation::withoutGlobalScope(SatkerScope::class)
                    ->where('event_id', $lockedEvent->id)
                    ->count();

                if ($lockedEvent->max_participants !== null && $currentCount >= $lockedEvent->max_participants) {
                    throw ValidationException::withMessages([
                        'invitee_name' => ["Kuota peserta undangan untuk kegiatan ini sudah penuh ({$currentCount}/{$lockedEvent->max_participants}). Tidak dapat menambahkan peserta lagi."],
                    ]);
                }

                $rawInstitution = isset($data['invitee_institution']) && trim((string) $data['invitee_institution']) !== ''
                    ? trim((string) $data['invitee_institution'])
                    : null;
                $requestedQuotaId = isset($data['event_institution_quota_id']) && is_numeric($data['event_institution_quota_id'])
                    ? (int) $data['event_institution_quota_id']
                    : null;

                $quotaRecord = null;
                if ($requestedQuotaId !== null) {
                    $quotaRecord = EventInstitutionQuota::withoutGlobalScope(SatkerScope::class)
                        ->where('event_id', $lockedEvent->id)
                        ->where('id', $requestedQuotaId)
                        ->lockForUpdate()
                        ->first();
                } elseif ($rawInstitution !== null) {
                    $quotaRecord = EventInstitutionQuota::withoutGlobalScope(SatkerScope::class)
                        ->where('event_id', $lockedEvent->id)
                        ->whereRaw('LOWER(institution_name) = ?', [mb_strtolower($rawInstitution)])
                        ->lockForUpdate()
                        ->first();
                }

                if ($isPublicConfirmation) {
                    if ($lockedEvent->lock_institutions) {
                        if (! $quotaRecord instanceof EventInstitutionQuota) {
                            throw ValidationException::withMessages([
                                'event_institution_quota_id' => ['Pilih instansi yang terdaftar pada undangan kegiatan ini (pilihan instansi dikunci).'],
                            ]);
                        }
                    } elseif (! $quotaRecord instanceof EventInstitutionQuota && $rawInstitution === null) {
                        throw ValidationException::withMessages([
                            'invitee_institution' => ['Instansi asal wajib diisi.'],
                        ]);
                    }
                }

                if ($quotaRecord instanceof EventInstitutionQuota) {
                    $usedQuota = Invitation::withoutGlobalScope(SatkerScope::class)
                        ->where('event_id', $lockedEvent->id)
                        ->where('event_institution_quota_id', $quotaRecord->id)
                        ->count();

                    if ($usedQuota >= $quotaRecord->quota) {
                        throw ValidationException::withMessages([
                            'event_institution_quota_id' => ["Kuota undangan untuk instansi \"{$quotaRecord->institution_name}\" sudah penuh ({$usedQuota}/{$quotaRecord->quota})."],
                        ]);
                    }

                    $rawInstitution = $quotaRecord->institution_name;
                }

                $cleanName = trim((string) $data['invitee_name']);

                if ($isPublicConfirmation) {
                    $this->assertPublicConfirmationPhoneAndNameAllowed(
                        $lockedEvent,
                        $finalPhone,
                        $cleanName,
                        $quotaRecord,
                        $rawInstitution,
                    );
                }

                $rawGender = isset($data['invitee_gender']) ? strtoupper(trim((string) $data['invitee_gender'])) : '';
                $gender = in_array($rawGender, ['L', 'P'], true) ? $rawGender : null;

                $position = isset($data['invitee_position']) && trim((string) $data['invitee_position']) !== ''
                    ? trim((string) $data['invitee_position'])
                    : null;

                $email = isset($data['invitee_email']) && trim((string) $data['invitee_email']) !== ''
                    ? trim((string) $data['invitee_email'])
                    : null;

                $invitation = Invitation::query()->create([
                    'satker_id' => $satker->id,
                    'event_id' => $lockedEvent->id,
                    'event_institution_quota_id' => $quotaRecord?->id,
                    'invitee_name' => $cleanName,
                    'invitee_gender' => $gender,
                    'invitee_institution' => $rawInstitution,
                    'invitee_position' => $position,
                    'invitee_phone_wa' => $finalPhone,
                    'invitee_email' => $email,
                    'invite_code' => $this->generateUniqueInviteCode($satker),
                    'qr_token' => $this->generateUniqueQrToken(),
                    'wa_sent_status' => WaSentStatusEnum::PENDING,
                    'confirmed_at' => $isPublicConfirmation ? now() : null,
                    'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
                ]);

                AuditLogger::record(
                    $request,
                    $actor,
                    $isPublicConfirmation ? 'CONFIRM_INVITATION' : 'CREATE',
                    'invitations',
                    $invitation->id,
                    $satker->id,
                    [
                        'event_id' => $lockedEvent->id,
                        'invite_code' => $invitation->invite_code,
                        'invitee_name' => $invitation->invitee_name,
                        'invitee_institution' => $invitation->invitee_institution,
                        'public_confirmation' => $isPublicConfirmation,
                    ],
                );

                return $invitation;
            });
        });
    }

    /**
     * Confirm one or more participants for an institution in a single atomic transaction,
     * allowing 1 shared WhatsApp & 1 shared Email per institution (restricted to 1 institution per WA number)
     * while generating a distinct invitation code & QR token for each participant.
     *
     * @param  array<string, mixed>  $data
     * @return list<Invitation>
     */
    public function confirmPublicParticipants(
        Event $event,
        array $data,
        ?Request $request = null,
    ): array {
        $event->loadMissing('satker');
        /** @var Satker $satker */
        $satker = $event->satker;
        $normalizedPhone = PhoneNormalizer::normalize((string) $data['invitee_phone_wa']);
        $finalPhone = $normalizedPhone !== '' ? $normalizedPhone : trim((string) $data['invitee_phone_wa']);

        /** @var list<array{invitee_name: string, invitee_gender: string, invitee_position?: string|null, invitee_phone_wa?: string|null, invitee_email?: string|null}> $participants */
        $participants = isset($data['participants']) && is_array($data['participants']) && $data['participants'] !== []
            ? array_values($data['participants'])
            : [[
                'invitee_name' => (string) ($data['invitee_name'] ?? ''),
                'invitee_gender' => (string) ($data['invitee_gender'] ?? ''),
                'invitee_position' => $data['invitee_position'] ?? null,
                'invitee_phone_wa' => null,
                'invitee_email' => null,
            ]];

        return SatkerContext::forSatker($satker->id, function () use ($event, $satker, $data, $finalPhone, $participants, $request): array {
            return DB::transaction(function () use ($event, $satker, $data, $finalPhone, $participants, $request): array {
                /** @var Event $lockedEvent */
                $lockedEvent = Event::withoutGlobalScope(SatkerScope::class)
                    ->lockForUpdate()
                    ->findOrFail($event->id);

                if ($lockedEvent->status !== EventStatusEnum::ACTIVE) {
                    throw ValidationException::withMessages([
                        'event' => ['Kegiatan ini tidak sedang aktif menerima konfirmasi kehadiran.'],
                    ]);
                }

                if ($lockedEvent->invitation_mode !== EventInvitationModeEnum::CONFIRMATION) {
                    throw ValidationException::withMessages([
                        'event' => ['Kegiatan ini tidak menggunakan mode konfirmasi kehadiran publik.'],
                    ]);
                }

                $batchCount = count($participants);
                $currentCount = Invitation::withoutGlobalScope(SatkerScope::class)
                    ->where('event_id', $lockedEvent->id)
                    ->count();

                if ($lockedEvent->max_participants !== null && ($currentCount + $batchCount) > $lockedEvent->max_participants) {
                    $remaining = max(0, $lockedEvent->max_participants - $currentCount);

                    throw ValidationException::withMessages([
                        'participants' => ["Jumlah peserta ({$batchCount}) melebihi sisa kuota kegiatan ({$remaining} dari {$lockedEvent->max_participants})."],
                    ]);
                }

                $rawInstitution = isset($data['invitee_institution']) && trim((string) $data['invitee_institution']) !== ''
                    ? trim((string) $data['invitee_institution'])
                    : null;
                $requestedQuotaId = isset($data['event_institution_quota_id']) && is_numeric($data['event_institution_quota_id'])
                    ? (int) $data['event_institution_quota_id']
                    : null;

                $quotaRecord = null;
                if ($requestedQuotaId !== null) {
                    $quotaRecord = EventInstitutionQuota::withoutGlobalScope(SatkerScope::class)
                        ->where('event_id', $lockedEvent->id)
                        ->where('id', $requestedQuotaId)
                        ->lockForUpdate()
                        ->first();
                } elseif ($rawInstitution !== null) {
                    $quotaRecord = EventInstitutionQuota::withoutGlobalScope(SatkerScope::class)
                        ->where('event_id', $lockedEvent->id)
                        ->whereRaw('LOWER(institution_name) = ?', [mb_strtolower($rawInstitution)])
                        ->lockForUpdate()
                        ->first();
                }

                if ($lockedEvent->lock_institutions) {
                    if (! $quotaRecord instanceof EventInstitutionQuota) {
                        throw ValidationException::withMessages([
                            'event_institution_quota_id' => ['Pilih instansi yang terdaftar pada undangan kegiatan ini (pilihan instansi dikunci).'],
                        ]);
                    }
                } elseif (! $quotaRecord instanceof EventInstitutionQuota && $rawInstitution === null) {
                    throw ValidationException::withMessages([
                        'invitee_institution' => ['Instansi asal wajib diisi.'],
                    ]);
                }

                if ($quotaRecord instanceof EventInstitutionQuota) {
                    $usedQuota = Invitation::withoutGlobalScope(SatkerScope::class)
                        ->where('event_id', $lockedEvent->id)
                        ->where('event_institution_quota_id', $quotaRecord->id)
                        ->count();

                    if (($usedQuota + $batchCount) > $quotaRecord->quota) {
                        $remainingInst = max(0, $quotaRecord->quota - $usedQuota);

                        throw ValidationException::withMessages([
                            'event_institution_quota_id' => ["Kuota undangan untuk instansi \"{$quotaRecord->institution_name}\" tidak mencukupi (tersisa {$remainingInst} dari {$quotaRecord->quota})."],
                        ]);
                    }

                    $rawInstitution = $quotaRecord->institution_name;
                }

                $email = isset($data['invitee_email']) && trim((string) $data['invitee_email']) !== ''
                    ? trim((string) $data['invitee_email'])
                    : null;

                $seenNames = [];
                $created = [];

                foreach ($participants as $index => $participant) {
                    $cleanName = trim($participant['invitee_name']);
                    $lowerName = mb_strtolower($cleanName);
                    $isBatch = isset($data['participants']) && is_array($data['participants']);
                    $nameErrorKey = $isBatch
                        ? "participants.{$index}.invitee_name"
                        : 'invitee_name';

                    if (isset($seenNames[$lowerName])) {
                        throw ValidationException::withMessages([
                            $nameErrorKey => ["Nama peserta \"{$cleanName}\" tidak boleh duplikat dalam satu pengajuan."],
                        ]);
                    }
                    $seenNames[$lowerName] = true;

                    $rawCustomPhone = isset($participant['invitee_phone_wa']) && trim((string) $participant['invitee_phone_wa']) !== ''
                        ? trim((string) $participant['invitee_phone_wa'])
                        : null;
                    if ($rawCustomPhone !== null) {
                        $normalizedCustomPhone = PhoneNormalizer::normalize($rawCustomPhone);
                        $participantPhone = $normalizedCustomPhone !== '' ? $normalizedCustomPhone : $rawCustomPhone;
                        $phoneErrorKey = $isBatch
                            ? "participants.{$index}.invitee_phone_wa"
                            : 'invitee_phone_wa';
                    } else {
                        $participantPhone = $finalPhone;
                        $phoneErrorKey = 'invitee_phone_wa';
                    }

                    $participantEmail = isset($participant['invitee_email']) && trim((string) $participant['invitee_email']) !== ''
                        ? trim((string) $participant['invitee_email'])
                        : $email;

                    $this->assertPublicConfirmationPhoneAndNameAllowed(
                        $lockedEvent,
                        $participantPhone,
                        $cleanName,
                        $quotaRecord,
                        $rawInstitution,
                        $nameErrorKey,
                        $phoneErrorKey,
                    );

                    $rawGender = strtoupper(trim($participant['invitee_gender']));
                    $gender = in_array($rawGender, ['L', 'P'], true) ? $rawGender : null;

                    $position = isset($participant['invitee_position']) && trim((string) $participant['invitee_position']) !== ''
                        ? trim((string) $participant['invitee_position'])
                        : null;

                    $invitation = Invitation::query()->create([
                        'satker_id' => $satker->id,
                        'event_id' => $lockedEvent->id,
                        'event_institution_quota_id' => $quotaRecord?->id,
                        'invitee_name' => $cleanName,
                        'invitee_gender' => $gender,
                        'invitee_institution' => $rawInstitution,
                        'invitee_position' => $position,
                        'invitee_phone_wa' => $participantPhone,
                        'invitee_email' => $participantEmail,
                        'invite_code' => $this->generateUniqueInviteCode($satker),
                        'qr_token' => $this->generateUniqueQrToken(),
                        'wa_sent_status' => WaSentStatusEnum::PENDING,
                        'confirmed_at' => now(),
                        'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
                    ]);

                    AuditLogger::record(
                        $request,
                        null,
                        'CONFIRM_INVITATION',
                        'invitations',
                        $invitation->id,
                        $satker->id,
                        [
                            'event_id' => $lockedEvent->id,
                            'invite_code' => $invitation->invite_code,
                            'invitee_name' => $invitation->invitee_name,
                            'invitee_institution' => $invitation->invitee_institution,
                            'public_confirmation' => true,
                        ],
                    );

                    $created[] = $invitation;
                }

                return $created;
            });
        });
    }

    /**
     * Enforce:
     * 1. One WhatsApp number may only be used for ONE institution within an event.
     * 2. Multiple different participant names from the SAME institution may share 1 WhatsApp number & 1 Email.
     * 3. Duplicate participant name within the same institution is rejected.
     */
    private function assertPublicConfirmationPhoneAndNameAllowed(
        Event $lockedEvent,
        string $finalPhone,
        string $cleanName,
        ?EventInstitutionQuota $quotaRecord,
        ?string $rawInstitution,
        string $nameErrorKey = 'invitee_name',
        string $phoneErrorKey = 'invitee_phone_wa',
    ): void {
        $existingWithPhone = Invitation::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $lockedEvent->id)
            ->whereIn('invitee_phone_wa', PhoneNormalizer::lookupCandidates($finalPhone))
            ->get(['id', 'event_institution_quota_id', 'invitee_institution', 'invitee_name']);

        $targetInstitutionLower = $rawInstitution !== null ? mb_strtolower(trim($rawInstitution)) : null;

        foreach ($existingWithPhone as $existing) {
            $sameInstitution = false;

            if ($quotaRecord instanceof EventInstitutionQuota) {
                $sameInstitution = $existing->event_institution_quota_id === $quotaRecord->id
                    || (
                        is_string($existing->invitee_institution)
                        && mb_strtolower(trim($existing->invitee_institution)) === mb_strtolower(trim($quotaRecord->institution_name))
                    );
            } elseif ($targetInstitutionLower !== null && is_string($existing->invitee_institution)) {
                $sameInstitution = mb_strtolower(trim($existing->invitee_institution)) === $targetInstitutionLower;
            }

            if (! $sameInstitution) {
                $existingInstLabel = filled($existing->invitee_institution)
                    ? (string) $existing->invitee_institution
                    : 'instansi lain';

                throw ValidationException::withMessages([
                    $phoneErrorKey => ["Nomor WhatsApp ini sudah digunakan untuk instansi \"{$existingInstLabel}\" pada kegiatan ini. Satu nomor WhatsApp hanya berlaku untuk 1 instansi."],
                ]);
            }
        }

        // Prevent duplicate participant name within the same institution on this event
        $sameInstitutionQuery = Invitation::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $lockedEvent->id)
            ->whereRaw('LOWER(TRIM(invitee_name)) = ?', [mb_strtolower($cleanName)]);

        if ($quotaRecord instanceof EventInstitutionQuota) {
            $sameInstitutionQuery->where(function ($query) use ($quotaRecord): void {
                $query->where('event_institution_quota_id', $quotaRecord->id)
                    ->orWhereRaw('LOWER(TRIM(invitee_institution)) = ?', [mb_strtolower(trim($quotaRecord->institution_name))]);
            });
        } elseif ($targetInstitutionLower !== null) {
            $sameInstitutionQuery->whereRaw('LOWER(TRIM(invitee_institution)) = ?', [$targetInstitutionLower]);
        }

        if ($sameInstitutionQuery->exists()) {
            throw ValidationException::withMessages([
                $nameErrorKey => ["Peserta atas nama \"{$cleanName}\" dari instansi ini sudah terkonfirmasi pada kegiatan ini. Gunakan nama peserta yang berbeda."],
            ]);
        }
    }

    /**
     * Import validated participant rows into an event, skipping duplicates and respecting max_participants quota.
     *
     * @param  list<array{
     *     invitee_name: string,
     *     invitee_gender?: string|null,
     *     invitee_institution: string|null,
     *     invitee_position?: string|null,
     *     invitee_phone_wa: string,
     *     invitee_email?: string|null
     * }>  $rows
     * @return array{imported: int, skipped: int, quota_reached: bool}
     */
    public function importParticipants(
        Event $event,
        array $rows,
        User $actor,
        ?Request $request = null,
    ): array {
        $event->loadMissing('satker');
        /** @var Satker $satker */
        $satker = $event->satker;

        return SatkerContext::forSatker($satker->id, function () use ($event, $satker, $rows, $actor, $request): array {
            return DB::transaction(function () use ($event, $satker, $rows, $actor, $request): array {
                /** @var Event $lockedEvent */
                $lockedEvent = Event::withoutGlobalScope(SatkerScope::class)
                    ->lockForUpdate()
                    ->findOrFail($event->id);

                $existingPhones = Invitation::withoutGlobalScope(SatkerScope::class)
                    ->where('event_id', $lockedEvent->id)
                    ->pluck('invitee_phone_wa')
                    ->map(fn (string $phone): string => PhoneNormalizer::normalize($phone))
                    ->all();

                $currentCount = count($existingPhones);
                $maxParticipants = $lockedEvent->max_participants;
                $seenPhones = array_flip($existingPhones);
                $imported = 0;
                $skipped = 0;
                $quotaReached = false;

                $quotasByLowerName = EventInstitutionQuota::withoutGlobalScope(SatkerScope::class)
                    ->where('event_id', $lockedEvent->id)
                    ->withCount('invitations')
                    ->get()
                    ->keyBy(fn (EventInstitutionQuota $q): string => mb_strtolower($q->institution_name));

                $quotaUsage = [];
                foreach ($quotasByLowerName as $key => $q) {
                    $quotaUsage[$key] = (int) ($q->getAttribute('invitations_count') ?? 0);
                }

                foreach ($rows as $row) {
                    if ($maxParticipants !== null && ($currentCount + $imported) >= $maxParticipants) {
                        $quotaReached = true;
                        $skipped++;

                        continue;
                    }

                    $normalizedPhone = PhoneNormalizer::normalize($row['invitee_phone_wa']);

                    if ($normalizedPhone === '' || isset($seenPhones[$normalizedPhone])) {
                        $skipped++;

                        continue;
                    }

                    $institution = $row['invitee_institution'];
                    $matchedQuota = null;
                    if ($institution !== null && $institution !== '') {
                        $lowerInst = mb_strtolower($institution);
                        if ($quotasByLowerName->has($lowerInst)) {
                            /** @var EventInstitutionQuota $candidateQuota */
                            $candidateQuota = $quotasByLowerName->get($lowerInst);
                            if (($quotaUsage[$lowerInst] ?? 0) >= $candidateQuota->quota) {
                                $skipped++;

                                continue;
                            }
                            $matchedQuota = $candidateQuota;
                            $quotaUsage[$lowerInst] = ($quotaUsage[$lowerInst] ?? 0) + 1;
                        }
                    }

                    $seenPhones[$normalizedPhone] = true;

                    Invitation::query()->create([
                        'satker_id' => $satker->id,
                        'event_id' => $lockedEvent->id,
                        'event_institution_quota_id' => $matchedQuota?->id,
                        'invitee_name' => $row['invitee_name'],
                        'invitee_gender' => $row['invitee_gender'] ?? null,
                        'invitee_institution' => $matchedQuota?->institution_name ?? $institution,
                        'invitee_position' => $row['invitee_position'] ?? null,
                        'invitee_phone_wa' => $normalizedPhone,
                        'invitee_email' => $row['invitee_email'] ?? null,
                        'invite_code' => $this->generateUniqueInviteCode($satker),
                        'qr_token' => $this->generateUniqueQrToken(),
                        'wa_sent_status' => WaSentStatusEnum::PENDING,
                        'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
                    ]);

                    $imported++;
                }

                AuditLogger::record(
                    $request,
                    $actor,
                    'IMPORT',
                    'invitations',
                    $lockedEvent->id,
                    $satker->id,
                    [
                        'event_code' => $lockedEvent->event_code,
                        'imported' => $imported,
                        'skipped' => $skipped,
                        'quota_reached' => $quotaReached,
                    ],
                );

                return [
                    'imported' => $imported,
                    'skipped' => $skipped,
                    'quota_reached' => $quotaReached,
                ];
            });
        });
    }

    /**
     * Render raw QR code image payload (SVG or PNG) for an invitation's 40-char qr_token.
     */
    public function renderQrCode(Invitation $invitation, string $format = 'svg'): string
    {
        return QrCodeRenderer::render($invitation->qr_token, $format, false);
    }

    /**
     * Render and save the invitation QR code as a PNG file in local storage.
     */
    public function storeQrCodePng(Invitation $invitation): string
    {
        $path = "invitations/qr/event-{$invitation->event_id}/qr-{$invitation->invite_code}.png";
        $binary = $this->renderQrCode($invitation, 'png');

        Storage::disk(self::QR_STORAGE_DISK)->put($path, $binary);

        return $path;
    }

    /**
     * Save a participant's PNG signature after check-in.
     */
    public function saveSignature(
        Invitation $invitation,
        string $base64DataUrl,
        ?User $actor = null,
        ?Request $request = null,
    ): Invitation {
        if ($invitation->checkin_status !== CheckinStatusEnum::HADIR) {
            throw ValidationException::withMessages([
                'signature_data' => ['Peserta harus melakukan check-in terlebih dahulu sebelum membubuhkan tanda tangan.'],
            ]);
        }

        $trimmed = trim($base64DataUrl);
        if (! preg_match('/^data:image\/png;base64,([A-Za-z0-9+\/=\r\n]+)$/', $trimmed, $matches)) {
            throw ValidationException::withMessages([
                'signature_data' => ['Format tanda tangan harus berupa gambar PNG yang valid.'],
            ]);
        }

        $binary = base64_decode($matches[1], true);
        if (! is_string($binary) || strlen($binary) < 64 || ! str_starts_with($binary, "\x89PNG")) {
            throw ValidationException::withMessages([
                'signature_data' => ['Data tanda tangan PNG tidak valid atau kosong.'],
            ]);
        }

        if (strlen($binary) > 2 * 1024 * 1024) {
            throw ValidationException::withMessages([
                'signature_data' => ['Ukuran file tanda tangan melebihi batas maksimal 2 MB.'],
            ]);
        }

        $path = "invitations/signatures/event-{$invitation->event_id}/sig-{$invitation->id}.png";
        Storage::disk(self::QR_STORAGE_DISK)->put($path, $binary);

        $invitation->update([
            'signature_path' => $path,
            'signed_at' => now(),
        ]);

        AuditLogger::record(
            $request,
            $actor,
            'SIGN_INVITATION',
            'invitations',
            $invitation->id,
            $invitation->satker_id,
            [
                'event_id' => $invitation->event_id,
                'invite_code' => $invitation->invite_code,
                'invitee_name' => $invitation->invitee_name,
            ],
        );

        return $invitation->refresh();
    }

    /**
     * Find the uploaded Official Invitation requirement for an event, if configured and uploaded.
     */
    public function resolveOfficialInvitationRequirement(?Event $event): ?EventRequirement
    {
        if (! $event instanceof Event) {
            return null;
        }

        $requirements = $event->relationLoaded('requirements')
            ? $event->requirements
            : EventRequirement::withoutGlobalScope(SatkerScope::class)
                ->where('event_id', $event->id)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();

        return $requirements->first(
            fn (EventRequirement $req): bool => $req->isOfficialInvitation() && $req->hasUploadedFile(),
        );
    }

    /**
     * Queue WhatsApp invitation notification (stores QR Code PNG in storage, sends as binary file attachment,
     * and also sends email with QR PNG attachment when invitee_email is present).
     */
    public function queueWhatsApp(Invitation $invitation, ?User $actor = null, ?Request $request = null): WaNotificationLog
    {
        $invitation->loadMissing(['event.requirements', 'satker']);

        /** @var Event $event */
        $event = $invitation->event;
        /** @var Satker $satker */
        $satker = $invitation->satker;

        return SatkerContext::forSatker($satker->id, function () use ($invitation, $event, $satker, $actor, $request): WaNotificationLog {
            return DB::transaction(function () use ($invitation, $event, $satker, $actor, $request): WaNotificationLog {
                $qrPngPath = $this->storeQrCodePng($invitation);

                $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');
                $timeWindow = substr($event->start_time, 0, 5);
                if (is_string($event->end_time) && $event->end_time !== '') {
                    $timeWindow .= ' - '.substr($event->end_time, 0, 5);
                }

                $roleLine = implode(' — ', array_filter([
                    $invitation->invitee_position,
                    $invitation->invitee_institution,
                ]));

                $officialRequirement = $this->resolveOfficialInvitationRequirement($event);
                $officialInvitationUrl = $officialRequirement instanceof EventRequirement
                    ? route('public.invitations.official-document', ['token' => $invitation->qr_token])
                    : null;
                $officialInvitationSection = $officialInvitationUrl !== null
                    ? "\n\nSurat Undangan Resmi (PDF): {$officialInvitationUrl}"
                    : '';

                $messageBody = $this->messageTemplateService->renderWhatsApp(
                    $satker,
                    WaTemplateTypeEnum::UNDANGAN,
                    [
                        'app_name' => $appName,
                        'satker_code' => $satker->code,
                        'satker_name' => $satker->name,
                        'invitee_name' => $invitation->invitee_name,
                        'invitee_position' => (string) ($invitation->invitee_position ?? ''),
                        'invitee_institution' => (string) ($invitation->invitee_institution ?? ''),
                        'role_line' => $roleLine,
                        'role_line_paren' => $roleLine !== '' ? " ({$roleLine})" : '',
                        'event_title' => $event->title,
                        'event_date' => $event->event_date->format('d/m/Y'),
                        'event_time' => $timeWindow,
                        'event_location' => $event->location,
                        'invite_code' => $invitation->invite_code,
                        'official_invitation_url' => $officialInvitationUrl ?? '',
                        'official_invitation_section' => $officialInvitationSection,
                    ],
                );

                if ($officialInvitationUrl !== null && ! str_contains($messageBody, $officialInvitationUrl)) {
                    $messageBody .= $officialInvitationSection;
                }

                $log = $this->whatsAppService->dispatch(
                    $satker,
                    $invitation->invitee_phone_wa,
                    WaTemplateTypeEnum::UNDANGAN,
                    $messageBody,
                    null,
                    $qrPngPath,
                );

                $emailSentAt = $invitation->email_sent_at;
                if (filled($invitation->invitee_email)) {
                    try {
                        Mail::to((string) $invitation->invitee_email)->send(new EventInvitationMail($invitation, $qrPngPath));
                        $emailSentAt = now();
                    } catch (Throwable $exception) {
                        Log::warning('[MAYURA Mail] Gagal mengirim email undangan event.', [
                            'invitation_id' => $invitation->id,
                            'email' => $invitation->invitee_email,
                            'error' => $exception->getMessage(),
                        ]);
                    }
                }

                $isFailed = $log->status === WaLogStatusEnum::FAILED;
                $invitation->update([
                    'wa_sent_status' => $isFailed ? WaSentStatusEnum::FAILED : WaSentStatusEnum::SENT,
                    'wa_sent_at' => $isFailed ? null : ($log->sent_at ?? now()),
                    'email_sent_at' => $emailSentAt,
                ]);

                AuditLogger::record(
                    $request,
                    $actor,
                    'QUEUE_WA_INVITATION',
                    'invitations',
                    $invitation->id,
                    $satker->id,
                    [
                        'invite_code' => $invitation->invite_code,
                        'recipient_phone' => $invitation->invitee_phone_wa,
                        'recipient_email' => $invitation->invitee_email,
                        'email_sent' => $emailSentAt !== null,
                    ],
                );

                return $log;
            });
        });
    }

    /**
     * Queue WhatsApp (& Email) notifications for all pending/failed invitations of an event.
     */
    public function queueAllWhatsApp(Event $event, User $actor, ?Request $request = null): int
    {
        $invitations = Invitation::query()
            ->where('event_id', $event->id)
            ->whereIn('wa_sent_status', [WaSentStatusEnum::PENDING->value, WaSentStatusEnum::FAILED->value])
            ->get();

        foreach ($invitations as $invitation) {
            $this->queueWhatsApp($invitation, $actor, $request);
        }

        return $invitations->count();
    }

    /**
     * Verify check-in via qr_token or invite_code with strict validation rules.
     *
     * @return array<string, mixed>
     */
    public function verifyCheckIn(
        string $codeInput,
        User $actor,
        bool $confirmDifferentDate = false,
        ?Request $request = null,
        ?Event $expectedEvent = null,
        bool $forceCheckin = false,
    ): array {
        $trimmed = trim($codeInput);

        if ($trimmed === '') {
            return [
                'outcome' => 'NOT_FOUND',
                'http_status' => 404,
                'message' => 'Kode undangan atau QR token tidak boleh kosong.',
            ];
        }

        $normalizedCode = strtoupper($trimmed);

        /** @var Invitation|null $invitation */
        $invitation = Invitation::withoutGlobalScope(SatkerScope::class)
            ->with(['event', 'satker', 'verifier'])
            ->where(function ($query) use ($trimmed, $normalizedCode): void {
                $query->where('qr_token', $trimmed)
                    ->orWhere('invite_code', $normalizedCode);
            })
            ->first();

        if (! $invitation instanceof Invitation) {
            return [
                'outcome' => 'NOT_FOUND',
                'http_status' => 404,
                'message' => 'Undangan tidak ditemukan. Periksa kembali QR Code atau kode undangan.',
            ];
        }

        // 1. Validate Satker ownership
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $activeSatkerId = SatkerContext::currentId();
        $expectedSatkerId = $isSuperAdmin ? $activeSatkerId : $actor->satker_id;

        if ($expectedSatkerId !== null && $invitation->satker_id !== $expectedSatkerId) {
            return [
                'outcome' => 'WRONG_SATKER',
                'http_status' => 403,
                'message' => 'Undangan ini milik satker lain dan tidak dapat diverifikasi pada satker aktif.',
            ];
        }

        $event = $invitation->event;

        // 1b. If scanning from a specific Event Detail page, enforce that the ticket belongs to that event
        if ($expectedEvent instanceof Event && $invitation->event_id !== $expectedEvent->id) {
            return [
                'outcome' => 'WRONG_EVENT',
                'http_status' => 422,
                'message' => "Undangan {$invitation->invitee_name} ({$invitation->invite_code}) terdaftar untuk kegiatan lain: \"{$event?->title}\" ({$event?->event_code}), bukan kegiatan ini.",
                'invitation' => $event instanceof Event ? $this->formatInvitationSummary($invitation, $event) : null,
            ];
        }

        // 2. Validate Event status must be ACTIVE
        if (! $event instanceof Event || $event->status !== EventStatusEnum::ACTIVE) {
            $statusLabel = $event instanceof Event ? $event->status->value : 'TIDAK VALID';

            return [
                'outcome' => 'EVENT_INACTIVE',
                'http_status' => 422,
                'message' => "Event \"{$event?->title}\" berstatus {$statusLabel}. Hanya event ACTIVE yang dapat menerima check-in.",
            ];
        }

        // 3. Prevent double check-in with informative previous details
        if ($invitation->checkin_status === CheckinStatusEnum::HADIR) {
            $previousTime = $invitation->checkin_at?->format('d/m/Y H:i') ?? '-';
            $verifierName = $invitation->verifier->full_name ?? 'Petugas';

            return [
                'outcome' => 'ALREADY_CHECKED_IN',
                'http_status' => 409,
                'message' => "Tamu {$invitation->invitee_name} ({$invitation->invite_code}) sudah melakukan check-in sebelumnya pada {$previousTime} oleh {$verifierName}.",
                'invitation' => $this->formatInvitationSummary($invitation, $event),
                'previous_checkin' => [
                    'checkin_at' => $invitation->checkin_at?->toIso8601String(),
                    'verified_by' => $verifierName,
                ],
            ];
        }

        // 4. Warn if event_date is not today and user hasn't confirmed override
        if (! $event->event_date->isToday() && ! $confirmDifferentDate && ! $forceCheckin) {
            return [
                'outcome' => 'DATE_WARNING',
                'http_status' => 422,
                'requires_confirmation' => true,
                'submitted_code' => $trimmed,
                'message' => "Tanggal kegiatan \"{$event->title}\" adalah {$event->event_date->format('d/m/Y')} (bukan hari ini). Konfirmasi untuk tetap melanjutkan check-in.",
                'invitation' => $this->formatInvitationSummary($invitation, $event),
            ];
        }

        // 5. Execute atomic check-in + visitor upsert + UNDANGAN daily visit creation
        /** @var Satker $satker */
        $satker = $invitation->satker;

        return SatkerContext::forSatker($satker->id, function () use ($invitation, $event, $satker, $actor, $request, $forceCheckin): array {
            return DB::transaction(function () use ($invitation, $event, $satker, $actor, $request, $forceCheckin): array {
                /** @var Invitation $locked */
                $locked = Invitation::withoutGlobalScope(SatkerScope::class)
                    ->with('verifier')
                    ->lockForUpdate()
                    ->findOrFail($invitation->id);

                if ($locked->checkin_status === CheckinStatusEnum::HADIR) {
                    $previousTime = $locked->checkin_at?->format('d/m/Y H:i') ?? '-';
                    $verifierName = $locked->verifier->full_name ?? 'Petugas';

                    return [
                        'outcome' => 'ALREADY_CHECKED_IN',
                        'http_status' => 409,
                        'message' => "Tamu {$locked->invitee_name} sudah check-in pada {$previousTime} oleh {$verifierName}.",
                        'invitation' => $this->formatInvitationSummary($locked, $event),
                    ];
                }

                $existingVisitor = $this->visitorService->lookupByPhone($satker, $locked->invitee_phone_wa);

                $institutionType = $existingVisitor instanceof Visitor
                    ? $existingVisitor->institution_type->value
                    : ($locked->invitee_institution ? InstitutionTypeEnum::OPD_PEMERINTAH->value : InstitutionTypeEnum::UMUM->value);

                $visitor = $this->visitorService->upsert($satker, [
                    'phone_wa' => $locked->invitee_phone_wa,
                    'full_name' => $locked->invitee_name,
                    'email' => $locked->invitee_email ?? $existingVisitor?->email,
                    'gender' => $locked->invitee_gender ?? $existingVisitor?->gender?->value,
                    'birth_year' => $existingVisitor?->birth_year,
                    'institution_type' => $institutionType,
                    'institution_name' => $locked->invitee_institution ?? $existingVisitor?->institution_name,
                    'occupation' => $existingVisitor?->occupation,
                    'education' => $existingVisitor?->education,
                    'address' => $existingVisitor?->address,
                ]);

                $checkedInAt = now();

                $locked->update([
                    'visitor_id' => $visitor->id,
                    'checkin_status' => CheckinStatusEnum::HADIR,
                    'checkin_at' => $checkedInAt,
                    'verified_by' => $actor->id,
                ]);

                $visit = Visit::query()->create([
                    'satker_id' => $satker->id,
                    'visit_code' => $this->visitService->nextDailyVisitCode($satker),
                    'visitor_id' => $visitor->id,
                    'visit_category' => VisitCategoryEnum::UNDANGAN,
                    'invitation_id' => $locked->id,
                    'target_unit_id' => $event->unit_id,
                    'purpose_detail' => "Kehadiran Undangan: {$event->title} ({$event->event_code})",
                    'status' => VisitStatusEnum::SELESAI,
                    'checkin_at' => $checkedInAt,
                    'checkout_at' => $checkedInAt,
                    'handled_by' => $actor->id,
                ]);

                AuditLogger::record(
                    $request,
                    $actor,
                    'VERIFY_CHECKIN',
                    'invitations',
                    $locked->id,
                    $satker->id,
                    [
                        'invite_code' => $locked->invite_code,
                        'event_code' => $event->event_code,
                        'visit_code' => $visit->visit_code,
                        'force_checkin' => $forceCheckin,
                    ],
                );

                $locked->refresh()->load('verifier');

                $prefix = $forceCheckin ? 'Check-in paksa berhasil' : 'Check-in berhasil';

                return [
                    'outcome' => 'VERIFIED',
                    'http_status' => 200,
                    'message' => $event->requires_signature
                        ? "{$prefix}: {$locked->invitee_name} ({$locked->invite_code}). Silakan lanjutkan dengan tanda tangan peserta."
                        : "{$prefix}: {$locked->invitee_name} ({$locked->invite_code}). Kehadiran telah tercatat.",
                    'invitation' => $this->formatInvitationSummary($locked, $event),
                    'visit' => [
                        'id' => $visit->id,
                        'visit_code' => $visit->visit_code,
                        'checkin_at' => $visit->checkin_at->toIso8601String(),
                    ],
                ];
            });
        });
    }

    /**
     * Public self-check-in by participant using their reservation/invite code on their own device.
     * When the event requires a signature, the visitor is prompted to sign on their device right after check-in.
     *
     * @return array<string, mixed>
     */
    public function selfCheckIn(
        Event $event,
        string $codeInput,
        ?Request $request = null,
    ): array {
        $trimmed = trim($codeInput);

        if ($trimmed === '') {
            return [
                'outcome' => 'NOT_FOUND',
                'http_status' => 422,
                'message' => 'Kode reservasi / undangan wajib diisi.',
            ];
        }

        if ($event->status !== EventStatusEnum::ACTIVE) {
            return [
                'outcome' => 'EVENT_INACTIVE',
                'http_status' => 422,
                'message' => "Presensi mandiri untuk kegiatan \"{$event->title}\" sedang tidak aktif (status: {$event->status->label()}).",
            ];
        }

        $normalizedCode = strtoupper($trimmed);

        /** @var Invitation|null $invitation */
        $invitation = Invitation::withoutGlobalScope(SatkerScope::class)
            ->with(['event', 'satker', 'verifier'])
            ->where(function ($query) use ($trimmed, $normalizedCode): void {
                $query->where('qr_token', $trimmed)
                    ->orWhere('invite_code', $normalizedCode);
            })
            ->first();

        if (! $invitation instanceof Invitation) {
            return [
                'outcome' => 'NOT_FOUND',
                'http_status' => 404,
                'message' => 'Kode reservasi tidak ditemukan. Periksa kembali kode undangan Anda.',
            ];
        }

        if ($invitation->event_id !== $event->id) {
            return [
                'outcome' => 'WRONG_EVENT',
                'http_status' => 422,
                'message' => 'Kode reservasi tersebut terdaftar untuk kegiatan lain, bukan kegiatan ini.',
            ];
        }

        if ($invitation->checkin_status === CheckinStatusEnum::HADIR) {
            $previousTime = $invitation->checkin_at?->format('d/m/Y H:i') ?? '-';
            $needsSignature = $event->requires_signature && ! $invitation->hasSignature();

            return [
                'outcome' => 'ALREADY_CHECKED_IN',
                'http_status' => 409,
                'needs_signature' => $needsSignature,
                'signature_token' => $needsSignature ? $invitation->qr_token : null,
                'message' => $needsSignature
                    ? "Kehadiran atas nama {$invitation->invitee_name} ({$invitation->invite_code}) sudah tercatat pada {$previousTime}, namun tanda tangan belum dibubuhkan. Silakan lengkapi tanda tangan di bawah ini."
                    : "Kehadiran atas nama {$invitation->invitee_name} ({$invitation->invite_code}) sudah tercatat sebelumnya pada {$previousTime}.",
                'invitation' => $this->formatPublicInvitationSummary($invitation, $event),
            ];
        }

        $event->loadMissing('satker');
        /** @var Satker $satker */
        $satker = $event->satker;

        return SatkerContext::forSatker($satker->id, function () use ($invitation, $event, $satker, $request): array {
            return DB::transaction(function () use ($invitation, $event, $satker, $request): array {
                /** @var Invitation $locked */
                $locked = Invitation::withoutGlobalScope(SatkerScope::class)
                    ->lockForUpdate()
                    ->findOrFail($invitation->id);

                if ($locked->checkin_status === CheckinStatusEnum::HADIR) {
                    $previousTime = $locked->checkin_at?->format('d/m/Y H:i') ?? '-';
                    $needsSignature = $event->requires_signature && ! $locked->hasSignature();

                    return [
                        'outcome' => 'ALREADY_CHECKED_IN',
                        'http_status' => 409,
                        'needs_signature' => $needsSignature,
                        'signature_token' => $needsSignature ? $locked->qr_token : null,
                        'message' => $needsSignature
                            ? "Kehadiran atas nama {$locked->invitee_name} ({$locked->invite_code}) sudah tercatat pada {$previousTime}, namun tanda tangan belum dibubuhkan. Silakan lengkapi tanda tangan di bawah ini."
                            : "Kehadiran atas nama {$locked->invitee_name} ({$locked->invite_code}) sudah tercatat sebelumnya pada {$previousTime}.",
                        'invitation' => $this->formatPublicInvitationSummary($locked, $event),
                    ];
                }

                $existingVisitor = $this->visitorService->lookupByPhone($satker, $locked->invitee_phone_wa);

                $institutionType = $existingVisitor instanceof Visitor
                    ? $existingVisitor->institution_type->value
                    : ($locked->invitee_institution ? InstitutionTypeEnum::OPD_PEMERINTAH->value : InstitutionTypeEnum::UMUM->value);

                $visitor = $this->visitorService->upsert($satker, [
                    'phone_wa' => $locked->invitee_phone_wa,
                    'full_name' => $locked->invitee_name,
                    'email' => $locked->invitee_email ?? $existingVisitor?->email,
                    'gender' => $locked->invitee_gender ?? $existingVisitor?->gender?->value,
                    'birth_year' => $existingVisitor?->birth_year,
                    'institution_type' => $institutionType,
                    'institution_name' => $locked->invitee_institution ?? $existingVisitor?->institution_name,
                    'occupation' => $existingVisitor?->occupation,
                    'education' => $existingVisitor?->education,
                    'address' => $existingVisitor?->address,
                ]);

                $checkedInAt = now();

                $locked->update([
                    'visitor_id' => $visitor->id,
                    'checkin_status' => CheckinStatusEnum::HADIR,
                    'checkin_at' => $checkedInAt,
                    'verified_by' => null,
                ]);

                $visit = Visit::query()->create([
                    'satker_id' => $satker->id,
                    'visit_code' => $this->visitService->nextDailyVisitCode($satker),
                    'visitor_id' => $visitor->id,
                    'visit_category' => VisitCategoryEnum::UNDANGAN,
                    'invitation_id' => $locked->id,
                    'target_unit_id' => $event->unit_id,
                    'purpose_detail' => "Kehadiran Undangan (Presensi Mandiri): {$event->title} ({$event->event_code})",
                    'status' => VisitStatusEnum::SELESAI,
                    'checkin_at' => $checkedInAt,
                    'checkout_at' => $checkedInAt,
                    'handled_by' => null,
                ]);

                AuditLogger::record(
                    $request,
                    null,
                    'SELF_CHECKIN',
                    'invitations',
                    $locked->id,
                    $satker->id,
                    [
                        'invite_code' => $locked->invite_code,
                        'event_code' => $event->event_code,
                        'visit_code' => $visit->visit_code,
                    ],
                );

                $locked->refresh();
                $needsSignature = $event->requires_signature && ! $locked->hasSignature();

                return [
                    'outcome' => 'VERIFIED',
                    'http_status' => 200,
                    'needs_signature' => $needsSignature,
                    'signature_token' => $needsSignature ? $locked->qr_token : null,
                    'message' => $needsSignature
                        ? "Presensi berhasil atas nama {$locked->invitee_name}. Silakan bubuhkan tanda tangan Anda di bawah ini untuk melengkapi daftar hadir."
                        : "Presensi berhasil atas nama {$locked->invitee_name}. Selamat mengikuti kegiatan!",
                    'invitation' => $this->formatPublicInvitationSummary($locked, $event),
                    'visit' => [
                        'visit_code' => $visit->visit_code,
                        'checkin_at' => $visit->checkin_at->toIso8601String(),
                    ],
                ];
            });
        });
    }

    /**
     * Minimal, privacy-safe summary for public self-check-in feedback.
     *
     * @return array<string, mixed>
     */
    private function formatPublicInvitationSummary(Invitation $invitation, Event $event): array
    {
        return [
            'invitee_name' => $invitation->invitee_name,
            'invitee_institution' => $invitation->invitee_institution,
            'invitee_position' => $invitation->invitee_position,
            'invite_code' => $invitation->invite_code,
            'checkin_status' => $invitation->checkin_status->value,
            'checkin_at' => $invitation->checkin_at?->toIso8601String(),
            'has_signature' => $invitation->hasSignature(),
            'signed_at' => $invitation->signed_at?->toIso8601String(),
            'event' => [
                'event_code' => $event->event_code,
                'title' => $event->title,
                'requires_signature' => $event->requires_signature,
            ],
        ];
    }

    private function generateUniqueInviteCode(Satker $satker): string
    {
        $prefix = $this->satkerPrefix($satker);
        $alphabetLength = strlen(self::SAFE_ALPHABET);

        do {
            $suffix = '';
            for ($i = 0; $i < 4; $i++) {
                $suffix .= self::SAFE_ALPHABET[random_int(0, $alphabetLength - 1)];
            }
            $code = "{$prefix}-{$suffix}";
        } while (Invitation::withoutGlobalScope(SatkerScope::class)->where('invite_code', $code)->exists());

        return $code;
    }

    private function generateUniqueQrToken(): string
    {
        do {
            $token = bin2hex(random_bytes(20));
        } while (Invitation::withoutGlobalScope(SatkerScope::class)->where('qr_token', $token)->exists());

        return $token;
    }

    private function satkerPrefix(Satker $satker): string
    {
        $letters = strtoupper(preg_replace('/[^A-Za-z]/', '', $satker->slug) ?? '');
        $sanitized = str_replace(['I', 'L', 'O'], ['Y', 'Z', 'X'], $letters);

        if (strlen($sanitized) >= 3) {
            return substr($sanitized, 0, 3);
        }

        return str_pad($sanitized, 3, 'M');
    }

    /**
     * @return array<string, mixed>
     */
    private function formatInvitationSummary(Invitation $invitation, Event $event): array
    {
        return [
            'id' => $invitation->id,
            'invitee_name' => $invitation->invitee_name,
            'invitee_gender' => $invitation->invitee_gender,
            'invitee_institution' => $invitation->invitee_institution,
            'invitee_position' => $invitation->invitee_position,
            'invitee_phone_wa' => $invitation->invitee_phone_wa,
            'invitee_email' => $invitation->invitee_email,
            'invite_code' => $invitation->invite_code,
            'checkin_status' => $invitation->checkin_status->value,
            'checkin_at' => $invitation->checkin_at?->toIso8601String(),
            'verified_by' => $invitation->verifier?->full_name,
            'has_signature' => $invitation->hasSignature(),
            'signed_at' => $invitation->signed_at?->toIso8601String(),
            'signature_url' => $invitation->hasSignature()
                ? route('invitations.signature.show', $invitation->id)
                : null,
            'event' => [
                'id' => $event->id,
                'event_code' => $event->event_code,
                'title' => $event->title,
                'event_date' => $event->event_date->format('Y-m-d'),
                'location' => $event->location,
                'requires_signature' => $event->requires_signature,
            ],
        ];
    }
}
