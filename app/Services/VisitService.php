<?php

namespace App\Services;

use App\Enums\DutyRoleEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\VisitConfirmationMail;
use App\Models\DutySchedule;
use App\Models\Event;
use App\Models\RequestTrackingLog;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use App\Support\AuditLogger;
use App\Support\CustomFieldValidator;
use App\Support\PhoneNormalizer;
use App\Support\SatkerContext;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

class VisitService
{
    public function __construct(
        private readonly VisitorService $visitorService,
        private readonly WhatsAppService $whatsAppService,
        private readonly DutyScheduleService $dutyScheduleService,
        private readonly MessageTemplateService $messageTemplateService,
        private readonly ServiceRequestService $serviceRequestService,
        private readonly WorkingDayService $workingDayService,
        private readonly FeedbackNotificationService $feedbackNotificationService,
    ) {}

    /**
     * Register a walk-in visit (public guestbook or lobby receptionist manual input).
     *
     * @param  array<string, mixed>  $data
     */
    public function registerWalkIn(
        Satker $satker,
        array $data,
        ?UploadedFile $attachment = null,
        ?User $actor = null,
        ?Request $request = null,
        ?UploadedFile $photo = null,
    ): Visit {
        $officeStatus = $this->workingDayService->getOfficeStatus($satker);
        if (! $officeStatus['is_open']) {
            throw ValidationException::withMessages([
                'office_closed' => [$officeStatus['message']],
            ]);
        }

        return SatkerContext::forSatker($satker->id, function () use ($satker, $data, $attachment, $actor, $request, $photo): Visit {
            return DB::transaction(function () use ($satker, $data, $attachment, $actor, $request, $photo): Visit {
                $visitor = $this->visitorService->upsert($satker, $data);
                $category = VisitCategoryEnum::from((string) $data['visit_category']);
                $partyType = VisitPartyTypeEnum::tryFrom((string) ($data['visit_party_type'] ?? '')) ?? VisitPartyTypeEnum::PERORANGAN;
                $maleCount = $partyType === VisitPartyTypeEnum::KELOMPOK && isset($data['male_count']) && is_numeric($data['male_count'])
                    ? (int) $data['male_count']
                    : null;
                $femaleCount = $partyType === VisitPartyTypeEnum::KELOMPOK && isset($data['female_count']) && is_numeric($data['female_count'])
                    ? (int) $data['female_count']
                    : null;

                $attachmentUrl = null;
                if ($attachment instanceof UploadedFile) {
                    $storedPath = $attachment->store("visits/{$satker->code}", 'public');
                    if (is_string($storedPath)) {
                        $attachmentUrl = '/storage/'.$storedPath;
                    }
                }

                $photoUrl = null;
                if ($photo instanceof UploadedFile) {
                    $storedPhotoPath = $photo->store("visits/{$satker->code}/photos", 'public');
                    if (is_string($storedPhotoPath)) {
                        $photoUrl = '/storage/'.$storedPhotoPath;
                    }
                }

                $targetUnitId = isset($data['target_unit_id']) && is_numeric($data['target_unit_id'])
                    ? (int) $data['target_unit_id']
                    : null;
                $targetEmployeeId = isset($data['target_employee_id']) && is_numeric($data['target_employee_id'])
                    ? (int) $data['target_employee_id']
                    : null;

                if ($category === VisitCategoryEnum::PST && $targetUnitId === null) {
                    $targetUnitId = Unit::withoutGlobalScope(SatkerScope::class)
                        ->where('satker_id', $satker->id)
                        ->where('is_pst', true)
                        ->where('is_active', true)
                        ->value('id');
                }

                if ($category === VisitCategoryEnum::URUSAN_KANTOR && $targetUnitId === null && $targetEmployeeId !== null) {
                    $targetUnitId = User::query()
                        ->where('satker_id', $satker->id)
                        ->whereKey($targetEmployeeId)
                        ->value('unit_id');
                }

                $serviceTypeId = isset($data['service_type_id']) && is_numeric($data['service_type_id'])
                    ? (int) $data['service_type_id']
                    : null;

                $serviceType = $serviceTypeId !== null
                    ? ServiceType::withoutGlobalScope(SatkerScope::class)
                        ->where('satker_id', $satker->id)
                        ->find($serviceTypeId)
                    : null;

                $rawCustomAnswers = isset($data['custom_answers']) && is_array($data['custom_answers'])
                    ? $data['custom_answers']
                    : [];
                $customAnswers = CustomFieldValidator::validateAndSanitize($serviceType, $rawCustomAnswers);

                $visit = Visit::query()->create([
                    'satker_id' => $satker->id,
                    'visit_code' => $this->nextDailyVisitCode($satker),
                    'queue_number' => $this->nextDailyQueueNumber($satker, $category),
                    'visitor_id' => $visitor->id,
                    'visit_category' => $category,
                    'visit_party_type' => $partyType,
                    'male_count' => $maleCount,
                    'female_count' => $femaleCount,
                    'service_type_id' => $serviceType?->id,
                    'target_unit_id' => $targetUnitId,
                    'target_employee_id' => $targetEmployeeId,
                    'purpose_detail' => isset($data['purpose_detail']) && trim((string) $data['purpose_detail']) !== ''
                        ? trim((string) $data['purpose_detail'])
                        : null,
                    'custom_answers' => $customAnswers,
                    'attachment_url' => $attachmentUrl,
                    'photo_url' => $photoUrl,
                    'status' => VisitStatusEnum::MENUNGGU,
                    'checkin_at' => now(),
                ]);

                if (in_array($category, [VisitCategoryEnum::URUSAN_KANTOR, VisitCategoryEnum::PST], true)) {
                    $this->queueWalkInOfficerNotifications($satker, $visit, $visitor);
                }

                $this->sendVisitorVisitNotification($satker, $visit, $visitor);

                AuditLogger::record(
                    $request,
                    $actor,
                    'CREATE',
                    'visits',
                    $visit->id,
                    $satker->id,
                    [
                        'visit_code' => $visit->visit_code,
                        'queue_number' => $visit->queue_number,
                        'visit_category' => $category->value,
                        'visitor_id' => $visitor->id,
                    ],
                );

                return $visit->load(['visitor', 'serviceType', 'targetUnit', 'targetEmployee']);
            });
        });
    }

