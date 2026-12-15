<?php

namespace App\Services;

use App\Enums\DutyRoleEnum;
use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\ServiceRequestCreatedMail;
use App\Mail\ServiceRequestStatusUpdatedMail;
use App\Models\DutySchedule;
use App\Models\RequestTrackingLog;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use App\Support\AuditLogger;
use App\Support\PhoneNormalizer;
use App\Support\SatkerContext;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

class ServiceRequestService
{
    public function __construct(
        private readonly VisitorService $visitorService,
        private readonly WhatsAppService $whatsAppService,
        private readonly MessageTemplateService $messageTemplateService,
        private readonly WorkingDayService $workingDayService,
        private readonly FeedbackNotificationService $feedbackNotificationService,
    ) {}

    /**
     * Submit a new PST service request, log initial status, and queue TIKET_BARU WA notification.
     *
     * @param  array<string, mixed>  $data
     */
    public function createRequest(
        Satker $satker,
        array $data,
        ?UploadedFile $attachment = null,
        RequestChannelEnum $channel = RequestChannelEnum::ONLINE,
        ?User $actor = null,
        ?Request $request = null,
    ): ServiceRequest {
        return SatkerContext::forSatker($satker->id, function () use ($satker, $data, $attachment, $channel, $actor, $request): ServiceRequest {
            return DB::transaction(function () use ($satker, $data, $attachment, $channel, $actor, $request): ServiceRequest {
                $visitor = $this->visitorService->upsert($satker, $data);

                /** @var ServiceType $serviceType */
                $serviceType = ServiceType::withoutGlobalScope(SatkerScope::class)
                    ->where('satker_id', $satker->id)
                    ->where('is_active', true)
                    ->findOrFail((int) $data['service_type_id']);

                $attachmentUrl = $attachment instanceof UploadedFile
                    ? $this->storePublicFile($satker, $attachment, 'attachments')
                    : null;

                $ticketNumber = $this->generateAnnualPstTicketNumber($satker);
                $trackingPin = PhoneNormalizer::lastFourDigits($visitor->phone_wa);
                $dueDate = $this->workingDayService->addWorkingDays($satker, now(), max(1, $serviceType->sla_days));

                $serviceRequest = ServiceRequest::query()->create([
                    'satker_id' => $satker->id,
                    'ticket_number' => $ticketNumber,
                    'tracking_pin' => $trackingPin,
                    'visitor_id' => $visitor->id,
                    'channel' => $channel,
                    'service_type_id' => $serviceType->id,
                    'subject' => trim((string) $data['subject']),
                    'description' => trim((string) $data['description']),
                    'attachment_url' => $attachmentUrl,
                    'assigned_unit_id' => null,
                    'assigned_to' => null,
                    'current_status' => RequestStatusEnum::DIAJUKAN,
                    'due_date' => $dueDate->toDateString(),
                ]);

                RequestTrackingLog::query()->create([
                    'request_id' => $serviceRequest->id,
                    'status_from' => null,
                    'status_to' => RequestStatusEnum::DIAJUKAN,
                    'public_note' => 'Permintaan layanan berhasil diterima sistem.',
                    'internal_note' => null,
                    'is_visible_to_visitor' => true,
                    'updated_by' => $actor?->id,
                    'created_at' => now(),
                ]);

                $this->dispatchTicketCreatedNotifications($satker, $serviceRequest, $visitor, $serviceType);

                AuditLogger::record(
                    $request,
                    $actor,
                    'CREATE',
                    'service_requests',
                    $serviceRequest->id,
                    $satker->id,
                    [
                        'ticket_number' => $serviceRequest->ticket_number,
                        'channel' => $channel->value,
                        'service_type_id' => $serviceType->id,
                        'visitor_id' => $visitor->id,
                    ],
                );

                return $serviceRequest->load(['satker', 'visitor', 'serviceType']);
            });
        });
    }

