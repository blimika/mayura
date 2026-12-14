<?php

namespace App\Services;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\DutySchedule;
use App\Models\Event;
use App\Models\Feedback;
use App\Models\Holiday;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Support\SatkerContext;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class AnalyticsService
{
    public function __construct(
        private readonly DutyScheduleService $dutyScheduleService,
        private readonly WorkingDayService $workingDayService,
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
        $warningCutoff = $this->workingDayService->addWorkingDays($activeSatkerId, now(), 1)->toDateString();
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
                ->whereDate('due_date', '<=', $warningCutoff)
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
        $officeStatus = $activeSatker instanceof Satker
            ? $this->workingDayService->getOfficeStatus($activeSatker, Carbon::now(DutyScheduleService::DEFAULT_TIMEZONE))
            : null;
        $dutyScheduleSummary = ($canViewVisits && $activeSatker instanceof Satker)
            ? $this->buildDutyScheduleSummary($activeSatker)
            : null;

        $serviceTimingAverages = $canViewVisits
            ? $this->buildVisitTimingAverages()
            : ['avgWaitMinutes' => null, 'avgServiceMinutes' => null];

        return [
            'stats' => [
                'satkersCount' => ($multiSatker && $isSuperAdmin) ? Satker::query()->count() : null,
                'activeSatkersCount' => ($multiSatker && $isSuperAdmin) ? Satker::query()->where('is_active', true)->count() : null,
                'serviceTypesCount' => ServiceType::query()->count(),
                'usersCount' => $user->can('users.view') ? $userQuery->count() : null,
                'visitorsCount' => $canViewVisitors ? Visitor::query()->count() : null,
                'todayVisitsCount' => $canViewVisits ? Visit::query()->whereDate('checkin_at', today())->count() : null,
                'monthVisitsCount' => $canViewVisits ? Visit::query()->where('checkin_at', '>=', $monthStart)->count() : null,
                'waitingVisitsCount' => $canViewVisits ? Visit::query()->where('status', VisitStatusEnum::MENUNGGU)->count() : null,
                'servingVisitsCount' => $canViewVisits ? Visit::query()->where('status', VisitStatusEnum::DILAYANI)->count() : null,
                'completedTodayVisitsCount' => $canViewVisits
                    ? Visit::query()
                        ->where('status', VisitStatusEnum::SELESAI)
                        ->whereDate('checkin_at', today())
                        ->count()
                    : null,
                'avgWaitMinutes' => $serviceTimingAverages['avgWaitMinutes'],
                'avgServiceMinutes' => $serviceTimingAverages['avgServiceMinutes'],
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
            'recentVisits' => $canViewVisits ? $this->buildRecentVisits() : [],
            'upcomingEvents' => $canViewEvents ? $this->buildUpcomingEvents() : [],
            'slaPerformance' => $canViewRequests ? $this->buildSlaPerformance($multiSatker) : [],
            'todayDutyRoster' => $todayDutyRoster,
            'officeStatus' => $officeStatus,
            'dutyScheduleSummary' => $dutyScheduleSummary,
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
     * Compute average wait time (Datang -> Dilayani) and service time (Dilayani -> Selesai)
     * in minutes over the last 30 days.
     *
     * @return array{avgWaitMinutes: int|null, avgServiceMinutes: int|null}
     */
    private function buildVisitTimingAverages(): array
    {
        $since = now()->subDays(30);
        $visits = Visit::query()
            ->where('checkin_at', '>=', $since)
            ->where(function ($query): void {
                $query->whereNotNull('served_at')
                    ->orWhereNotNull('called_at')
                    ->orWhereNotNull('checkout_at');
            })
            ->get(['checkin_at', 'served_at', 'called_at', 'checkout_at']);

        $waitTotal = 0.0;
        $waitCount = 0;
        $serviceTotal = 0.0;
        $serviceCount = 0;

        foreach ($visits as $visit) {
            $servedAt = $visit->served_at ?? $visit->called_at;

            if ($servedAt !== null && $servedAt->greaterThanOrEqualTo($visit->checkin_at)) {
                $waitDiff = $visit->checkin_at->diffInSeconds($servedAt) / 60;
                if ($waitDiff <= 480) {
                    $waitTotal += $waitDiff;
                    $waitCount++;
                }
            }

            if ($visit->checkout_at !== null) {
                $serviceStart = $servedAt ?? $visit->checkin_at;
                if ($visit->checkout_at->greaterThanOrEqualTo($serviceStart)) {
                    $serviceDiff = $serviceStart->diffInSeconds($visit->checkout_at) / 60;
                    if ($serviceDiff <= 480) {
                        $serviceTotal += $serviceDiff;
                        $serviceCount++;
                    }
                }
            }
        }

        return [
            'avgWaitMinutes' => $waitCount > 0 ? (int) round($waitTotal / $waitCount) : null,
            'avgServiceMinutes' => $serviceCount > 0 ? (int) round($serviceTotal / $serviceCount) : null,
        ];
    }

    /**
     * Latest lobby visits for real-time operational pulse on the dashboard.
     *
     * @return list<array<string, mixed>>
     */
    private function buildRecentVisits(): array
    {
        return Visit::query()
            ->with([
                'visitor:id,full_name,institution_name,institution_type',
                'serviceType:id,name',
                'handler:id,full_name',
            ])
            ->orderByDesc('checkin_at')
            ->limit(5)
            ->get()
            ->map(fn (Visit $visit): array => [
                'id' => $visit->id,
                'visit_code' => $visit->visit_code,
                'queue_number' => $visit->queue_number,
                'visitor_name' => $visit->visitor?->full_name ?? 'Tamu',
                'institution_name' => $visit->visitor?->institution_name,
                'visit_category' => $visit->visit_category->value,
                'service_name' => $visit->serviceType?->name,
                'status' => $visit->status->value,
                'checkin_at' => $visit->checkin_at->toIso8601String(),
                'served_at' => ($visit->served_at ?? $visit->called_at)?->toIso8601String(),
                'checkout_at' => $visit->checkout_at?->toIso8601String(),
                'handler_name' => $visit->handler?->full_name,
            ])
            ->values()
            ->all();
    }

    /**
     * Active & upcoming events summary for the dashboard Events spotlight.
     *
     * @return list<array<string, mixed>>
     */
    private function buildUpcomingEvents(): array
    {
        $today = now()->toDateString();

        return Event::query()
            ->where('status', EventStatusEnum::ACTIVE->value)
            ->withCount([
                'invitations',
                'invitations as attended_count' => fn ($q) => $q->where('checkin_status', CheckinStatusEnum::HADIR->value),
            ])
            ->orderByRaw('CASE WHEN event_date >= ? THEN 0 ELSE 1 END ASC', [$today])
            ->orderBy('event_date')
            ->orderBy('start_time')
            ->limit(4)
            ->get()
            ->map(fn (Event $event): array => [
                'id' => $event->id,
                'event_code' => $event->event_code,
                'title' => $event->title,
                'event_date' => $event->event_date->format('Y-m-d'),
                'event_date_day' => $event->event_date->format('d'),
                'event_date_month' => $event->event_date->translatedFormat('M'),
                'start_time' => substr((string) $event->start_time, 0, 5),
                'location' => $event->location,
                'invitation_mode' => $event->invitation_mode->value,
                'max_participants' => $event->max_participants,
                'invitations_count' => (int) ($event->getAttribute('invitations_count') ?? 0),
                'attended_count' => (int) ($event->getAttribute('attended_count') ?? 0),
                'is_today' => $event->event_date->isToday(),
            ])
            ->values()
            ->all();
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

    /**
     * Build monthly duty schedule coverage and upcoming holiday overview for the active satker.
     *
     * @return array{
     *     month_label: string,
     *     workdays_in_month: int,
     *     scheduled_workdays: int,
     *     holidays_in_month: int,
     *     upcoming_holidays: list<array{
     *         id: int,
     *         date: string,
     *         day: string,
     *         month_short: string,
     *         date_label: string,
     *         name: string,
     *         is_national: bool,
     *         is_today: bool,
     *         days_until: int
     *     }>,
     *     next_working_day_roster: array<string, mixed>|null
     * }
     */
    private function buildDutyScheduleSummary(Satker $satker): array
    {
        $now = Carbon::now(DutyScheduleService::DEFAULT_TIMEZONE);
        $todayStart = $now->copy()->startOfDay();
        $monthStart = $now->copy()->startOfMonth();
        $monthEnd = $now->copy()->endOfMonth();
        $yearMonth = $now->format('Y-m');

        $monthlyHolidays = $this->dutyScheduleService->getMonthlyHolidays($satker, $yearMonth);
        $holidayDates = [];
        foreach ($monthlyHolidays as $holiday) {
            $holidayDates[$holiday['date']] = true;
        }

        $workdaysInMonth = 0;
        $cursor = $monthStart->copy();
        while ($cursor->lessThanOrEqualTo($monthEnd)) {
            if (! $cursor->isWeekend() && ! isset($holidayDates[$cursor->toDateString()])) {
                $workdaysInMonth++;
            }
            $cursor->addDay();
        }

        $scheduledDates = DutySchedule::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->whereBetween('duty_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
            ->get(['duty_date'])
            ->map(fn (DutySchedule $row): string => $row->duty_date->toDateString())
            ->unique()
            ->filter(function (string $dateStr) use ($holidayDates): bool {
                $parsed = Carbon::parse($dateStr, DutyScheduleService::DEFAULT_TIMEZONE);

                return ! $parsed->isWeekend() && ! isset($holidayDates[$dateStr]);
            })
            ->count();

        $upcomingHolidays = Holiday::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->whereDate('holiday_date', '>=', $todayStart->toDateString())
            ->orderBy('holiday_date')
            ->limit(3)
            ->get()
            ->map(function (Holiday $holiday) use ($todayStart): array {
                $date = $holiday->holiday_date->copy()->startOfDay();
                $date->locale('id');

                return [
                    'id' => $holiday->id,
                    'date' => $date->toDateString(),
                    'day' => $date->format('d'),
                    'month_short' => $date->translatedFormat('M'),
                    'date_label' => $date->translatedFormat('l, d F Y'),
                    'name' => $holiday->name,
                    'is_national' => $holiday->is_national,
                    'is_today' => $date->isSameDay($todayStart),
                    'days_until' => (int) $todayStart->diffInDays($date),
                ];
            })
            ->values()
            ->all();

        $nextWorkingDayRoster = null;
        if (! $this->workingDayService->isWorkingDay($satker, $now)) {
            $nextWorkingDay = $this->workingDayService->nextWorkingDay($satker, $now);
            $nextWorkingDayRoster = $this->dutyScheduleService->getDailyRoster($satker, $nextWorkingDay);
        }

        return [
            'month_label' => $now->copy()->locale('id')->translatedFormat('F Y'),
            'workdays_in_month' => $workdaysInMonth,
            'scheduled_workdays' => $scheduledDates,
            'holidays_in_month' => count($monthlyHolidays),
            'upcoming_holidays' => $upcomingHolidays,
            'next_working_day_roster' => $nextWorkingDayRoster,
        ];
    }
}