    public function updateStatus(
        Visit $visit,
        VisitStatusEnum $newStatus,
        User $actor,
        ?Request $request = null,
        ?int $handledById = null,
        ?string $followUpNote = null,
    ): Visit {
        $allowedTransitions = match ($visit->status) {
            VisitStatusEnum::MENUNGGU => [
                VisitStatusEnum::DILAYANI,
                VisitStatusEnum::SELESAI,
                VisitStatusEnum::BATAL,
            ],
            VisitStatusEnum::DILAYANI => [
                VisitStatusEnum::SELESAI,
                VisitStatusEnum::BATAL,
            ],
            VisitStatusEnum::SELESAI, VisitStatusEnum::BATAL => [],
        };

        if (! in_array($newStatus, $allowedTransitions, true)) {
            throw ValidationException::withMessages([
                'status' => ["Status kunjungan dari {$visit->status->value} tidak dapat diubah ke {$newStatus->value}."],
            ]);
        }

        $previousStatus = $visit->status->value;
        $effectiveHandlerId = $handledById ?? ($newStatus === VisitStatusEnum::DILAYANI
            ? $actor->id
            : ($visit->handled_by ?? $actor->id));

        $updates = [
            'status' => $newStatus,
            'handled_by' => $effectiveHandlerId,
        ];

        if ($followUpNote !== null) {
            $trimmedFollowUp = trim($followUpNote);
            $updates['follow_up_note'] = $trimmedFollowUp !== '' ? $trimmedFollowUp : null;
        }

        if ($visit->status === VisitStatusEnum::MENUNGGU && $newStatus === VisitStatusEnum::DILAYANI) {
            $now = now();
            $updates['called_at'] = $now;
            $updates['call_count'] = 1;
            if ($visit->served_at === null) {
                $updates['served_at'] = $now;
            }
        }

        if ($newStatus === VisitStatusEnum::SELESAI) {
            $updates['checkout_at'] = now();
        }

        $visit->update($updates);

        if ($newStatus === VisitStatusEnum::SELESAI) {
            $this->feedbackNotificationService->sendForVisit($visit, throwOnIneligible: false);
        }

        AuditLogger::record(
            $request,
            $actor,
            'UPDATE_STATUS',
            'visits',
            $visit->id,
            $visit->satker_id,
            [
                'from' => $previousStatus,
                'to' => $newStatus->value,
                'handled_by' => $effectiveHandlerId,
                'follow_up_note' => $updates['follow_up_note'] ?? $visit->follow_up_note,
            ],
        );

        return $visit->refresh();
    }