    /**
     * Dispatch/assign a service request ticket to a unit and/or employee PIC.
     */
    public function assignTicket(
        ServiceRequest $serviceRequest,
        ?int $assignedUnitId,
        ?int $assignedToId,
        User $actor,
        ?string $internalNote = null,
        ?string $publicNote = null,
        ?Request $request = null,
    ): ServiceRequest {
        $serviceRequest->loadMissing('satker');
        /** @var Satker $satker */
        $satker = $serviceRequest->satker;

        return SatkerContext::forSatker($satker->id, function () use (
            $serviceRequest,
            $satker,
            $assignedUnitId,
            $assignedToId,
            $actor,
            $internalNote,
            $publicNote,
            $request,
        ): ServiceRequest {
            return DB::transaction(function () use (
                $serviceRequest,
                $satker,
                $assignedUnitId,
                $assignedToId,
                $actor,
                $internalNote,
                $publicNote,
                $request,
            ): ServiceRequest {
                if ($serviceRequest->current_status->isTerminal()) {
                    throw ValidationException::withMessages([
                        'ticket' => ['Tiket yang sudah berstatus final (Selesai/Ditolak) tidak dapat didisposisikan lagi.'],
                    ]);
                }

                $assignee = $assignedToId !== null
                    ? User::query()->where('satker_id', $satker->id)->find($assignedToId)
                    : null;

                $effectiveUnitId = $assignedUnitId ?? ($assignee?->unit_id);
                $unit = $effectiveUnitId !== null
                    ? Unit::withoutGlobalScope(SatkerScope::class)->where('satker_id', $satker->id)->find($effectiveUnitId)
                    : null;

                $before = $serviceRequest->only(['assigned_unit_id', 'assigned_to']);

                $serviceRequest->update([
                    'assigned_unit_id' => $unit?->id,
                    'assigned_to' => $assignee?->id,
                ]);

                $cleanPublic = $publicNote !== null && trim($publicNote) !== '' ? trim($publicNote) : null;
                $cleanInternal = $internalNote !== null && trim($internalNote) !== '' ? trim($internalNote) : null;

                $defaultInternal = sprintf(
                    'Disposisi tiket kepada Unit: %s, PIC: %s.',
                    $unit->name ?? 'Belum ditentukan',
                    $assignee->full_name ?? 'Belum ditentukan',
                );

                RequestTrackingLog::query()->create([
                    'request_id' => $serviceRequest->id,
                    'status_from' => $serviceRequest->current_status,
                    'status_to' => $serviceRequest->current_status,
                    'public_note' => $cleanPublic,
                    'internal_note' => $cleanInternal ?? $defaultInternal,
                    'is_visible_to_visitor' => $cleanPublic !== null,
                    'updated_by' => $actor->id,
                    'created_at' => now(),
                ]);

                AuditLogger::record(
                    $request,
                    $actor,
                    'ASSIGN',
                    'service_requests',
                    $serviceRequest->id,
                    $satker->id,
                    [
                        'ticket_number' => $serviceRequest->ticket_number,
                        'before' => $before,
                        'after' => $serviceRequest->only(['assigned_unit_id', 'assigned_to']),
                    ],
                );

                return $serviceRequest->refresh()->load(['assignedUnit', 'assignee']);
            });
        });
    }

