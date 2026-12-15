<?php

namespace App\Http\Controllers;

use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\WaLogStatusEnum;
use App\Http\Requests\Operational\AssignServiceRequestRequest;
use App\Http\Requests\Operational\UpdateServiceRequestStatusRequest;
use App\Models\RequestTrackingLog;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceRequest;
use App\Models\Unit;
use App\Models\User;
use App\Services\ServiceRequestService;
use App\Services\SkdSurveyService;
use App\Services\WorkingDayService;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use App\Support\StoredFileDownloader;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ServiceRequestController extends Controller
{
    public function index(Request $request, WorkingDayService $workingDayService): Response
    {
        $this->authorize('viewAny', ServiceRequest::class);

        /** @var User $actor */
        $actor = $request->user();
        $multiSatker = SatkerContext::isMultiSatkerEnabled();
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $activeSatkerId = SatkerContext::currentId();

        $search = trim((string) $request->string('search'));
        $status = $request->string('status')->toString();
        $unitId = $request->string('unit_id')->toString();
        $sla = $request->string('sla')->toString();

        $today = now()->toDateString();
        $warningCutoff = $workingDayService->addWorkingDays($activeSatkerId, now(), 1)->toDateString();
        $terminalStatuses = [
            RequestStatusEnum::SELESAI->value,
            RequestStatusEnum::DITOLAK->value,
        ];

        $requests = ServiceRequest::query()
            ->with([
                'satker:id,code,name,slug',
                'visitor:id,full_name,phone_wa,institution_type,institution_name',
                'serviceType:id,name,sla_days,requires_document',
                'assignedUnit:id,code,name',
                'assignee:id,full_name,unit_id',
                'feedbacks:id,request_id,rating,staff_rating,facility_rating,comment,created_at',
            ])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('ticket_number', 'like', "%{$search}%")
                        ->orWhere('subject', 'like', "%{$search}%")
                        ->orWhereHas('visitor', function (Builder $visitorQuery) use ($search): void {
                            $visitorQuery->where('full_name', 'like', "%{$search}%")
                                ->orWhere('phone_wa', 'like', "%{$search}%")
                                ->orWhere('institution_name', 'like', "%{$search}%");
                        });
                });
            })
            ->when(
                in_array($status, RequestStatusEnum::values(), true),
                fn (Builder $query) => $query->where('current_status', $status),
            )
            ->when($unitId === 'unassigned', fn (Builder $query) => $query->whereNull('assigned_unit_id'))
            ->when(
                $unitId !== '' && $unitId !== 'unassigned' && is_numeric($unitId),
                fn (Builder $query) => $query->where('assigned_unit_id', (int) $unitId),
            )
            ->when($sla === 'RED', function (Builder $query) use ($terminalStatuses, $today): void {
                $query->whereNotIn('current_status', $terminalStatuses)
                    ->whereDate('due_date', '<', $today);
            })
            ->when($sla === 'YELLOW', function (Builder $query) use ($terminalStatuses, $today, $warningCutoff): void {
                $query->whereNotIn('current_status', $terminalStatuses)
                    ->whereDate('due_date', '>=', $today)
                    ->whereDate('due_date', '<=', $warningCutoff);
            })
            ->when($sla === 'GREEN', function (Builder $query) use ($terminalStatuses, $warningCutoff): void {
                $query->whereNotIn('current_status', $terminalStatuses)
                    ->where(function (Builder $sub) use ($warningCutoff): void {
                        $sub->whereNull('due_date')
                            ->orWhereDate('due_date', '>', $warningCutoff);
                    });
            })
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(fn (ServiceRequest $item): array => [
                'id' => $item->id,
                'satker_id' => $item->satker_id,
                'ticket_number' => $item->ticket_number,
                'channel' => $item->channel->value,
                'subject' => $item->subject,
                'current_status' => $item->current_status->value,
                'current_status_label' => $item->current_status->label(),
                'due_date' => $item->due_date?->format('Y-m-d'),
                'completed_at' => $item->completed_at?->toIso8601String(),
                'feedback_reminded_at' => $item->feedback_reminded_at?->toIso8601String(),
                'is_skd_respondent' => $item->is_skd_respondent,
                'skd_sent_at' => $item->skd_sent_at?->toIso8601String(),
                'skd_sent_count' => $item->skd_sent_count,
                'created_at' => $item->created_at?->toIso8601String(),
                'result_file_url' => $item->result_file_url,
                'sla' => $item->slaIndicator(),
                'allowed_next_statuses' => array_map(
                    fn (RequestStatusEnum $next): array => [
                        'value' => $next->value,
                        'label' => $next->label(),
                    ],
                    $item->current_status->allowedNextStatuses(),
                ),
                'can_assign' => $actor->can('assign', $item),
                'can_claim' => $actor->can('claim', $item),
                'can_update_status' => $actor->can('updateStatus', $item),
                'can_send_skd' => $actor->can('sendSkd', $item),
                'can_remind_feedback' => $actor->can('remindFeedback', $item),
                'can_delete' => $actor->can('delete', $item),
                'satker' => $item->satker ? [
                    'id' => $item->satker->id,
                    'code' => $item->satker->code,
                    'name' => $item->satker->name,
                    'slug' => $item->satker->slug,
                ] : null,
                'visitor' => $item->visitor ? [
                    'id' => $item->visitor->id,
                    'full_name' => $item->visitor->full_name,
                    'phone_wa' => $item->visitor->phone_wa,
                    'institution_type' => $item->visitor->institution_type->value,
                    'institution_name' => $item->visitor->institution_name,
                ] : null,
                'service_type' => $item->serviceType ? [
                    'id' => $item->serviceType->id,
                    'name' => $item->serviceType->name,
                    'sla_days' => $item->serviceType->sla_days,
                ] : null,
                'assigned_unit' => $item->assignedUnit ? [
                    'id' => $item->assignedUnit->id,
                    'code' => $item->assignedUnit->code,
                    'name' => $item->assignedUnit->name,
                ] : null,
                'assignee' => $item->assignee ? [
                    'id' => $item->assignee->id,
                    'full_name' => $item->assignee->full_name,
                    'unit_id' => $item->assignee->unit_id,
                ] : null,
                'feedback' => ($latestFeedback = $item->feedbacks->sortByDesc('id')->first()) ? [
                    'id' => $latestFeedback->id,
                    'rating' => (float) $latestFeedback->rating,
                    'staff_rating' => $latestFeedback->staff_rating,
                    'facility_rating' => $latestFeedback->facility_rating,
                    'comment' => $latestFeedback->comment,
                    'created_at' => $latestFeedback->created_at?->toIso8601String(),
                ] : null,
            ]);

        $stats = [
            'total' => ServiceRequest::query()->count(),
            'open' => ServiceRequest::query()->whereNotIn('current_status', $terminalStatuses)->count(),
            'slaWarning' => ServiceRequest::query()
                ->whereNotIn('current_status', $terminalStatuses)
                ->whereDate('due_date', '>=', $today)
                ->whereDate('due_date', '<=', $warningCutoff)
                ->count(),
            'slaOverdue' => ServiceRequest::query()
                ->whereNotIn('current_status', $terminalStatuses)
                ->whereDate('due_date', '<', $today)
                ->count(),
        ];

        $unitsQuery = $multiSatker && $isSuperAdmin && $activeSatkerId === null
            ? Unit::withoutGlobalScope(SatkerScope::class)
            : Unit::query();

        $employeesQuery = User::query()
            ->where('is_active', true)
            ->when(
                ! $isSuperAdmin,
                fn (Builder $q) => $q->where('satker_id', $actor->satker_id),
                fn (Builder $q) => $activeSatkerId !== null ? $q->where('satker_id', $activeSatkerId) : $q->whereNotNull('satker_id'),
            );

        return Inertia::render('requests/index', [
            'requests' => $requests,
            'stats' => $stats,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'unit_id' => $unitId,
                'sla' => $sla,
            ],
            'statuses' => array_map(
                fn (RequestStatusEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                RequestStatusEnum::cases(),
            ),
            'channels' => array_map(
                fn (RequestChannelEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                RequestChannelEnum::cases(),
            ),
            'units' => $unitsQuery
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'satker_id', 'code', 'name'])
                ->all(),
            'employees' => $employeesQuery
                ->orderBy('full_name')
                ->get(['id', 'satker_id', 'unit_id', 'full_name'])
                ->all(),
        ]);
    }

    public function show(Request $request, ServiceRequest $serviceRequest): Response
    {
        $this->authorize('view', $serviceRequest);

        /** @var User $actor */
        $actor = $request->user();

        $serviceRequest->load([
            'satker:id,code,name,slug',
            'visitor:id,full_name,phone_wa,email,institution_type,institution_name,occupation',
            'serviceType:id,name,sla_days,requires_document',
            'assignedUnit:id,code,name',
            'assignee:id,full_name,unit_id',
            'feedbacks:id,request_id,rating,staff_rating,facility_rating,comment,created_at',
            'trackingLogs' => fn ($query) => $query->with('updater:id,full_name')->orderBy('id'),
        ]);

        $units = Unit::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $serviceRequest->satker_id)
            ->where('is_active', true)
            ->orderByDesc('is_pst')
            ->orderBy('name')
            ->get(['id', 'satker_id', 'code', 'name'])
            ->all();

        $employees = User::query()
            ->where('satker_id', $serviceRequest->satker_id)
            ->where('is_active', true)
            ->orderBy('full_name')
            ->get(['id', 'satker_id', 'unit_id', 'full_name'])
            ->all();

        return Inertia::render('requests/show', [
            'serviceRequest' => [
                'id' => $serviceRequest->id,
                'satker_id' => $serviceRequest->satker_id,
                'ticket_number' => $serviceRequest->ticket_number,
                'tracking_pin' => $serviceRequest->tracking_pin,
                'channel' => $serviceRequest->channel->value,
                'subject' => $serviceRequest->subject,
                'description' => $serviceRequest->description,
                'attachment_url' => $serviceRequest->attachment_url,
                'result_file_url' => $serviceRequest->result_file_url,
                'assigned_unit_id' => $serviceRequest->assigned_unit_id,
                'assigned_to' => $serviceRequest->assigned_to,
                'current_status' => $serviceRequest->current_status->value,
                'current_status_label' => $serviceRequest->current_status->label(),
                'due_date' => $serviceRequest->due_date?->format('Y-m-d'),
                'completed_at' => $serviceRequest->completed_at?->toIso8601String(),
                'feedback_reminded_at' => $serviceRequest->feedback_reminded_at?->toIso8601String(),
                'is_skd_respondent' => $serviceRequest->is_skd_respondent,
                'skd_sent_at' => $serviceRequest->skd_sent_at?->toIso8601String(),
                'skd_sent_count' => $serviceRequest->skd_sent_count,
                'created_at' => $serviceRequest->created_at?->toIso8601String(),
                'sla' => $serviceRequest->slaIndicator(),
                'satker' => $serviceRequest->satker ? [
                    'id' => $serviceRequest->satker->id,
                    'code' => $serviceRequest->satker->code,
                    'name' => $serviceRequest->satker->name,
                    'slug' => $serviceRequest->satker->slug,
                ] : null,
                'visitor' => $serviceRequest->visitor ? [
                    'id' => $serviceRequest->visitor->id,
                    'full_name' => $serviceRequest->visitor->full_name,
                    'phone_wa' => $serviceRequest->visitor->phone_wa,
                    'email' => $serviceRequest->visitor->email,
                    'institution_type' => $serviceRequest->visitor->institution_type->value,
                    'institution_name' => $serviceRequest->visitor->institution_name,
                    'occupation' => $serviceRequest->visitor->occupation,
                ] : null,
                'service_type' => $serviceRequest->serviceType ? [
                    'id' => $serviceRequest->serviceType->id,
                    'name' => $serviceRequest->serviceType->name,
                    'sla_days' => $serviceRequest->serviceType->sla_days,
                    'requires_document' => $serviceRequest->serviceType->requires_document,
                ] : null,
                'assigned_unit' => $serviceRequest->assignedUnit ? [
                    'id' => $serviceRequest->assignedUnit->id,
                    'code' => $serviceRequest->assignedUnit->code,
                    'name' => $serviceRequest->assignedUnit->name,
                ] : null,
                'assignee' => $serviceRequest->assignee ? [
                    'id' => $serviceRequest->assignee->id,
                    'full_name' => $serviceRequest->assignee->full_name,
                    'unit_id' => $serviceRequest->assignee->unit_id,
                ] : null,
                'feedback' => ($showFeedback = $serviceRequest->feedbacks->sortByDesc('id')->first()) ? [
                    'id' => $showFeedback->id,
                    'rating' => (float) $showFeedback->rating,
                    'staff_rating' => $showFeedback->staff_rating,
                    'facility_rating' => $showFeedback->facility_rating,
                    'comment' => $showFeedback->comment,
                    'created_at' => $showFeedback->created_at?->toIso8601String(),
                ] : null,
                'logs' => $serviceRequest->trackingLogs
                    ->map(fn (RequestTrackingLog $log): array => [
                        'id' => $log->id,
                        'status_from' => $log->status_from?->value,
                        'status_to' => $log->status_to->value,
                        'status_to_label' => $log->status_to->label(),
                        'public_note' => $log->public_note,
                        'internal_note' => $log->internal_note,
                        'is_visible_to_visitor' => $log->is_visible_to_visitor,
                        'updater_name' => $log->updater?->full_name,
                        'created_at' => $log->created_at?->toIso8601String(),
                    ])
                    ->values()
                    ->all(),
            ],
            'allowedNextStatuses' => array_map(
                fn (RequestStatusEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                $serviceRequest->current_status->allowedNextStatuses(),
            ),
            'units' => $units,
            'employees' => $employees,
            'can' => [
                'assign' => $actor->can('assign', $serviceRequest),
                'claim' => $actor->can('claim', $serviceRequest),
                'update_status' => $actor->can('updateStatus', $serviceRequest),
                'upload_result' => $actor->can('uploadResult', $serviceRequest),
                'send_skd' => $actor->can('sendSkd', $serviceRequest),
                'remind_feedback' => $actor->can('remindFeedback', $serviceRequest),
                'delete' => $actor->can('delete', $serviceRequest),
            ],
        ]);
    }

    public function assign(
        AssignServiceRequestRequest $request,
        ServiceRequest $serviceRequest,
        ServiceRequestService $serviceRequestService,
    ): RedirectResponse {
        $this->authorize('assign', $serviceRequest);

        /** @var User $actor */
        $actor = $request->user();
        $validated = $request->validated();

        $assignedUnitId = isset($validated['assigned_unit_id']) && is_numeric($validated['assigned_unit_id'])
            ? (int) $validated['assigned_unit_id']
            : null;
        $assignedToId = isset($validated['assigned_to']) && is_numeric($validated['assigned_to'])
            ? (int) $validated['assigned_to']
            : null;

        $serviceRequestService->assignTicket(
            $serviceRequest,
            $assignedUnitId,
            $assignedToId,
            $actor,
            $validated['internal_note'] ?? null,
            $validated['public_note'] ?? null,
            $request,
        );

        return back()->with('success', "Disposisi tiket {$serviceRequest->ticket_number} berhasil diperbarui.");
    }

    public function claim(
        Request $request,
        ServiceRequest $serviceRequest,
        ServiceRequestService $serviceRequestService,
    ): RedirectResponse {
        $this->authorize('claim', $serviceRequest);

        /** @var User $actor */
        $actor = $request->user();

        $serviceRequestService->claimTicket(
            $serviceRequest,
            $actor,
            $request,
        );

        return back()->with('success', "Tiket {$serviceRequest->ticket_number} berhasil Anda ambil. Anda kini dapat memproses tiket ini.");
    }

    public function updateStatus(
        UpdateServiceRequestStatusRequest $request,
        ServiceRequest $serviceRequest,
        ServiceRequestService $serviceRequestService,
    ): RedirectResponse {
        $this->authorize('updateStatus', $serviceRequest);

        if ($request->hasFile('result_file')) {
            $this->authorize('uploadResult', $serviceRequest);
        }

        /** @var User $actor */
        $actor = $request->user();
        $newStatus = RequestStatusEnum::from((string) $request->validated('status'));

        $serviceRequestService->updateStatus(
            $serviceRequest,
            $newStatus,
            $actor,
            $request->validated(),
            $request->file('result_file'),
            $request,
        );

        $successMessage = $newStatus === RequestStatusEnum::SELESAI
            ? "Status tiket {$serviceRequest->ticket_number} diubah menjadi {$newStatus->label()}. Notifikasi terima kasih & tautan SKM dikirim otomatis ke pemohon."
            : "Status tiket {$serviceRequest->ticket_number} diubah menjadi {$newStatus->label()}.";

        return back()->with('success', $successMessage);
    }

    public function sendSkd(
        Request $request,
        ServiceRequest $serviceRequest,
        SkdSurveyService $skdSurveyService,
    ): RedirectResponse {
        $this->authorize('sendSkd', $serviceRequest);

        /** @var User $actor */
        $actor = $request->user();
        $result = $skdSurveyService->sendForServiceRequest($serviceRequest, $actor, $request);
        $log = $result['wa_log'];
        $emailSent = $result['email_sent'];
        $recipientEmail = $result['recipient_email'];
        $waSucceeded = $log !== null && $log->status !== WaLogStatusEnum::FAILED;

        if (! $waSucceeded && ! $emailSent) {
            $phoneInfo = $log !== null ? " ({$log->recipient_phone})" : '';

            return back()->with(
                'error',
                "Link Survei SKD untuk {$serviceRequest->ticket_number} gagal dikirim ke gateway WhatsApp{$phoneInfo} maupun email.",
            );
        }

        $channels = [];
        if ($waSucceeded) {
            $channels[] = "WhatsApp {$log->recipient_phone}";
        }
        if ($emailSent && $recipientEmail !== null) {
            $channels[] = "email {$recipientEmail}";
        }

        return back()->with(
            'success',
            'Link Survei SKD berhasil dikirim ke '.implode(' dan ', $channels)." dan tiket {$serviceRequest->ticket_number} ditandai sebagai Responden SKD.",
        );
    }

    public function remindFeedback(
        Request $request,
        ServiceRequest $serviceRequest,
        ServiceRequestService $serviceRequestService,
    ): RedirectResponse {
        $this->authorize('remindFeedback', $serviceRequest);

        /** @var User $actor */
        $actor = $request->user();
        $result = $serviceRequestService->sendFeedbackReminder($serviceRequest, $actor, $request);
        $log = $result['wa_log'];
        $emailSent = $result['email_sent'];
        $recipientEmail = $result['recipient_email'];
        $waSucceeded = $log !== null && $log->status !== WaLogStatusEnum::FAILED;

        if (! $waSucceeded && ! $emailSent) {
            $phoneInfo = $log !== null ? " ({$log->recipient_phone})" : '';

            return back()->with(
                'error',
                "Pengingat survei SKM untuk {$serviceRequest->ticket_number} gagal dikirim ke gateway WhatsApp{$phoneInfo} maupun email.",
            );
        }

        $channels = [];
        if ($waSucceeded) {
            $channels[] = "WhatsApp {$log->recipient_phone}";
        }
        if ($emailSent && $recipientEmail !== null) {
            $channels[] = "email {$recipientEmail}";
        }

        return back()->with(
            'success',
            'Pengingat survei kepuasan (SKM) berhasil dikirim ke '.implode(' dan ', $channels).'.',
        );
    }

    public function downloadFile(
        Request $request,
        ServiceRequest $serviceRequest,
        string $type,
    ): StreamedResponse|RedirectResponse {
        $this->authorize('view', $serviceRequest);

        $fileUrl = match ($type) {
            'attachment' => $serviceRequest->attachment_url,
            'result' => $serviceRequest->result_file_url,
            default => null,
        };

        $extension = is_string($fileUrl) ? pathinfo($fileUrl, PATHINFO_EXTENSION) : '';
        $filename = $extension !== ''
            ? "{$type}-{$serviceRequest->ticket_number}.{$extension}"
            : "{$type}-{$serviceRequest->ticket_number}";

        return StoredFileDownloader::download($fileUrl, $filename);
    }

    public function destroy(Request $request, ServiceRequest $serviceRequest): RedirectResponse
    {
        $this->authorize('delete', $serviceRequest);

        $deletedId = $serviceRequest->id;
        $satkerId = $serviceRequest->satker_id;
        $ticketNumber = $serviceRequest->ticket_number;
        $subject = $serviceRequest->subject;
        $attachmentUrl = $serviceRequest->attachment_url;
        $resultFileUrl = $serviceRequest->result_file_url;

        $serviceRequest->delete();

        foreach ([$attachmentUrl, $resultFileUrl] as $publicUrl) {
            if (is_string($publicUrl) && str_starts_with($publicUrl, '/storage/')) {
                $relativePath = substr($publicUrl, strlen('/storage/'));
                if ($relativePath !== '') {
                    Storage::disk('public')->delete($relativePath);
                }
            }
        }

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'service_requests',
            $deletedId,
            $satkerId,
            [
                'ticket_number' => $ticketNumber,
                'subject' => $subject,
            ],
        );

        return to_route('requests.index')->with('success', "Tiket layanan {$ticketNumber} berhasil dihapus.");
    }
}
