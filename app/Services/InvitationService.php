<?php

namespace App\Services;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventStatusEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaSentStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\Event;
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

class InvitationService
{
    private const string SAFE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

    public function __construct(
        private readonly VisitorService $visitorService,
        private readonly VisitService $visitService,
        private readonly WhatsAppService $whatsAppService,
    ) {}

    /**
     * Create a single invitation for an event.
     *
     * @param  array<string, mixed>  $data
     */
    public function addParticipant(
        Event $event,
        array $data,
        ?User $actor = null,
        ?Request $request = null,
    ): Invitation {
        $event->loadMissing('satker');
        /** @var Satker $satker */
        $satker = $event->satker;
        $normalizedPhone = PhoneNormalizer::normalize((string) $data['invitee_phone_wa']);

        return SatkerContext::forSatker($satker->id, function () use ($event, $satker, $data, $normalizedPhone, $actor, $request): Invitation {
            $invitation = Invitation::query()->create([
                'satker_id' => $satker->id,
                'event_id' => $event->id,
                'invitee_name' => trim((string) $data['invitee_name']),
                'invitee_institution' => isset($data['invitee_institution']) && trim((string) $data['invitee_institution']) !== ''
                    ? trim((string) $data['invitee_institution'])
                    : null,
                'invitee_phone_wa' => $normalizedPhone !== '' ? $normalizedPhone : trim((string) $data['invitee_phone_wa']),
                'invite_code' => $this->generateUniqueInviteCode($satker),
                'qr_token' => $this->generateUniqueQrToken(),
                'wa_sent_status' => WaSentStatusEnum::PENDING,
                'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
            ]);

            AuditLogger::record(
                $request,
                $actor,
                'CREATE',
                'invitations',
                $invitation->id,
                $satker->id,
                [
                    'event_id' => $event->id,
                    'invite_code' => $invitation->invite_code,
                    'invitee_name' => $invitation->invitee_name,
                ],
            );

            return $invitation;
        });
    }

    /**
     * Import validated participant rows into an event, skipping duplicate phone numbers in the same event.
     *
     * @param  list<array{invitee_name: string, invitee_institution: string|null, invitee_phone_wa: string}>  $rows
     * @return array{imported: int, skipped: int}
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
                $existingPhones = Invitation::withoutGlobalScope(SatkerScope::class)
                    ->where('event_id', $event->id)
                    ->pluck('invitee_phone_wa')
                    ->map(fn (string $phone): string => PhoneNormalizer::normalize($phone))
                    ->all();

                $seenPhones = array_flip($existingPhones);
                $imported = 0;
                $skipped = 0;

                foreach ($rows as $row) {
                    $normalizedPhone = PhoneNormalizer::normalize($row['invitee_phone_wa']);

                    if ($normalizedPhone === '' || isset($seenPhones[$normalizedPhone])) {
                        $skipped++;

                        continue;
                    }

                    $seenPhones[$normalizedPhone] = true;

                    Invitation::query()->create([
                        'satker_id' => $satker->id,
                        'event_id' => $event->id,
                        'invitee_name' => $row['invitee_name'],
                        'invitee_institution' => $row['invitee_institution'],
                        'invitee_phone_wa' => $normalizedPhone,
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
                    $event->id,
                    $satker->id,
                    [
                        'event_code' => $event->event_code,
                        'imported' => $imported,
                        'skipped' => $skipped,
                    ],
                );

                return [
                    'imported' => $imported,
                    'skipped' => $skipped,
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
     * Queue WhatsApp invitation notification and mark invitation as SENT.
     */
    public function queueWhatsApp(Invitation $invitation, ?User $actor = null, ?Request $request = null): WaNotificationLog
    {
        $invitation->loadMissing(['event', 'satker']);

        /** @var Event $event */
        $event = $invitation->event;
        /** @var Satker $satker */
        $satker = $invitation->satker;

        return SatkerContext::forSatker($satker->id, function () use ($invitation, $event, $satker, $actor, $request): WaNotificationLog {
            return DB::transaction(function () use ($invitation, $event, $satker, $actor, $request): WaNotificationLog {
                $qrUrl = route('invitations.qr', [
                    'invitation' => $invitation->id,
                    'format' => 'png',
                ]);

                $timeWindow = substr($event->start_time, 0, 5);
                if (is_string($event->end_time) && $event->end_time !== '') {
                    $timeWindow .= ' - '.substr($event->end_time, 0, 5);
                }

                $messageBody = "[MAYURA {$satker->code}] Undangan Resmi {$satker->name}\n"
                    ."Yth. {$invitation->invitee_name}"
                    .($invitation->invitee_institution ? " ({$invitation->invitee_institution})" : '')."\n\n"
                    ."Kegiatan: {$event->title}\n"
                    ."Tanggal: {$event->event_date->format('d/m/Y')}\n"
                    ."Waktu: {$timeWindow} WITA\n"
                    ."Lokasi: {$event->location}\n\n"
                    ."Kode Undangan: {$invitation->invite_code}\n"
                    ."QR Check-In: {$qrUrl}\n"
                    ."Token QR: {$invitation->qr_token}\n"
                    .'Mohon tunjukkan QR atau Kode Undangan di meja resepsionis saat hadir.';

                $log = $this->whatsAppService->dispatch(
                    $satker,
                    $invitation->invitee_phone_wa,
                    WaTemplateTypeEnum::UNDANGAN,
                    $messageBody,
                );

                $isFailed = $log->status === WaLogStatusEnum::FAILED;
                $invitation->update([
                    'wa_sent_status' => $isFailed ? WaSentStatusEnum::FAILED : WaSentStatusEnum::SENT,
                    'wa_sent_at' => $isFailed ? null : ($log->sent_at ?? now()),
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
                    ],
                );

                return $log;
            });
        });
    }