    /**
     * Claim an unassigned service request ticket for the acting operator or admin.
     */
    public function claimTicket(
        ServiceRequest $serviceRequest,
        User $actor,
        ?Request $request = null,
    ): ServiceRequest {
        $serviceRequest->loadMissing('satker');
        /** @var Satker $satker */
        $satker = $serviceRequest->satker;

        return SatkerContext::forSatker($satker->id, function () use (
            $serviceRequest,
            $satker,
            $actor,
            $request,
        ): ServiceRequest {
            return DB::transaction(function () use (
                $serviceRequest,
                $satker,
                $actor,
                $request,
            ): ServiceRequest {
                /** @var ServiceRequest $locked */
                $locked = ServiceRequest::withoutGlobalScope(SatkerScope::class)
                    ->whereKey($serviceRequest->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($locked->current_status->isTerminal()) {
                    throw ValidationException::withMessages([
                        'ticket' => ['Tiket berstatus final tidak dapat diambil.'],
                    ]);
                }

                if ($locked->assigned_to !== null) {
                    $locked->loadMissing('assignee:id,full_name');
                    $picName = $locked->assignee?->full_name ?? 'petugas lain';

                    throw ValidationException::withMessages([
                        'ticket' => [
                            "Tiket {$locked->ticket_number} sudah diambil oleh {$picName}. Hubungi Admin untuk disposisi ulang.",
                        ],
                    ]);
                }

                $before = $locked->only(['assigned_unit_id', 'assigned_to']);

                $assignedUnitId = $locked->assigned_unit_id;
                if ($assignedUnitId === null && $actor->satker_id === $satker->id && $actor->unit_id !== null) {
                    $assignedUnitId = $actor->unit_id;
                }

                $locked->update([
                    'assigned_unit_id' => $assignedUnitId,
                    'assigned_to' => $actor->id,
                ]);

                RequestTrackingLog::query()->create([
                    'request_id' => $locked->id,
                    'status_from' => $locked->current_status,
                    'status_to' => $locked->current_status,
                    'public_note' => null,
                    'internal_note' => "Tiket diambil oleh {$actor->full_name}.",
                    'is_visible_to_visitor' => false,
                    'updated_by' => $actor->id,
                    'created_at' => now(),
                ]);

                AuditLogger::record(
                    $request,
                    $actor,
                    'CLAIM',
                    'service_requests',
                    $locked->id,
                    $satker->id,
                    [
                        'ticket_number' => $locked->ticket_number,
                        'before' => $before,
                        'after' => $locked->only(['assigned_unit_id', 'assigned_to']),
                    ],
                );

                return $locked->refresh()->load(['assignedUnit', 'assignee']);
            });
        });
    }

    /**
     * Manually dispatch an SKM feedback reminder (WhatsApp and/or Email) for a completed service request.
     *
     * @return array{wa_log: WaNotificationLog|null, email_sent: bool, recipient_email: string|null}
     */
    public function sendFeedbackReminder(
        ServiceRequest $serviceRequest,
        User $actor,
        ?Request $request = null,
    ): array {
        $result = $this->feedbackNotificationService->sendForServiceRequest($serviceRequest, throwOnIneligible: true);
        $log = $result['wa_log'];
        $emailSent = $result['email_sent'];
        $recipientEmail = $result['recipient_email'];

        AuditLogger::record(
            $request,
            $actor,
            'REMIND_FEEDBACK',
            'service_requests',
            $serviceRequest->id,
            $serviceRequest->satker_id,
            [
                'ticket_number' => $serviceRequest->ticket_number,
                'wa_log_id' => $log?->id,
                'recipient_phone' => $log?->recipient_phone,
                'wa_status' => $log?->status->value,
                'recipient_email' => $recipientEmail,
                'email_sent' => $emailSent,
            ],
        );

        return [
            'wa_log' => $log,
            'email_sent' => $emailSent,
            'recipient_email' => $recipientEmail,
        ];
    }

    /**
     * Update ticket workflow status, record separated public/internal notes, handle result file, and queue WA update.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateStatus(
        ServiceRequest $serviceRequest,
        RequestStatusEnum $newStatus,
        User $actor,
        array $data = [],
        ?UploadedFile $resultFile = null,
        ?Request $request = null,
    ): ServiceRequest {
        if (! $serviceRequest->current_status->canTransitionTo($newStatus)) {
            throw ValidationException::withMessages([
                'status' => [
                    "Perubahan status dari {$serviceRequest->current_status->label()} ke {$newStatus->label()} tidak diperbolehkan.",
                ],
            ]);
        }

        $publicNote = isset($data['public_note']) ? trim((string) $data['public_note']) : '';
        $internalNote = isset($data['internal_note']) && trim((string) $data['internal_note']) !== ''
            ? trim((string) $data['internal_note'])
            : null;

        if (in_array($newStatus, [RequestStatusEnum::PERLU_REVISI, RequestStatusEnum::DITOLAK], true) && $publicNote === '') {
            throw ValidationException::withMessages([
                'public_note' => [
                    "Catatan publik wajib diisi saat mengubah status menjadi {$newStatus->label()}.",
                ],
            ]);
        }

        $isVisible = array_key_exists('is_visible_to_visitor', $data)
            ? (bool) $data['is_visible_to_visitor']
            : true;

        if (in_array($newStatus, [RequestStatusEnum::PERLU_REVISI, RequestStatusEnum::DITOLAK, RequestStatusEnum::SELESAI], true)) {
            $isVisible = true;
        }

        $finalPublicNote = $publicNote !== ''
            ? $publicNote
            : "Status permintaan diperbarui menjadi {$newStatus->label()}.";

        $serviceRequest->loadMissing(['satker', 'visitor', 'serviceType']);
        /** @var Satker $satker */
        $satker = $serviceRequest->satker;

        return SatkerContext::forSatker($satker->id, function () use (
            $serviceRequest,
            $satker,
            $newStatus,
            $actor,
            $finalPublicNote,
            $internalNote,
            $isVisible,
            $resultFile,
            $request,
        ): ServiceRequest {
            return DB::transaction(function () use (
                $serviceRequest,
                $satker,
                $newStatus,
                $actor,
                $finalPublicNote,
                $internalNote,
                $isVisible,
                $resultFile,
                $request,
            ): ServiceRequest {
                $previousStatus = $serviceRequest->current_status;
                $updates = [
                    'current_status' => $newStatus,
                ];

                if ($resultFile instanceof UploadedFile) {
                    $updates['result_file_url'] = $this->storePublicFile($satker, $resultFile, 'results');
                }

                if ($newStatus === RequestStatusEnum::SELESAI) {
                    $updates['completed_at'] = now();
                }

                $serviceRequest->update($updates);

                RequestTrackingLog::query()->create([
                    'request_id' => $serviceRequest->id,
                    'status_from' => $previousStatus,
                    'status_to' => $newStatus,
                    'public_note' => $finalPublicNote,
                    'internal_note' => $internalNote,
                    'is_visible_to_visitor' => $isVisible,
                    'updated_by' => $actor->id,
                    'created_at' => now(),
                ]);

                if ($serviceRequest->visitor !== null) {
                    $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');
                    $trackingUrl = route('public.tracking.index', ['satker' => $satker->slug]);

                    if (filled($serviceRequest->visitor->phone_wa)) {
                        $messageBody = $this->messageTemplateService->renderWhatsApp(
                            $satker,
                            WaTemplateTypeEnum::UPDATE_STATUS,
                            [
                                'app_name' => $appName,
                                'satker_code' => $satker->code,
                                'satker_name' => $satker->name,
                                'visitor_name' => $serviceRequest->visitor->full_name,
                                'ticket_number' => $serviceRequest->ticket_number,
                                'status_label' => $newStatus->label(),
                                'public_note' => $isVisible ? (string) $finalPublicNote : '',
                                'public_note_line' => $isVisible ? "Catatan: {$finalPublicNote}\n" : '',
                                'tracking_url' => $trackingUrl,
                            ],
                        );

                        $this->whatsAppService->dispatch(
                            $satker,
                            $serviceRequest->visitor->phone_wa,
                            WaTemplateTypeEnum::UPDATE_STATUS,
                            $messageBody,
                        );
                    }

                    if (filled($serviceRequest->visitor->email)) {
                        try {
                            Mail::to((string) $serviceRequest->visitor->email)->send(
                                new ServiceRequestStatusUpdatedMail(
                                    $serviceRequest,
                                    $trackingUrl,
                                    (string) $finalPublicNote,
                                    $isVisible,
                                ),
                            );
                        } catch (Throwable $exception) {
                            Log::warning('[MAYURA Mail] Gagal mengirim email pembaruan status tiket.', [
                                'service_request_id' => $serviceRequest->id,
                                'ticket_number' => $serviceRequest->ticket_number,
                                'email' => $serviceRequest->visitor->email,
                                'error' => $exception->getMessage(),
                            ]);
                        }
                    }

                    if (
                        $newStatus === RequestStatusEnum::SELESAI
                        && $this->workingDayService->isWithinServiceHours($satker)
                    ) {
                        $this->feedbackNotificationService->sendForServiceRequest($serviceRequest, throwOnIneligible: false);
                    }
                }

                AuditLogger::record(
                    $request,
                    $actor,
                    'UPDATE_STATUS',
                    'service_requests',
                    $serviceRequest->id,
                    $satker->id,
                    [
                        'ticket_number' => $serviceRequest->ticket_number,
                        'from' => $previousStatus->value,
                        'to' => $newStatus->value,
                        'has_result_file' => $resultFile instanceof UploadedFile,
                    ],
                );

                return $serviceRequest->refresh();
            });
        });
    }