    public function updateFollowUp(
        Visit $visit,
        User $actor,
        ?int $handledById,
        ?string $followUpNote,
        ?Request $request = null,
    ): Visit {
        if ($visit->status === VisitStatusEnum::BATAL) {
            throw ValidationException::withMessages([
                'visit' => ['Kunjungan yang dibatalkan tidak dapat diperbarui tindak lanjutnya.'],
            ]);
        }

        $before = [
            'handled_by' => $visit->handled_by,
            'follow_up_note' => $visit->follow_up_note,
        ];

        $normalizedFollowUp = $followUpNote !== null && trim($followUpNote) !== ''
            ? trim($followUpNote)
            : null;

        $effectiveHandlerId = $handledById ?? $visit->handled_by ?? $actor->id;

        $visit->update([
            'handled_by' => $effectiveHandlerId,
            'follow_up_note' => $normalizedFollowUp,
        ]);

        AuditLogger::record(
            $request,
            $actor,
            'UPDATE_FOLLOW_UP',
            'visits',
            $visit->id,
            $visit->satker_id,
            [
                'before' => $before,
                'after' => [
                    'handled_by' => $visit->handled_by,
                    'follow_up_note' => $visit->follow_up_note,
                ],
            ],
        );

        return $visit->refresh()->load('handler');
    }

