<?php

namespace App\Http\Controllers;

use App\Enums\RequestStatusEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\Feedback;
use App\Models\Holiday;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Visit;
use App\Services\DutyScheduleService;
use App\Services\WorkingDayService;
use App\Support\SatkerContext;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    public function __invoke(
        WorkingDayService $workingDayService,
        DutyScheduleService $dutyScheduleService,
    ): Response {
        $defaultSatker = SatkerContext::isMultiSatkerEnabled()
            ? Satker::query()->where('is_active', true)->orderBy('id')->first()
            : SatkerContext::primarySatker();

        $satkerData = null;
        $officeStatus = null;
        $dutyRoster = null;
        $upcomingHolidays = [];
        $pstServices = [];
        $officeServices = [];
        $publicSummary = [
            'waitingPstCount' => 0,
            'waitingKantorCount' => 0,
            'servingPstNumbers' => [],
            'todayVisitsCount' => 0,
            'monthVisitsCount' => 0,
            'completedRequestsCount' => 0,
            'feedbackCount' => 0,
            'avgFeedbackRating' => 0.0,
            'avgStaffRating' => 0.0,
            'avgFacilityRating' => 0.0,
        ];

        if ($defaultSatker instanceof Satker) {
            $officeStatus = $workingDayService->getOfficeStatus($defaultSatker);
            $dutyRoster = $dutyScheduleService->getPublicDailyRoster($defaultSatker);
            $upcomingHolidays = Holiday::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->whereDate('holiday_date', '>=', now()->toDateString())
                ->orderBy('holiday_date')
                ->limit(3)
                ->get(['id', 'holiday_date', 'name', 'is_national'])
                ->map(function (Holiday $holiday): array {
                    $localized = $holiday->holiday_date->copy();
                    $localized->locale('id');

                    return [
                        'id' => $holiday->id,
                        'holiday_date' => $localized->toDateString(),
                        'date_label' => $localized->translatedFormat('l, d M Y'),
                        'name' => $holiday->name,
                        'is_national' => $holiday->is_national,
                    ];
                })
                ->values()
                ->all();
            $satkerData = [
                'id' => $defaultSatker->id,
                'code' => $defaultSatker->code,
                'slug' => $defaultSatker->slug,
                'name' => $defaultSatker->name,
                'address' => $defaultSatker->address,
                'phone' => $defaultSatker->phone,
                'email' => $defaultSatker->email,
                'bps_website_url' => $defaultSatker->bps_website_url,
                'logo_url' => $defaultSatker->logo_url,
            ];

            $services = ServiceType::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'category', 'name', 'sla_days', 'requires_document']);

            $pstServices = $services
                ->where('category', ServiceCategoryEnum::PST)
                ->map(fn (ServiceType $service): array => [
                    'id' => $service->id,
                    'name' => $service->name,
                    'sla_days' => $service->sla_days,
                    'requires_document' => $service->requires_document,
                ])
                ->values()
                ->all();

            $officeServices = $services
                ->where('category', ServiceCategoryEnum::URUSAN_KANTOR)
                ->map(fn (ServiceType $service): array => [
                    'id' => $service->id,
                    'name' => $service->name,
                    'sla_days' => $service->sla_days,
                    'requires_document' => $service->requires_document,
                ])
                ->values()
                ->all();

            $startOfDay = now()->startOfDay();
            $endOfDay = now()->endOfDay();
            $monthStart = now()->startOfMonth();

            $servingPstNumbers = Visit::withoutGlobalScope(SatkerScope::class)
                ->with('serviceType:id,name')
                ->where('satker_id', $defaultSatker->id)
                ->where('visit_category', VisitCategoryEnum::PST->value)
                ->where('status', VisitStatusEnum::DILAYANI->value)
                ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
                ->orderByDesc('called_at')
                ->orderByDesc('id')
                ->limit(4)
                ->get(['id', 'queue_number', 'service_type_id'])
                ->map(fn (Visit $visit): array => [
                    'queue_number' => $visit->queue_number ?? '-',
                    'service_name' => $visit->serviceType->name ?? 'PST',
                ])
                ->values()
                ->all();

            $waitingPstCount = Visit::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->where('visit_category', VisitCategoryEnum::PST->value)
                ->where('status', VisitStatusEnum::MENUNGGU->value)
                ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
                ->count();

            $waitingKantorCount = Visit::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->where('visit_category', VisitCategoryEnum::URUSAN_KANTOR->value)
                ->where('status', VisitStatusEnum::MENUNGGU->value)
                ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
                ->count();

            $todayVisitsCount = Visit::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->whereBetween('checkin_at', [$startOfDay, $endOfDay])
                ->count();

            $monthVisitsCount = Visit::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->where('checkin_at', '>=', $monthStart)
                ->count();

            $completedRequestsCount = ServiceRequest::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->where('current_status', RequestStatusEnum::SELESAI->value)
                ->count();

            $feedbackCount = Feedback::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->count();

            $avgRatingRaw = Feedback::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->avg('rating');
            $avgStaffRaw = Feedback::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->selectRaw('AVG(COALESCE(staff_rating, rating)) as avg_val')
                ->value('avg_val');
            $avgFacilityRaw = Feedback::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $defaultSatker->id)
                ->selectRaw('AVG(COALESCE(facility_rating, rating)) as avg_val')
                ->value('avg_val');

            $publicSummary = [
                'waitingPstCount' => $waitingPstCount,
                'waitingKantorCount' => $waitingKantorCount,
                'servingPstNumbers' => $servingPstNumbers,
                'todayVisitsCount' => $todayVisitsCount,
                'monthVisitsCount' => $monthVisitsCount,
                'completedRequestsCount' => $completedRequestsCount,
                'feedbackCount' => $feedbackCount,
                'avgFeedbackRating' => $avgRatingRaw !== null ? round((float) $avgRatingRaw, 1) : 0.0,
                'avgStaffRating' => $avgStaffRaw !== null ? round((float) $avgStaffRaw, 1) : 0.0,
                'avgFacilityRating' => $avgFacilityRaw !== null ? round((float) $avgFacilityRaw, 1) : 0.0,
            ];
        }

        return Inertia::render('welcome', [
            'defaultSatkerSlug' => $defaultSatker?->slug,
            'defaultSatkerName' => $defaultSatker?->name,
            'defaultSatkerCode' => $defaultSatker?->code,
            'satker' => $satkerData,
            'pstServices' => $pstServices,
            'officeServices' => $officeServices,
            'publicSummary' => $publicSummary,
            'officeStatus' => $officeStatus,
            'dutyRoster' => $dutyRoster,
            'upcomingHolidays' => $upcomingHolidays,
        ]);
    }
}