    /**
     * Process visitor revision submission from public tracking page, moving status back to VERIFIKASI_BERKAS.
     */
    public function submitVisitorRevision(
        ServiceRequest $serviceRequest,
        string $revisionNote,
        ?UploadedFile $attachment = null,
        ?Request $request = null,
    ): ServiceRequest {
        if ($serviceRequest->current_status !== RequestStatusEnum::PERLU_REVISI) {
            throw ValidationException::withMessages([
                'ticket_number' => ['Tiket ini tidak sedang berstatus Perlu Revisi.'],
            ]);
        }

        $cleanNote = trim($revisionNote);
        if ($cleanNote === '' && ! $attachment instanceof UploadedFile) {
            throw ValidationException::withMessages([
                'revision_note' => ['Lampirkan file perbaikan atau tuliskan catatan balasan revisi.'],
            ]);
        }

        $serviceRequest->loadMissing('satker');
        /** @var Satker $satker */
        $satker = $serviceRequest->satker;

        return SatkerContext::forSatker($satker->id, function () use (
            $serviceRequest,
            $satker,
            $cleanNote,
            $attachment,
            $request,
        ): ServiceRequest {
            return DB::transaction(function () use (
                $serviceRequest,
                $satker,
                $cleanNote,
                $attachment,
                $request,
            ): ServiceRequest {
                $updates = [
                    'current_status' => RequestStatusEnum::VERIFIKASI_BERKAS,
                ];

                if ($attachment instanceof UploadedFile) {
                    $updates['attachment_url'] = $this->storePublicFile($satker, $attachment, 'revisions');
                }

                $serviceRequest->update($updates);

                $publicMessage = $cleanNote !== ''
                    ? $cleanNote
                    : 'Pemohon mengunggah dokumen perbaikan.';

                RequestTrackingLog::query()->create([
                    'request_id' => $serviceRequest->id,
                    'status_from' => RequestStatusEnum::PERLU_REVISI,
                    'status_to' => RequestStatusEnum::VERIFIKASI_BERKAS,
                    'public_note' => $publicMessage,
                    'internal_note' => $attachment instanceof UploadedFile
                        ? 'Pemohon mengunggah dokumen perbaikan via halaman lacak publik.'
                        : 'Pemohon mengirim catatan perbaikan via halaman lacak publik.',
                    'is_visible_to_visitor' => true,
                    'updated_by' => null,
                    'created_at' => now(),
                ]);

                AuditLogger::record(
                    $request,
                    null,
                    'VISITOR_REVISION',
                    'service_requests',
                    $serviceRequest->id,
                    $satker->id,
                    [
                        'ticket_number' => $serviceRequest->ticket_number,
                        'uploaded_new_file' => $attachment instanceof UploadedFile,
                    ],
                );

                return $serviceRequest->refresh();
            });
        });
    }