    /**
     * Send WhatsApp and/or Email reminder asking a completed visit's visitor to submit SKM feedback.
     *
     * @return array{wa_log: WaNotificationLog|null, email_sent: bool, recipient_email: string|null}
     */
    public function sendFeedbackReminder(
        Visit $visit,
        User $actor,
        ?Request $request = null,
    ): array {
        $result = $this->feedbackNotificationService->sendForVisit($visit, throwOnIneligible: true);
        $log = $result['wa_log'];
        $emailSent = $result['email_sent'];
        $recipientEmail = $result['recipient_email'];

        AuditLogger::record(
            $request,
            $actor,
            'REMIND_FEEDBACK',
            'visits',
            $visit->id,
            $visit->satker_id,
            [
                'visit_code' => $visit->visit_code,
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

    public function recall(Visit $visit, User $actor, ?Request $request = null): Visit
    {
        if ($visit->status !== VisitStatusEnum::DILAYANI) {
            throw ValidationException::withMessages([
                'visit' => ['Hanya kunjungan yang berstatus DILAYANI yang dapat dipanggil ulang.'],
            ]);
        }

        return DB::transaction(function () use ($visit, $actor, $request): Visit {
            $locked = Visit::withoutGlobalScope(SatkerScope::class)
                ->lockForUpdate()
                ->findOrFail($visit->id);

            if ($locked->status !== VisitStatusEnum::DILAYANI) {
                throw ValidationException::withMessages([
                    'visit' => ['Hanya kunjungan yang berstatus DILAYANI yang dapat dipanggil ulang.'],
                ]);
            }

            $nextCallCount = $locked->call_count + 1;

            $now = now();
            $locked->update([
                'called_at' => $now,
                'served_at' => $locked->served_at ?? $now,
                'call_count' => $nextCallCount,
                'handled_by' => $locked->handled_by ?? $actor->id,
            ]);

            AuditLogger::record(
                $request,
                $actor,
                'RECALL',
                'visits',
                $locked->id,
                $locked->satker_id,
                [
                    'visit_code' => $locked->visit_code,
                    'queue_number' => $locked->queue_number,
                    'call_count' => $nextCallCount,
                ],
            );

            return $locked->refresh();
        });
    }

    /**
     * Build real-time waiting room queue snapshot for a Satker (PST + Office summary).
     *
     * @return array<string, mixed>
     */
    public function getDailyQueueStatus(Satker $satker): array
    {
        $startOfDay = now()->startOfDay();
        $endOfDay = now()->endOfDay();

        $servingPst = Visit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('visit_category', VisitCategoryEnum::PST->value)
            ->where('status', VisitStatusEnum::DILAYANI->value)
            ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
            ->with(['visitor:id,full_name', 'serviceType:id,name', 'handler:id,full_name'])
            ->orderByDesc('called_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Visit $visit): array => [
                'id' => $visit->id,
                'queue_number' => $visit->queue_number ?? $visit->visit_code,
                'visitor' => $visit->visitor ? [
                    'id' => $visit->visitor->id,
                    'full_name' => $visit->visitor->full_name,
                ] : null,
                'service_type' => $visit->serviceType ? [
                    'id' => $visit->serviceType->id,
                    'name' => $visit->serviceType->name,
                ] : null,
                'handler' => $visit->handler ? [
                    'id' => $visit->handler->id,
                    'full_name' => $visit->handler->full_name,
                ] : null,
                'called_at' => $visit->called_at?->toIso8601String(),
                'call_count' => $visit->call_count,
            ])
            ->values()
            ->all();

        $waitingPstBase = Visit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('visit_category', VisitCategoryEnum::PST->value)
            ->where('status', VisitStatusEnum::MENUNGGU->value)
            ->whereBetween('checkin_at', [$startOfDay, $endOfDay]);

        $totalWaitingPst = (clone $waitingPstBase)->count();

        $waitingPst = (clone $waitingPstBase)
            ->with(['serviceType:id,name'])
            ->orderBy('checkin_at')
            ->orderBy('id')
            ->limit(8)
            ->get()
            ->map(fn (Visit $visit): array => [
                'id' => $visit->id,
                'queue_number' => $visit->queue_number ?? $visit->visit_code,
                'service_type' => $visit->serviceType ? [
                    'id' => $visit->serviceType->id,
                    'name' => $visit->serviceType->name,
                ] : null,
                'checkin_at' => $visit->checkin_at->toIso8601String(),
            ])
            ->values()
            ->all();

        $servingKantor = Visit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('visit_category', VisitCategoryEnum::URUSAN_KANTOR->value)
            ->where('status', VisitStatusEnum::DILAYANI->value)
            ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
            ->with(['visitor:id,full_name', 'serviceType:id,name', 'targetUnit:id,code,name', 'targetEmployee:id,full_name'])
            ->orderByDesc('called_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Visit $visit): array => [
                'id' => $visit->id,
                'queue_number' => $visit->queue_number ?? $visit->visit_code,
                'visitor' => $visit->visitor ? [
                    'id' => $visit->visitor->id,
                    'full_name' => $visit->visitor->full_name,
                ] : null,
                'service_type' => $visit->serviceType ? [
                    'id' => $visit->serviceType->id,
                    'name' => $visit->serviceType->name,
                ] : null,
                'target_unit' => $visit->targetUnit ? [
                    'id' => $visit->targetUnit->id,
                    'code' => $visit->targetUnit->code,
                    'name' => $visit->targetUnit->name,
                ] : null,
                'target_employee' => $visit->targetEmployee ? [
                    'id' => $visit->targetEmployee->id,
                    'full_name' => $visit->targetEmployee->full_name,
                ] : null,
                'called_at' => $visit->called_at?->toIso8601String(),
                'call_count' => $visit->call_count,
            ])
            ->values()
            ->all();

        $totalWaitingKantor = Visit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('visit_category', VisitCategoryEnum::URUSAN_KANTOR->value)
            ->where('status', VisitStatusEnum::MENUNGGU->value)
            ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
            ->count();

        $walkInCategories = [
            VisitCategoryEnum::PST->value,
            VisitCategoryEnum::URUSAN_KANTOR->value,
        ];

        $totalToday = Visit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->whereIn('visit_category', $walkInCategories)
            ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
            ->count();

        $completedTodayVisits = Visit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->whereIn('visit_category', $walkInCategories)
            ->where('status', VisitStatusEnum::SELESAI->value)
            ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
            ->get(['visit_category', 'served_at', 'called_at', 'checkout_at']);

        $completedToday = $completedTodayVisits->count();

        $serviceDurations = $completedTodayVisits
            ->filter(fn (Visit $v): bool => $v->visit_category === VisitCategoryEnum::PST && $v->checkout_at !== null && ($v->served_at ?? $v->called_at) !== null)
            ->map(function (Visit $v): ?float {
                $start = $v->served_at ?? $v->called_at;
                if ($start === null || $v->checkout_at === null) {
                    return null;
                }

                $mins = $start->diffInSeconds($v->checkout_at, false) / 60;

                return $mins >= 0 && $mins <= 240 ? $mins : null;
            })
            ->filter(fn (?float $mins): bool => $mins !== null)
            ->values();

        $avgServiceMinutes = $serviceDurations->isNotEmpty()
            ? max(1, (int) round((float) $serviceDurations->avg()))
            : null;

        $todayEvents = Event::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('status', EventStatusEnum::ACTIVE->value)
            ->whereDate('event_date', now()->toDateString())
            ->orderBy('start_time')
            ->limit(3)
            ->get(['id', 'event_code', 'title', 'start_time', 'end_time', 'location'])
            ->map(fn (Event $event): array => [
                'id' => $event->id,
                'event_code' => $event->event_code,
                'title' => $event->title,
                'start_time' => substr($event->start_time, 0, 5),
                'end_time' => $event->end_time ? substr($event->end_time, 0, 5) : null,
                'location' => $event->location,
            ])
            ->values()
            ->all();

        return [
            'serving_pst' => $servingPst,
            'waiting_pst' => $waitingPst,
            'total_waiting_pst' => $totalWaitingPst,
            'serving_kantor' => $servingKantor,
            'total_waiting_kantor' => $totalWaitingKantor,
            'summary' => [
                'total_today' => $totalToday,
                'completed_today' => $completedToday,
                'avg_service_minutes' => $avgServiceMinutes,
            ],
            'today_events' => $todayEvents,
            'duty_roster' => $this->dutyScheduleService->getPublicDailyRoster($satker),
            'office_status' => $this->workingDayService->getOfficeStatus($satker),
            'server_time' => now()->toIso8601String(),
        ];
    }

    /**
     * Escalate an ongoing PST visit into a trackable ServiceRequest ticket.
     *
     * @param  array<string, mixed>  $data
     */
    public function escalateToServiceRequest(
        Visit $visit,
        User $actor,
        array $data = [],
        ?Request $request = null,
    ): ServiceRequest {
        if ($visit->visit_category !== VisitCategoryEnum::PST) {
            throw ValidationException::withMessages([
                'visit' => ['Hanya kunjungan kategori PST yang dapat dibuatkan tiket lanjutan.'],
            ]);
        }

        if ($visit->linked_request_id !== null) {
            throw ValidationException::withMessages([
                'visit' => ['Kunjungan ini sudah memiliki tiket lanjutan.'],
            ]);
        }

        if (! in_array($visit->status, [VisitStatusEnum::MENUNGGU, VisitStatusEnum::DILAYANI], true)) {
            throw ValidationException::withMessages([
                'visit' => ['Kunjungan yang sudah selesai atau dibatalkan tidak dapat dieskalasi.'],
            ]);
        }

        return SatkerContext::forSatker($visit->satker_id, function () use ($visit, $actor, $data, $request): ServiceRequest {
            return DB::transaction(function () use ($visit, $actor, $data, $request): ServiceRequest {
                $visit->loadMissing(['satker', 'visitor', 'serviceType']);

                /** @var Satker $satker */
                $satker = $visit->satker;
                /** @var Visitor $visitor */
                $visitor = $visit->visitor;

                $serviceTypeId = isset($data['service_type_id']) && is_numeric($data['service_type_id'])
                    ? (int) $data['service_type_id']
                    : $visit->service_type_id;

                $serviceType = $serviceTypeId !== null
                    ? ServiceType::withoutGlobalScope(SatkerScope::class)
                        ->where('satker_id', $satker->id)
                        ->find($serviceTypeId)
                    : null;

                if (! $serviceType instanceof ServiceType) {
                    throw ValidationException::withMessages([
                        'service_type_id' => ['Jenis layanan PST wajib dipilih sebelum membuat tiket lanjutan.'],
                    ]);
                }

                $slaDays = max(1, $serviceType->sla_days);
                $ticketNumber = $this->generateTicketNumber($satker);
                $trackingPin = PhoneNormalizer::lastFourDigits($visitor->phone_wa);

                $subjectInput = isset($data['subject']) ? trim((string) $data['subject']) : '';
                $descriptionInput = isset($data['description']) ? trim((string) $data['description']) : '';

                $subject = $subjectInput !== ''
                    ? mb_substr($subjectInput, 0, 200)
                    : mb_substr($serviceType->name, 0, 200);

                $description = $descriptionInput !== ''
                    ? $descriptionInput
                    : ($visit->purpose_detail ?: "Permohonan lanjutan dari kunjungan PST ({$visit->visit_code}).");

                $assignedUnitId = isset($data['assigned_unit_id']) && is_numeric($data['assigned_unit_id'])
                    ? (int) $data['assigned_unit_id']
                    : $visit->target_unit_id;

                $assignedTo = isset($data['assigned_to']) && is_numeric($data['assigned_to'])
                    ? (int) $data['assigned_to']
                    : $actor->id;

                $serviceRequest = ServiceRequest::query()->create([
                    'satker_id' => $satker->id,
                    'ticket_number' => $ticketNumber,
                    'tracking_pin' => $trackingPin,
                    'visitor_id' => $visitor->id,
                    'channel' => RequestChannelEnum::WALK_IN_PST,
                    'service_type_id' => $serviceType->id,
                    'subject' => $subject,
                    'description' => $description,
                    'attachment_url' => $visit->attachment_url,
                    'assigned_unit_id' => $assignedUnitId,
                    'assigned_to' => $assignedTo,
                    'current_status' => RequestStatusEnum::DIAJUKAN,
                    'due_date' => $this->workingDayService->addWorkingDays($satker, now(), $slaDays)->toDateString(),
                ]);

                RequestTrackingLog::query()->create([
                    'request_id' => $serviceRequest->id,
                    'status_from' => null,
                    'status_to' => RequestStatusEnum::DIAJUKAN,
                    'public_note' => "Tiket layanan lanjutan dibuat dari kunjungan PST ({$visit->visit_code}).",
                    'internal_note' => "Dieskalasi dari lobi oleh {$actor->full_name}.",
                    'is_visible_to_visitor' => true,
                    'updated_by' => $actor->id,
                    'created_at' => now(),
                ]);

                $visit->update([
                    'service_type_id' => $serviceType->id,
                    'linked_request_id' => $serviceRequest->id,
                    'status' => VisitStatusEnum::SELESAI,
                    'handled_by' => $visit->handled_by ?? $actor->id,
                    'checkout_at' => now(),
                ]);

                $this->serviceRequestService->dispatchTicketCreatedNotifications($satker, $serviceRequest, $visitor, $serviceType);

                AuditLogger::record(
                    $request,
                    $actor,
                    'ESCALATE_TO_TICKET',
                    'visits',
                    $visit->id,
                    $satker->id,
                    [
                        'visit_code' => $visit->visit_code,
                        'service_request_id' => $serviceRequest->id,
                        'ticket_number' => $serviceRequest->ticket_number,
                    ],
                );

                return $serviceRequest;
            });
        });
    }

    public function nextDailyVisitCode(Satker $satker): string
    {
        $prefix = sprintf('VIS-%s-%s-', $satker->code, now()->format('Ymd'));

        $latestCode = Visit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('visit_code', 'like', $prefix.'%')
            ->lockForUpdate()
            ->orderByDesc('visit_code')
            ->value('visit_code');

        $nextNumber = $this->extractNextSequence($latestCode, $prefix);

        return $prefix.str_pad((string) $nextNumber, 3, '0', STR_PAD_LEFT);
    }

    public function nextDailyQueueNumber(Satker $satker, VisitCategoryEnum $category): ?string
    {
        $prefix = match ($category) {
            VisitCategoryEnum::PST => 'PST-',
            VisitCategoryEnum::URUSAN_KANTOR => 'KTR-',
            VisitCategoryEnum::UNDANGAN => null,
        };

        if ($prefix === null) {
            return null;
        }

        $startOfDay = now()->startOfDay();
        $endOfDay = now()->endOfDay();

        $dailyRows = Visit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('visit_category', $category->value)
            ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
            ->lockForUpdate()
            ->get(['id', 'queue_number']);

        $maxSequence = 0;
        foreach ($dailyRows as $row) {
            $queueNumber = $row->queue_number;
            if (is_string($queueNumber) && str_starts_with($queueNumber, $prefix)) {
                $suffix = substr($queueNumber, strlen($prefix));
                if (is_numeric($suffix)) {
                    $maxSequence = max($maxSequence, (int) $suffix);
                }
            }
        }

        $nextSequence = max($dailyRows->count() + 1, $maxSequence + 1);

        return $prefix.str_pad((string) $nextSequence, 3, '0', STR_PAD_LEFT);
    }

    private function generateTicketNumber(Satker $satker): string
    {
        $prefix = sprintf('REQ-%s-%s-', $satker->code, now()->format('Ymd'));

        $latestNumber = ServiceRequest::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('ticket_number', 'like', $prefix.'%')
            ->lockForUpdate()
            ->orderByDesc('ticket_number')
            ->value('ticket_number');

        $nextNumber = $this->extractNextSequence($latestNumber, $prefix);

        return $prefix.str_pad((string) $nextNumber, 3, '0', STR_PAD_LEFT);
    }

    private function extractNextSequence(?string $latestCode, string $prefix): int
    {
        if (! is_string($latestCode) || ! str_starts_with($latestCode, $prefix)) {
            return 1;
        }

        $suffix = substr($latestCode, strlen($prefix));

        return is_numeric($suffix) ? ((int) $suffix + 1) : 1;
    }

    private function queueWalkInOfficerNotifications(Satker $satker, Visit $visit, Visitor $visitor): void
    {
        if (! $this->workingDayService->isWithinServiceHours($satker)) {
            return;
        }

        $visit->loadMissing(['targetEmployee', 'targetUnit', 'serviceType']);

        $todayDate = now(DutyScheduleService::DEFAULT_TIMEZONE)->toDateString();
        $recipientPhones = [];

        if ($visit->visit_category === VisitCategoryEnum::PST) {
            $onDutyPstPhones = DutySchedule::withoutGlobalScope(SatkerScope::class)
                ->with('user:id,phone_wa,is_active')
                ->where('satker_id', $satker->id)
                ->whereDate('duty_date', $todayDate)
                ->where('duty_role', DutyRoleEnum::PST->value)
                ->orderBy('slot_number')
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

                if ($recipientPhones === []) {
                    $adminPhone = User::query()
                        ->where('satker_id', $satker->id)
                        ->where('is_active', true)
                        ->where('phone_wa', '!=', '')
                        ->whereHas('roles', fn ($q) => $q->where('name', RoleEnum::ADMIN->value))
                        ->orderBy('id')
                        ->value('phone_wa');

                    if (is_string($adminPhone) && trim($adminPhone) !== '') {
                        $recipientPhones[] = $adminPhone;
                    }
                }
            }
        } else {
            $onDutyReceptionistPhones = DutySchedule::withoutGlobalScope(SatkerScope::class)
                ->with('user:id,phone_wa,is_active')
                ->where('satker_id', $satker->id)
                ->whereDate('duty_date', $todayDate)
                ->where('duty_role', DutyRoleEnum::RESEPSIONIS->value)
                ->orderBy('slot_number')
                ->get()
                ->map(fn (DutySchedule $schedule): ?string => $schedule->user?->is_active ? $schedule->user->phone_wa : null)
                ->filter(fn (?string $phone): bool => is_string($phone) && trim($phone) !== '')
                ->values()
                ->all();

            $recipientPhones = $onDutyReceptionistPhones;

            if ($visit->targetEmployee instanceof User && $visit->targetEmployee->is_active && trim($visit->targetEmployee->phone_wa) !== '') {
                $recipientPhones[] = $visit->targetEmployee->phone_wa;
            }

            if ($recipientPhones === [] && $visit->target_unit_id !== null) {
                $unitPhone = User::query()
                    ->where('satker_id', $satker->id)
                    ->where('unit_id', $visit->target_unit_id)
                    ->where('is_active', true)
                    ->where('phone_wa', '!=', '')
                    ->orderBy('id')
                    ->value('phone_wa');

                if (is_string($unitPhone) && trim($unitPhone) !== '') {
                    $recipientPhones[] = $unitPhone;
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
                    $recipientPhones[] = $adminPhone;
                }
            }

            if ($recipientPhones === [] && filled($satker->phone)) {
                $recipientPhones[] = $satker->phone;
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

        $isPst = $visit->visit_category === VisitCategoryEnum::PST;
        $targetLabel = $visit->targetEmployee->full_name
            ?? $visit->targetUnit->name
            ?? ($isPst ? 'Pelayanan Statistik Terpadu (PST)' : 'Bagian Umum');

        $institution = filled($visitor->institution_name)
            ? (string) $visitor->institution_name
            : '-';

        $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');
        $serviceName = $visit->serviceType->name ?? ($isPst ? 'Pelayanan Statistik Terpadu (PST)' : 'Urusan Kantor');
        $purpose = $visit->purpose_detail ?: '-';

        $messageBody = $this->messageTemplateService->renderWhatsApp(
            $satker,
            WaTemplateTypeEnum::TAMU_DATANG,
            [
                'app_name' => $appName,
                'satker_code' => $satker->code,
                'satker_name' => $satker->name,
                'visit_code' => $visit->visit_code,
                'visitor_name' => $visitor->full_name,
                'institution' => $institution,
                'target_label' => $targetLabel,
                'service_name' => $serviceName,
                'purpose' => $purpose,
            ],
        );

        foreach ($uniquePhones as $finalPhone) {
            $this->whatsAppService->dispatch(
                $satker,
                $finalPhone,
                WaTemplateTypeEnum::TAMU_DATANG,
                $messageBody,
            );
        }
    }

    private function sendVisitorVisitNotification(Satker $satker, Visit $visit, Visitor $visitor): void
    {
        if (! $this->workingDayService->isWithinServiceHours($satker)) {
            return;
        }

        $visit->loadMissing(['targetEmployee', 'targetUnit', 'serviceType']);

        $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');
        $queueLabel = filled($visit->queue_number) ? (string) $visit->queue_number : $visit->visit_code;
        $serviceName = $visit->serviceType->name ?? $visit->visit_category->label();
        $targetLabel = $visit->targetEmployee->full_name
            ?? $visit->targetUnit->name
            ?? $visit->visit_category->label();
        $purpose = $visit->purpose_detail ?: '-';

        if (filled($visitor->phone_wa)) {
            $messageBody = $this->messageTemplateService->renderWhatsApp(
                $satker,
                WaTemplateTypeEnum::KUNJUNGAN_BARU,
                [
                    'app_name' => $appName,
                    'satker_code' => $satker->code,
                    'satker_name' => $satker->name,
                    'visitor_name' => $visitor->full_name,
                    'queue_number' => $queueLabel,
                    'visit_code' => $visit->visit_code,
                    'visit_category' => $visit->visit_category->label(),
                    'service_name' => $serviceName,
                    'target_label' => $targetLabel,
                    'checkin_time' => $visit->checkin_at->format('d/m/Y H:i'),
                    'purpose' => $purpose,
                ],
            );

            $this->whatsAppService->dispatch(
                $satker,
                $visitor->phone_wa,
                WaTemplateTypeEnum::KUNJUNGAN_BARU,
                $messageBody,
            );
        }

        if (filled($visitor->email)) {
            try {
                Mail::to((string) $visitor->email)->send(new VisitConfirmationMail($visit));
            } catch (Throwable $exception) {
                Log::warning('[MAYURA Mail] Gagal mengirim email bukti kunjungan langsung.', [
                    'visit_id' => $visit->id,
                    'visit_code' => $visit->visit_code,
                    'email' => $visitor->email,
                    'error' => $exception->getMessage(),
                ]);
            }
        }
    }
}
