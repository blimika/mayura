<?php

namespace App\Http\Controllers;

use App\Enums\EducationEnum;
use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Enums\RequestChannelEnum;
use App\Enums\ServiceCategoryEnum;
use App\Http\Requests\Public\StorePublicRequestRequest;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Services\ServiceRequestService;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PublicRequestController extends Controller
{
    public function create(Request $request, Satker $satker): Response
    {
        abort_unless($satker->is_active, 404);

        $pstServices = SatkerContext::forSatker($satker->id, function () {
            return ServiceType::query()
                ->where('category', ServiceCategoryEnum::PST->value)
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name', 'sla_days', 'requires_document', 'sort_order'])
                ->map(fn (ServiceType $item): array => [
                    'id' => $item->id,
                    'name' => $item->name,
                    'sla_days' => $item->sla_days,
                    'requires_document' => $item->requires_document,
                    'sort_order' => $item->sort_order,
                ])
                ->values()
                ->all();
        });

        return Inertia::render('public/request', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'slug' => $satker->slug,
                'name' => $satker->name,
                'address' => $satker->address,
                'phone' => $satker->phone,
                'email' => $satker->email,
                'logo_url' => $satker->logo_url,
            ],
            'pstServices' => $pstServices,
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
            'occupations' => array_map(
                fn (OccupationEnum $occupation): array => [
                    'value' => $occupation->value,
                    'label' => $occupation->label(),
                ],
                OccupationEnum::cases(),
            ),
            'educations' => array_map(
                fn (EducationEnum $education): array => [
                    'value' => $education->value,
                    'label' => $education->label(),
                ],
                EducationEnum::cases(),
            ),
            'requestReceipt' => $request->session()->get('requestReceipt'),
        ]);
    }

    public function store(
        StorePublicRequestRequest $request,
        Satker $satker,
        ServiceRequestService $serviceRequestService,
    ): RedirectResponse {
        abort_unless($satker->is_active, 404);

        $serviceRequest = $serviceRequestService->createRequest(
            $satker,
            $request->validated(),
            $request->file('attachment'),
            RequestChannelEnum::ONLINE,
            null,
            $request,
        );

        return to_route('public.requests.create', $satker)->with('requestReceipt', [
            'ticket_number' => $serviceRequest->ticket_number,
            'tracking_pin' => $serviceRequest->tracking_pin,
            'visitor_name' => $serviceRequest->visitor?->full_name,
            'phone_wa' => $serviceRequest->visitor?->phone_wa,
            'service_type_name' => $serviceRequest->serviceType?->name,
            'subject' => $serviceRequest->subject,
            'due_date' => $serviceRequest->due_date?->format('Y-m-d'),
            'sla_days' => $serviceRequest->serviceType?->sla_days,
            'created_at' => $serviceRequest->created_at?->toIso8601String(),
        ]);
    }
}