    /**
     * Send new service request ticket notifications via WhatsApp (if phone available) and Email (if email filled),
     * plus internal PST/Admin alert for new ONLINE requests — strictly during working days & configured service hours.
     */
    public function dispatchTicketCreatedNotifications(
        Satker $satker,
        ServiceRequest $serviceRequest,
        Visitor $visitor,
        ServiceType $serviceType,
    ): void {
        if (! $this->workingDayService->isWithinServiceHours($satker)) {
            return;
        }

        $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');
        $trackingUrl = route('public.tracking.index', ['satker' => $satker->slug]);
        $dueDateLabel = $serviceRequest->due_date?->format('d/m/Y') ?? '-';

        if (filled($visitor->phone_wa)) {
            $messageBody = $this->messageTemplateService->renderWhatsApp(
                $satker,
                WaTemplateTypeEnum::TIKET_BARU,
                [
                    'app_name' => $appName,
                    'satker_code' => $satker->code,
                    'satker_name' => $satker->name,
                    'visitor_name' => $visitor->full_name,
                    'ticket_number' => $serviceRequest->ticket_number,
                    'tracking_pin' => $serviceRequest->tracking_pin,
                    'service_name' => $serviceType->name,
                    'subject' => $serviceRequest->subject,
                    'due_date' => $dueDateLabel,
                    'tracking_url' => $trackingUrl,
                ],
            );

            $this->whatsAppService->dispatch(
                $satker,
                $visitor->phone_wa,
                WaTemplateTypeEnum::TIKET_BARU,
                $messageBody,
            );
        }

        if (filled($visitor->email)) {
            try {
                Mail::to((string) $visitor->email)->send(new ServiceRequestCreatedMail($serviceRequest, $trackingUrl));
            } catch (Throwable $exception) {
                Log::warning('[MAYURA Mail] Gagal mengirim email tiket permintaan layanan baru.', [
                    'service_request_id' => $serviceRequest->id,
                    'ticket_number' => $serviceRequest->ticket_number,
                    'email' => $visitor->email,
                    'error' => $exception->getMessage(),
                ]);
            }
        }

        if ($serviceRequest->channel === RequestChannelEnum::ONLINE) {
            $this->notifyOfficersOfNewOnlineRequest($satker, $serviceRequest, $visitor, $serviceType, $appName, $dueDateLabel);
        }
    }

