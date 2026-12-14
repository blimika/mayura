<?php

namespace App\Http\Controllers;

use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Http\Requests\Operational\EscalateVisitRequest;
use App\Http\Requests\Operational\StoreVisitRequest;
use App\Http\Requests\Operational\UpdateVisitFollowUpRequest;
use App\Http\Requests\Operational\UpdateVisitStatusRequest;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Services\SkdSurveyService;
use App\Services\VisitorOptionService;
use App\Services\VisitService;
use App\Services\WorkingDayService;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class VisitController extends Controller
{
    public function index(
        Request $request,
        VisitorOptionService $optionService,
        WorkingDayService $workingDayService,
    ): Response {
        $this->authorize('viewAny', Visit::class);

        /** @var User $actor */
        $actor = $request->user();
        $multiSatker = SatkerContext::isMultiSatkerEnabled();
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $activeSatkerId = SatkerContext::currentId();

        $search = trim((string) $request->string('search'));
        $category = $request->string('category')->toString();
        $status = $request->string('status')->toString();
        $dateFrom = $request->string('date_from')->toString();
        $dateTo = $request->string('date_to')->toString();

        $walkInCategories = [
            VisitCategoryEnum::PST->value,
            VisitCategoryEnum::URUSAN_KANTOR->value,
        ];

        $visits = Visit::query()
            ->whereIn('visit_category', $walkInCategories)
            ->with([
                'satker:id,code,slug,name',
                'visitor:id,full_name,phone_wa,email,gender,birth_year,occupation,education,institution_type,institution_name,address',
                'serviceType:id,category,name,sla_days,custom_fields',
                'targetUnit:id,code,name',
                'targetEmployee:id,full_name',
                'handler:id,full_name',
                'feedbacks:id,visit_id,rating,staff_rating,facility_rating,comment,created_at',
                'linkedRequest:id,ticket_number,tracking_pin,current_status',
                'linkedRequest.feedbacks:id,request_id,rating,staff_rating,facility_rating,comment,created_at',
            ])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('visit_code', 'like', "%{$search}%")
                        ->orWhere('queue_number', 'like', "%{$search}%")
                        ->orWhere('purpose_detail', 'like', "%{$search}%")
                        ->orWhereHas('visitor', function (Builder $visitorQuery) use ($search): void {
                            $visitorQuery->where('full_name', 'like', "%{$search}%")
                                ->orWhere('phone_wa', 'like', "%{$search}%")
                                ->orWhere('institution_name', 'like', "%{$search}%");
                        });
                });
            })
            ->when(
                in_array($category, $walkInCategories, true),
                fn (Builder $query) => $query->where('visit_category', $category),
            )
            ->when(
                in_array($status, VisitStatusEnum::values(), true),
                fn (Builder $query) => $query->where('status', $status),
            )
            ->when($dateFrom !== '', fn (Builder $query) => $query->whereDate('checkin_at', '>=', $dateFrom))
            ->when($dateTo !== '', fn (Builder $query) => $query->whereDate('checkin_at', '<=', $dateTo))
            ->orderByDesc('checkin_at')
            ->paginate(15)
            ->withQueryString();

        $stats = [
            'todayTotal' => Visit::query()
                ->whereIn('visit_category', $walkInCategories)
                ->whereDate('checkin_at', today())
                ->count(),
            'waiting' => Visit::query()
                ->whereIn('visit_category', $walkInCategories)
                ->where('status', VisitStatusEnum::MENUNGGU)
                ->count(),
            'serving' => Visit::query()
                ->whereIn('visit_category', $walkInCategories)
                ->where('status', VisitStatusEnum::DILAYANI)
                ->count(),
            'completedToday' => Visit::query()
                ->whereIn('visit_category', $walkInCategories)
                ->where('status', VisitStatusEnum::SELESAI)
                ->whereDate('checkin_at', today())
                ->count(),
        ];

        $serviceTypesQuery = $multiSatker && $isSuperAdmin && $activeSatkerId === null
            ? ServiceType::withoutGlobalScope(SatkerScope::class)
            : ServiceType::query();

        $unitsQuery = $multiSatker && $isSuperAdmin && $activeSatkerId === null
            ? Unit::withoutGlobalScope(SatkerScope::class)
            : Unit::query();

        $employeesQuery = User::query()
            ->where('is_active', true)
            ->when(
                ! $isSuperAdmin,
                fn (Builder $q) => $q->where('satker_id', $actor->satker_id),
                fn (Builder $q) => $activeSatkerId !== null
                    ? $q->where('satker_id', $activeSatkerId)
                    : $q->whereNotNull('satker_id'),
            );

        $handlersQuery = User::query()
            ->where('is_active', true)
            ->whereHas('roles', function (Builder $roleQuery) use ($isSuperAdmin): void {
                $allowedRoles = [RoleEnum::OPERATOR->value, RoleEnum::ADMIN->value];
                if ($isSuperAdmin) {
                    $allowedRoles[] = RoleEnum::SUPER_ADMIN->value;
                }
                $roleQuery->whereIn('name', $allowedRoles);
            })
            ->when(
                ! $isSuperAdmin,
                fn (Builder $q) => $q->where('satker_id', $actor->satker_id),
                fn (Builder $q) => $activeSatkerId !== null
                    ? $q->where(fn (Builder $sub) => $sub->where('satker_id', $activeSatkerId)->orWhereNull('satker_id'))
                    : $q,
            );

        $activeSatker = SatkerContext::current() ?? SatkerContext::primarySatker();

        return Inertia::render('visits/index', [
            'visits' => $visits,
            'stats' => $stats,
            'filters' => [
                'search' => $search,
                'category' => in_array($category, $walkInCategories, true) ? $category : '',
                'status' => $status,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
            ],
            'categories' => array_map(
                fn (VisitCategoryEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                [VisitCategoryEnum::PST, VisitCategoryEnum::URUSAN_KANTOR],
            ),
            'statuses' => array_map(
                fn (VisitStatusEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                VisitStatusEnum::cases(),
            ),
            'institutionTypes' => array_map(
                fn (InstitutionTypeEnum $type): array => [
                    'value' => $type->value,
                    'label' => $type->label(),
                ],
                InstitutionTypeEnum::cases(),
            ),
            'genders' => array_map(
                fn (GenderEnum $gender): array => [
                    'value' => $gender->value,
                    'label' => $gender->label(),
                ],
                GenderEnum::cases(),
            ),
            'occupations' => $optionService->occupationSelectOptions($activeSatker),
            'educations' => $optionService->educationSelectOptions($activeSatker),
            'satkers' => ($multiSatker && $isSuperAdmin)
                ? Satker::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'slug', 'name'])
                : [],
            'serviceTypes' => $serviceTypesQuery
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'satker_id', 'category', 'name', 'sla_days', 'requires_document', 'sort_order', 'custom_fields']),
            'units' => $unitsQuery
                ->where('is_active', true)
                ->orderByDesc('is_pst')
                ->orderBy('name')
                ->get(['id', 'satker_id', 'code', 'name', 'is_pst']),
            'employees' => $employeesQuery
                ->orderBy('full_name')
                ->get(['id', 'satker_id', 'unit_id', 'full_name']),
            'handlers' => $handlersQuery
                ->orderBy('full_name')
                ->get(['id', 'satker_id', 'unit_id', 'full_name']),
            'partyTypes' => array_map(
                fn (VisitPartyTypeEnum $partyType): array => [
                    'value' => $partyType->value,
                    'label' => $partyType->label(),
                ],
                VisitPartyTypeEnum::cases(),
            ),
            'defaultSatkerId' => $activeSatkerId,
            'officeStatus' => $activeSatker instanceof Satker
                ? $workingDayService->getOfficeStatus($activeSatker)
                : null,
        ]);
    }

    public function store(StoreVisitRequest $request, VisitService $visitService): RedirectResponse
    {
        $this->authorize('create', Visit::class);

        $validated = $request->validated();
        $satker = Satker::query()->findOrFail((int) $validated['satker_id']);

        $visit = $visitService->registerWalkIn(
            $satker,
            $validated,
            $request->file('attachment'),
            $request->user(),
            $request,
            $request->file('photo'),
        );

        $queueLabel = $visit->queue_number !== null ? " (Antrian {$visit->queue_number})" : '';

        return to_route('visits.index')->with(
            'success',
            "Kunjungan {$visit->visit_code}{$queueLabel} ({$visit->visitor?->full_name}) berhasil dicatat.",
        );
    }

    public function updateStatus(
        UpdateVisitStatusRequest $request,
        Visit $visit,
        VisitService $visitService,
    ): RedirectResponse {
        $this->authorize('update', $visit);

        /** @var User $actor */
        $actor = $request->user();
        $newStatus = VisitStatusEnum::from((string) $request->validated('status'));
        $handledBy = $request->validated('handled_by');
        $followUpNote = $request->exists('follow_up_note')
            ? (string) ($request->validated('follow_up_note') ?? '')
            : null;

        $visitService->updateStatus(
            $visit,
            $newStatus,
            $actor,
            $request,
            is_numeric($handledBy) ? (int) $handledBy : null,
            $followUpNote,
        );

        $successMessage = $newStatus === VisitStatusEnum::SELESAI
            ? "Status kunjungan {$visit->visit_code} diperbarui menjadi {$newStatus->label()}. Notifikasi terima kasih & tautan SKM dikirim otomatis ke pengunjung."
            : "Status kunjungan {$visit->visit_code} diperbarui menjadi {$newStatus->label()}.";

        return back()->with('success', $successMessage);
    }

    public function updateFollowUp(
        UpdateVisitFollowUpRequest $request,
        Visit $visit,
        VisitService $visitService,
    ): RedirectResponse {
        $this->authorize('update', $visit);

        /** @var User $actor */
        $actor = $request->user();
        $handledBy = $request->validated('handled_by');
        $followUpNote = $request->validated('follow_up_note');

        $visitService->updateFollowUp(
            $visit,
            $actor,
            is_numeric($handledBy) ? (int) $handledBy : null,
            is_string($followUpNote) ? $followUpNote : null,
            $request,
        );

        return back()->with(
            'success',
            "Operator & tindak lanjut kunjungan {$visit->visit_code} berhasil disimpan.",
        );
    }

    public function recall(
        Request $request,
        Visit $visit,
        VisitService $visitService,
    ): RedirectResponse {
        $this->authorize('update', $visit);

        /** @var User $actor */
        $actor = $request->user();
        $updated = $visitService->recall($visit, $actor, $request);

        $queueLabel = $updated->queue_number ?? $updated->visit_code;

        return back()->with(
            'success',
            "Panggilan ulang antrian {$queueLabel} dikirim ke layar display (Dipanggil {$updated->call_count}x).",
        );
    }

    public function remindFeedback(
        Request $request,
        Visit $visit,
        VisitService $visitService,
    ): RedirectResponse {
        $this->authorize('update', $visit);

        /** @var User $actor */
        $actor = $request->user();
        $result = $visitService->sendFeedbackReminder($visit, $actor, $request);
        $log = $result['wa_log'];
        $emailSent = $result['email_sent'];
        $recipientEmail = $result['recipient_email'];
        $waSucceeded = $log !== null && $log->status !== WaLogStatusEnum::FAILED;

        if (! $waSucceeded && ! $emailSent) {
            $phoneInfo = $log !== null ? " ({$log->recipient_phone})" : '';

            return back()->with(
                'error',
                "Pengingat survei untuk {$visit->visit_code} gagal dikirim ke gateway WhatsApp{$phoneInfo} maupun email.",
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
            'Pengingat pengisian Survei Kepuasan Masyarakat berhasil dikirim ke '.implode(' dan ', $channels).'.',
        );
    }

    public function sendSkd(
        Request $request,
        Visit $visit,
        SkdSurveyService $skdSurveyService,
    ): RedirectResponse {
        $this->authorize('update', $visit);

        /** @var User $actor */
        $actor = $request->user();
        $result = $skdSurveyService->sendForVisit($visit, $actor, $request);
        $log = $result['wa_log'];
        $emailSent = $result['email_sent'];
        $recipientEmail = $result['recipient_email'];
        $waSucceeded = $log !== null && $log->status !== WaLogStatusEnum::FAILED;

        if (! $waSucceeded && ! $emailSent) {
            $phoneInfo = $log !== null ? " ({$log->recipient_phone})" : '';

            return back()->with(
                'error',
                "Link Survei SKD untuk {$visit->visit_code} gagal dikirim ke gateway WhatsApp{$phoneInfo} maupun email.",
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
            'Link Survei SKD berhasil dikirim ke '.implode(' dan ', $channels)." dan kunjungan {$visit->visit_code} ditandai sebagai Responden SKD.",
        );
    }

    public function escalate(
        EscalateVisitRequest $request,
        Visit $visit,
        VisitService $visitService,
    ): RedirectResponse {
        $this->authorize('escalate', $visit);

        /** @var User $actor */
        $actor = $request->user();
        $ticket = $visitService->escalateToServiceRequest($visit, $actor, $request->validated(), $request);

        return back()->with(
            'success',
            "Tiket lanjutan {$ticket->ticket_number} berhasil dibuat (PIN: {$ticket->tracking_pin}). Kunjungan langsung ditandai selesai.",
        );
    }

    public function destroy(Request $request, Visit $visit): RedirectResponse
    {
        $this->authorize('delete', $visit);

        if ($visit->linked_request_id !== null) {
            return back()->with(
                'error',
                "Kunjungan {$visit->visit_code} sudah terhubung ke tiket layanan lanjutan sehingga tidak dapat dihapus.",
            );
        }

        $deletedId = $visit->id;
        $satkerId = $visit->satker_id;
        $visitCode = $visit->visit_code;
        $visitCategory = $visit->visit_category;
        $photoUrl = $visit->photo_url;
        $attachmentUrl = $visit->attachment_url;

        $visit->delete();

        foreach ([$photoUrl, $attachmentUrl] as $publicUrl) {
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
            'visits',
            $deletedId,
            $satkerId,
            ['visit_code' => $visitCode],
        );

        $redirectRoute = $visitCategory === VisitCategoryEnum::UNDANGAN
            ? 'events.invitation-visits'
            : 'visits.index';

        return to_route($redirectRoute)->with('success', "Data kunjungan {$visitCode} berhasil dihapus.");
    }
}
