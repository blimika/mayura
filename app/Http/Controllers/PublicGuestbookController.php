<?php

namespace App\Http\Controllers;

use App\Enums\EducationEnum;
use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Http\Requests\Public\PublicGuestbookRequest;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Services\VisitService;
use App\Support\CustomFieldValidator;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PublicGuestbookController extends Controller
{
    public function create(Request $request, Satker $satker): Response
    {
        abort_unless($satker->is_active, 404);

        $data = SatkerContext::forSatker($satker->id, function () use ($satker): array {
            $serviceTypes = ServiceType::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'category', 'name', 'sla_days', 'requires_document', 'sort_order', 'custom_fields']);

            return [
                'pstServices' => $serviceTypes
                    ->where('category', ServiceCategoryEnum::PST)
                    ->values()
                    ->map(fn (ServiceType $item): array => [
                        'id' => $item->id,
                        'name' => $item->name,
                        'sla_days' => $item->sla_days,
                        'requires_document' => $item->requires_document,
                        'sort_order' => $item->sort_order,
                        'custom_fields' => $item->custom_fields ?? [],
                    ])
                    ->all(),
                'officeServices' => $serviceTypes
                    ->where('category', ServiceCategoryEnum::URUSAN_KANTOR)
                    ->values()
                    ->map(fn (ServiceType $item): array => [
                        'id' => $item->id,
                        'name' => $item->name,
                        'sla_days' => $item->sla_days,
                        'requires_document' => $item->requires_document,
                        'sort_order' => $item->sort_order,
                        'custom_fields' => $item->custom_fields ?? [],
                    ])
                    ->all(),
                'units' => Unit::query()
                    ->where('is_active', true)
                    ->orderByDesc('is_pst')
                    ->orderBy('name')
                    ->get(['id', 'code', 'name', 'is_pst'])
                    ->all(),
                'employees' => User::query()
                    ->where('satker_id', $satker->id)
                    ->where('is_active', true)
                    ->orderBy('full_name')
                    ->get(['id', 'unit_id', 'full_name'])
                    ->all(),
            ];
        });

        return Inertia::render('public/guestbook', [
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
            'pstServices' => $data['pstServices'],
            'officeServices' => $data['officeServices'],
            'units' => $data['units'],
            'employees' => $data['employees'],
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
            'partyTypes' => array_map(
                fn (VisitPartyTypeEnum $partyType): array => [
                    'value' => $partyType->value,
                    'label' => $partyType->label(),
                ],
                VisitPartyTypeEnum::cases(),
            ),
            'photoEnabled' => (bool) $satker->guestbook_photo_enabled,
            'guestbookReceipt' => $request->session()->get('guestbookReceipt'),
        ]);
    }

    public function store(
        PublicGuestbookRequest $request,
        Satker $satker,
        VisitService $visitService,
    ): RedirectResponse {
        abort_unless($satker->is_active, 404);

        $photo = $satker->guestbook_photo_enabled ? $request->file('photo') : null;

        $visit = $visitService->registerWalkIn(
            $satker,
            $request->validated(),
            $request->file('attachment'),
            $request->user(),
            $request,
            $photo,
        );

        return to_route('public.guestbook.create', $satker)->with('guestbookReceipt', [
            'visit_code' => $visit->visit_code,
            'queue_number' => $visit->queue_number,
            'visitor_name' => $visit->visitor?->full_name,
            'phone_wa' => $visit->visitor?->phone_wa,
            'visit_category' => $visit->visit_category->value,
            'visit_party_type' => $visit->visit_party_type->value,
            'male_count' => $visit->male_count,
            'female_count' => $visit->female_count,
            'photo_url' => $visit->photo_url,
            'service_type_name' => $visit->serviceType?->name,
            'target_unit_name' => $visit->targetUnit?->name,
            'target_employee_name' => $visit->targetEmployee?->full_name,
            'purpose_detail' => $visit->purpose_detail,
            'custom_answers' => CustomFieldValidator::formatAnswersWithLabels($visit->serviceType, $visit->custom_answers),
            'checkin_at' => $visit->checkin_at->toIso8601String(),
        ]);
    }
}
