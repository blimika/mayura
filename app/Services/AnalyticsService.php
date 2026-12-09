<?php

namespace App\Services;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventStatusEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\Event;
use App\Models\Feedback;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Support\SatkerContext;
use Illuminate\Support\Collection;

class AnalyticsService
{
    public function __construct(
        private readonly DutyScheduleService $dutyScheduleService,
    ) {}

    /**
     * Build scoped dashboard statistics, visit trends, visitor demographics, and SLA compliance metrics.
     *
     * @return array<string, mixed>
     */
    public function buildDashboardData(User $user): array
    {
        $multiSatker = SatkerContext::isMultiSatkerEnabled();
        $isSuperAdmin = $user->hasRole(RoleEnum::SUPER_ADMIN);
        $activeSatkerId = SatkerContext::currentId();
        $today = now()->toDateString();
        $tomorrow = now()->addDay()->toDateString();
        $monthStart = now()->startOfMonth();
        $terminalStatuses = [
            RequestStatusEnum::SELESAI->value,
            RequestStatusEnum::DITOLAK->value,
        ];

        $userQuery = User::query()
            ->when(
                ! $isSuperAdmin,
                fn ($query) => $query->where('satker_id', $user->satker_id)
                    ->whereDoesntHave('roles', fn ($roleQuery) => $roleQuery->where('name', RoleEnum::SUPER_ADMIN->value)),
                function ($query) use ($multiSatker, $activeSatkerId): void {
                    if (! $multiSatker) {
                        $query->where(function ($subQuery) use ($activeSatkerId): void {
                            if ($activeSatkerId !== null) {
                                $subQuery->where('satker_id', $activeSatkerId);
                            } else {
                                $subQuery->whereRaw('1 = 0');
                            }

                            $subQuery->orWhere(function ($superAdminQuery): void {
                                $superAdminQuery->whereNull('satker_id')
                                    ->whereHas('roles', fn ($roleQuery) => $roleQuery->where('name', RoleEnum::SUPER_ADMIN->value));
                            });
                        });

                        return;
                    }

                    if ($activeSatkerId !== null) {
                        $query->where('satker_id', $activeSatkerId);
                    }
                },
            );

        $canViewVisits = $user->can('visits.view');
        $canViewRequests = $user->can('service_requests.view');
        $canViewEvents = $user->can('events.view');
        $canViewInvitations = $user->can('invitations.view');
        $canViewVisitors = $user->can('visitors.view');
        $canViewFeedbacks = $user->can('feedbacks.view');

        $openRequestsCount = $canViewRequests
            ? ServiceRequest::query()->whereNotIn('current_status', $terminalStatuses)->count()
            : null;
        $slaWarningRequestsCount = $canViewRequests
            ? ServiceRequest::query()
                ->whereNotIn('current_status', $terminalStatuses)
                ->whereDate('due_date', '>=', $today)
                ->whereDate('due_date', '<=', $tomorrow)
                ->count()
            : null;
        $overdueRequestsCount = $canViewRequests
            ? ServiceRequest::query()
                ->whereNotIn('current_status', $terminalStatuses)
                ->whereDate('due_date', '<', $today)
                ->count()
            : null;

        $feedbackCount = $canViewFeedbacks ? Feedback::query()->count() : null;
        $avgRatingRaw = $canViewFeedbacks ? Feedback::query()->avg('rating') : null;
        $avgFeedbackRating = $canViewFeedbacks
            ? ($avgRatingRaw !== null ? round((float) $avgRatingRaw, 1) : 0.0)
            : null;
        $avgStaffRaw = $canViewFeedbacks
            ? Feedback::query()->selectRaw('AVG(COALESCE(staff_rating, rating)) as avg_val')->value('avg_val')
            : null;
        $avgFacilityRaw = $canViewFeedbacks
            ? Feedback::query()->selectRaw('AVG(COALESCE(facility_rating, rating)) as avg_val')->value('avg_val')
            : null;
        $avgStaffRating = $canViewFeedbacks
            ? ($avgStaffRaw !== null ? round((float) $avgStaffRaw, 1) : 0.0)
            : null;
        $avgFacilityRating = $canViewFeedbacks
            ? ($avgFacilityRaw !== null ? round((float) $avgFacilityRaw, 1) : 0.0)
            : null;

        $activeSatker = SatkerContext::current() ?? SatkerContext::primarySatker();
        $todayDutyRoster = ($canViewVisits && $activeSatker instanceof Satker)
            ? $this->dutyScheduleService->getDailyRoster($activeSatker)
            : null;

        return [
            'stats' => [
                'satkersCount' => ($multiSatker && $isSuperAdmin) ? Satker::query()->count() : null,
                'activeSatkersCount' => ($multiSatker && $isSuperAdmin) ? Satker::query()->where('is_active', true)->count() : null,
                'unitsCount' => Unit::query()->count(),
                'pstUnitsCount' => Unit::query()->where('is_pst', true)->count(),
                'serviceTypesCount' => ServiceType::query()->count(),
                'usersCount' => $user->can('users.view') ? $userQuery->count() : null,
                'visitorsCount' => $canViewVisitors ? Visitor::query()->count() : null,
                'todayVisitsCount' => $canViewVisits ? Visit::query()->whereDate('checkin_at', today())->count() : null,
                'monthVisitsCount' => $canViewVisits ? Visit::query()->where('checkin_at', '>=', $monthStart)->count() : null,
                'waitingVisitsCount' => $canViewVisits ? Visit::query()->where('status', VisitStatusEnum::MENUNGGU)->count() : null,
                'walkInTicketsCount' => $canViewRequests
                    ? ServiceRequest::query()->where('channel', RequestChannelEnum::WALK_IN_PST)->count()
                    : null,
                'openRequestsCount' => $openRequestsCount,
                'slaWarningRequestsCount' => $slaWarningRequestsCount,
                'overdueRequestsCount' => $overdueRequestsCount,
                'slaAtRiskCount' => $canViewRequests
                    ? ((int) $slaWarningRequestsCount + (int) $overdueRequestsCount)
                    : null,
                'activeEventsCount' => $canViewEvents ? Event::query()->where('status', EventStatusEnum::ACTIVE)->count() : null,
                'todayCheckedInInvitationsCount' => $canViewInvitations
                    ? Invitation::query()
                        ->where('checkin_status', CheckinStatusEnum::HADIR)
                        ->whereDate('checkin_at', today())
                        ->count()
                    : null,
                'monthCheckedInInvitationsCount' => $canViewInvitations
                    ? Invitation::query()
                        ->where('checkin_status', CheckinStatusEnum::HADIR)
                        ->where('checkin_at', '>=', $monthStart)
                        ->count()
                    : null,
                'avgFeedbackRating' => $avgFeedbackRating,
                'avgStaffRating' => $avgStaffRating,
                'avgFacilityRating' => $avgFacilityRating,
                'feedbacksCount' => $feedbackCount,
            ],
            'dailyTrends' => $canViewVisits ? $this->buildVisitTrends(14, false) : [],
            'monthlyTrends' => $canViewVisits ? $this->buildVisitTrends(6, true) : [],
            'institutionBreakdown' => $canViewVisitors ? $this->buildInstitutionBreakdown() : [],
            'slaPerformance' => $canViewRequests ? $this->buildSlaPerformance($multiSatker) : [],
            'todayDutyRoster' => $todayDutyRoster,
        ];
    }