    /**
     * Queue WhatsApp notifications for all pending/failed invitations of an event.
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
        string $rawCode,
        User $actor,
        bool $confirmDifferentDate = false,
        ?Request $request = null,
        ?Event $expectedEvent = null,
    ): array {
        $trimmed = trim($rawCode);
        $upperCode = strtoupper($trimmed);

        if ($trimmed === '') {
            return [
                'outcome' => 'NOT_FOUND',
                'http_status' => 422,
                'message' => 'Masukkan QR token atau kode undangan terlebih dahulu.',
            ];
        }

        $invitation = Invitation::withoutGlobalScope(SatkerScope::class)
            ->with(['event', 'satker', 'verifier'])
            ->where(function ($query) use ($trimmed, $upperCode): void {
                $query->where('qr_token', $trimmed)
                    ->orWhere('invite_code', $upperCode);
            })
            ->first();

        if (! $invitation instanceof Invitation) {
            return [
                'outcome' => 'NOT_FOUND',
                'http_status' => 404,
                'message' => 'Undangan tidak ditemukan. Periksa kembali QR Code atau kode undangan.',
            ];
        }

        // 1. Validate active satker context ownership
        $activeSatkerId = $actor->hasRole(RoleEnum::SUPER_ADMIN)
            ? SatkerContext::currentId()
            : $actor->satker_id;

        if ($activeSatkerId !== null && $invitation->satker_id !== $activeSatkerId) {
            return [
                'outcome' => 'WRONG_SATKER',
                'http_status' => 403,
                'message' => "Undangan {$invitation->invite_code} milik {$invitation->satker?->name} dan tidak dapat diverifikasi pada satker ini.",
            ];
        }

        /** @var Event|null $event */
        $event = $invitation->event;

        // 1b. If verifying inside a specific event page, reject invitations belonging to another event
        if ($expectedEvent instanceof Event && $invitation->event_id !== $expectedEvent->id) {
            $otherEventInfo = $event instanceof Event
                ? "\"{$event->title}\" ({$event->event_code})"
                : 'kegiatan lain';

            return [
                'outcome' => 'WRONG_EVENT',
                'http_status' => 422,
                'message' => "Undangan {$invitation->invite_code} ({$invitation->invitee_name}) terdaftar pada {$otherEventInfo}, bukan untuk kegiatan \"{$expectedEvent->title}\".",
                'invitation' => $event instanceof Event ? $this->formatInvitationSummary($invitation, $event) : null,
            ];
        }

        // 2. Validate event status is ACTIVE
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
        if (! $event->event_date->isToday() && ! $confirmDifferentDate) {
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

        return SatkerContext::forSatker($satker->id, function () use ($invitation, $event, $satker, $actor, $request): array {
            return DB::transaction(function () use ($invitation, $event, $satker, $actor, $request): array {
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
                    'email' => $existingVisitor?->email,
                    'gender' => $existingVisitor?->gender?->value,
                    'birth_year' => $existingVisitor?->birth_year,
                    'institution_type' => $institutionType,
                    'institution_name' => $locked->invitee_institution ?? $existingVisitor?->institution_name,
                    'occupation' => $existingVisitor?->occupation?->value,
                    'education' => $existingVisitor?->education?->value,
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
                    ],
                );

                $locked->refresh()->load('verifier');

                return [
                    'outcome' => 'VERIFIED',
                    'http_status' => 200,
                    'message' => "Check-in berhasil: {$locked->invitee_name} ({$locked->invite_code}).",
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
            'invitee_institution' => $invitation->invitee_institution,
            'invitee_phone_wa' => $invitation->invitee_phone_wa,
            'invite_code' => $invitation->invite_code,
            'checkin_status' => $invitation->checkin_status->value,
            'checkin_at' => $invitation->checkin_at?->toIso8601String(),
            'verified_by' => $invitation->verifier?->full_name,
            'event' => [
                'id' => $event->id,
                'event_code' => $event->event_code,
                'title' => $event->title,
                'event_date' => $event->event_date->format('Y-m-d'),
                'location' => $event->location,
            ],
        ];
    }
}