    /**
     * Notify on-duty PST officers (or PST unit / Satker Admin) when a new online request arrives during service hours.
     */
    private function notifyOfficersOfNewOnlineRequest(
        Satker $satker,
        ServiceRequest $serviceRequest,
        Visitor $visitor,
        ServiceType $serviceType,
        string $appName,
        string $dueDateLabel,
    ): void {
        $recipientPhones = [];

        $onDutyPstPhones = DutySchedule::withoutGlobalScope(SatkerScope::class)
            ->with('user:id,phone_wa,is_active')
            ->where('satker_id', $satker->id)
            ->whereDate('duty_date', now()->toDateString())
            ->where('duty_role', DutyRoleEnum::PST->value)
            ->get()
            ->map(fn (DutySchedule $schedule): ?string => $schedule->user?->is_active ? $schedule->user->phone_wa : null)
            ->filter(fn (?string $phone): bool => is_string($phone) && trim($phone) !== '')
            ->values()
            ->all();

        if ($onDutyPstPhones !== []) {
            $recipientPhones = $onDutyPstPhones;
        } else {
            $pstUnitIds = Unit::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $satker->id)
                ->where('is_pst', true)
                ->where('is_active', true)
                ->pluck('id');

            if ($pstUnitIds->isNotEmpty()) {
                $recipientPhones = User::query()
                    ->where('satker_id', $satker->id)
                    ->whereIn('unit_id', $pstUnitIds)
                    ->where('is_active', true)
                    ->where('phone_wa', '!=', '')
                    ->orderBy('id')
                    ->pluck('phone_wa')
                    ->all();
            }
        }