    /**
     * Aggregate visit counts by category over either the last N days or last N months.
     *
     * @return list<array{key: string, label: string, PST: int, URUSAN_KANTOR: int, UNDANGAN: int, total: int}>
     */
    private function buildVisitTrends(int $periods, bool $monthly): array
    {
        $start = $monthly
            ? now()->startOfMonth()->subMonths($periods - 1)
            : now()->startOfDay()->subDays($periods - 1);

        /** @var Collection<int, Visit> $visits */
        $visits = Visit::query()
            ->where('checkin_at', '>=', $start)
            ->get(['id', 'visit_category', 'checkin_at']);

        $buckets = [];
        for ($i = $periods - 1; $i >= 0; $i--) {
            $cursor = $monthly
                ? now()->startOfMonth()->subMonths($i)
                : now()->startOfDay()->subDays($i);

            $key = $monthly ? $cursor->format('Y-m') : $cursor->format('Y-m-d');
            $label = $monthly
                ? $cursor->translatedFormat('M Y')
                : $cursor->translatedFormat('d M');

            $buckets[$key] = [
                'key' => $key,
                'label' => $label,
                VisitCategoryEnum::PST->value => 0,
                VisitCategoryEnum::URUSAN_KANTOR->value => 0,
                VisitCategoryEnum::UNDANGAN->value => 0,
                'total' => 0,
            ];
        }

        foreach ($visits as $visit) {
            $bucketKey = $monthly
                ? $visit->checkin_at->format('Y-m')
                : $visit->checkin_at->format('Y-m-d');

            if (! isset($buckets[$bucketKey])) {
                continue;
            }

            $cat = $visit->visit_category->value;
            $buckets[$bucketKey][$cat]++;
            $buckets[$bucketKey]['total']++;
        }

        return array_values($buckets);
    }

    /**
     * Rekap asal instansi pengunjung.
     *
     * @return list<array{type: string, label: string, count: int, percentage: float}>
     */
    private function buildInstitutionBreakdown(): array
    {
        $counts = Visitor::query()
            ->selectRaw('institution_type, COUNT(*) as aggregate')
            ->groupBy('institution_type')
            ->pluck('aggregate', 'institution_type')
            ->all();

        $total = array_sum(array_map('intval', $counts));

        return array_map(function (InstitutionTypeEnum $type) use ($counts, $total): array {
            $count = (int) ($counts[$type->value] ?? 0);

            return [
                'type' => $type->value,
                'label' => $type->label(),
                'count' => $count,
                'percentage' => $total > 0 ? round(($count / $total) * 100, 1) : 0.0,
            ];
        }, InstitutionTypeEnum::cases());
    }

    /**
     * SLA compliance monitoring per PST service type (on time vs late vs active).
     *
     * @return list<array{service_type_id: int, service_name: string, satker_code: string|null, sla_days: int, completed_total: int, on_time: int, late: int, on_time_rate: float|null, in_progress: int}>
     */
    private function buildSlaPerformance(bool $multiSatker = true): array
    {
        $pstServices = ServiceType::query()
            ->with('satker:id,code')
            ->where('category', ServiceCategoryEnum::PST->value)
            ->orderBy('name')
            ->get(['id', 'satker_id', 'name', 'sla_days']);

        $requests = ServiceRequest::query()
            ->get(['id', 'service_type_id', 'current_status', 'due_date', 'completed_at'])
            ->groupBy('service_type_id');

        return array_values($pstServices->map(function (ServiceType $service) use ($requests, $multiSatker): array {
            /** @var Collection<int, ServiceRequest> $items */
            $items = $requests->get($service->id, collect());

            $completedTotal = 0;
            $onTime = 0;
            $late = 0;
            $inProgress = 0;

            foreach ($items as $req) {
                if ($req->current_status === RequestStatusEnum::SELESAI) {
                    $completedTotal++;

                    if (
                        $req->due_date === null
                        || ($req->completed_at !== null && $req->completed_at->toDateString() <= $req->due_date->toDateString())
                    ) {
                        $onTime++;
                    } else {
                        $late++;
                    }
                } elseif (! $req->current_status->isTerminal()) {
                    $inProgress++;
                }
            }

            return [
                'service_type_id' => $service->id,
                'service_name' => $service->name,
                'satker_code' => $multiSatker ? $service->satker?->code : null,
                'sla_days' => $service->sla_days,
                'completed_total' => $completedTotal,
                'on_time' => $onTime,
                'late' => $late,
                'on_time_rate' => $completedTotal > 0 ? round(($onTime / $completedTotal) * 100, 1) : null,
                'in_progress' => $inProgress,
            ];
        })->all());
    }
}