        if ($recipientPhones === []) {
            $adminPhone = User::query()
                ->where('satker_id', $satker->id)
                ->where('is_active', true)
                ->where('phone_wa', '!=', '')
                ->whereHas('roles', fn ($q) => $q->where('name', RoleEnum::ADMIN->value))
                ->orderBy('id')
                ->value('phone_wa');

            if (is_string($adminPhone) && trim($adminPhone) !== '') {
                $recipientPhones = [$adminPhone];
            }
        }

        $uniquePhones = [];
        foreach ($recipientPhones as $rawPhone) {
            $normalized = PhoneNormalizer::normalize((string) $rawPhone) ?: trim((string) $rawPhone);
            if ($normalized !== '') {
                $uniquePhones[$normalized] = $normalized;
            }
        }

        if ($uniquePhones === []) {
            return;
        }

        $institution = filled($visitor->institution_name)
            ? (string) $visitor->institution_name
            : $visitor->institution_type->label();

        $messageBody = $this->messageTemplateService->renderWhatsApp(
            $satker,
            WaTemplateTypeEnum::PERMINTAAN_ONLINE_BARU,
            [
                'app_name' => $appName,
                'satker_code' => $satker->code,
                'satker_name' => $satker->name,
                'ticket_number' => $serviceRequest->ticket_number,
                'visitor_name' => $visitor->full_name,
                'institution' => $institution,
                'service_name' => $serviceType->name,
                'subject' => $serviceRequest->subject,
                'due_date' => $dueDateLabel,
            ],
        );

        foreach ($uniquePhones as $phone) {
            $this->whatsAppService->dispatch(
                $satker,
                $phone,
                WaTemplateTypeEnum::PERMINTAAN_ONLINE_BARU,
                $messageBody,
            );
        }
    }

    /**
     * Find a ticket matching Satker, ticket_number, and tracking_pin without global satker scope.
     */
    public function findByTicketAndPin(Satker $satker, string $ticketNumber, string $trackingPin): ?ServiceRequest
    {
        $normalizedTicket = strtoupper(trim($ticketNumber));
        $normalizedPin = trim($trackingPin);

        if ($normalizedTicket === '' || $normalizedPin === '') {
            return null;
        }

        return ServiceRequest::withoutGlobalScope(SatkerScope::class)
            ->with(['satker', 'visitor', 'serviceType', 'assignedUnit'])
            ->where('satker_id', $satker->id)
            ->where('ticket_number', $normalizedTicket)
            ->where('tracking_pin', $normalizedPin)
            ->first();
    }

    private function generateAnnualPstTicketNumber(Satker $satker): string
    {
        $prefix = sprintf('PST-%s-%s-', $satker->code, now()->format('Y'));

        $latestTicket = ServiceRequest::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('ticket_number', 'like', $prefix.'%')
            ->lockForUpdate()
            ->orderByDesc('ticket_number')
            ->value('ticket_number');

        $nextNumber = 1;
        if (is_string($latestTicket) && str_starts_with($latestTicket, $prefix)) {
            $suffix = substr($latestTicket, strlen($prefix));
            if (is_numeric($suffix)) {
                $nextNumber = (int) $suffix + 1;
            }
        }

        return $prefix.str_pad((string) $nextNumber, 5, '0', STR_PAD_LEFT);
    }

    private function storePublicFile(Satker $satker, UploadedFile $file, string $subDirectory): string
    {
        $storedPath = $file->store("service-requests/{$satker->code}/{$subDirectory}", 'public');

        if (! is_string($storedPath)) {
            throw ValidationException::withMessages([
                'file' => ['Gagal menyimpan file yang diunggah.'],
            ]);
        }

        return '/storage/'.$storedPath;
    }
}
