<?php

namespace App\Http\Controllers;

use App\Concerns\ResolvesTargetSatker;
use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Http\Requests\Operational\UpdateVisitorRequest;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\Visit;
use App\Models\Visitor;
use App\Services\VisitorOptionService;
use App\Services\VisitorService;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class VisitorController extends Controller
{
    use ResolvesTargetSatker;

    /**
     * Public WhatsApp auto-fill lookup scoped to Satker slug.
     */
    public function lookup(Request $request, Satker $satker, VisitorService $visitorService): JsonResponse
    {
        abort_unless($satker->is_active, 404);

        $phoneWa = (string) $request->query('phone_wa', '');
        $visitor = $visitorService->lookupByPhone($satker, $phoneWa);

        return response()->json($this->formatLookupPayload($visitor));
    }

    /**
     * Internal authenticated lookup for receptionist manual walk-in entry.
     */
    public function internalLookup(Request $request, VisitorService $visitorService): JsonResponse
    {
        $this->authorize('viewAny', Visitor::class);

        $satkerId = $this->resolveTargetSatkerId($request->user(), $request->query('satker_id'));
        $satker = $satkerId !== null ? Satker::query()->find($satkerId) : null;

        if (! $satker instanceof Satker) {
            return response()->json($this->formatLookupPayload(null));
        }

        $phoneWa = (string) $request->query('phone_wa', '');
        $visitor = $visitorService->lookupByPhone($satker, $phoneWa);

        return response()->json($this->formatLookupPayload($visitor));
    }

    public function index(Request $request, VisitorOptionService $optionService): Response
    {
        $this->authorize('viewAny', Visitor::class);

        $search = trim((string) $request->string('search'));
        $institutionType = $request->string('institution_type')->toString();
        $occupation = trim((string) $request->string('occupation'));
        $education = trim((string) $request->string('education'));

        $visitors = Visitor::query()
            ->with('satker:id,code,name')
            ->withCount(['visits', 'serviceRequests'])
            ->addSelect([
                'latest_photo_url' => Visit::query()
                    ->select('photo_url')
                    ->whereColumn('visitor_id', 'visitors.id')
                    ->whereNotNull('photo_url')
                    ->where('photo_url', '!=', '')
                    ->orderByDesc('checkin_at')
                    ->limit(1),
            ])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('full_name', 'like', "%{$search}%")
                        ->orWhere('phone_wa', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('institution_name', 'like', "%{$search}%");
                });
            })
            ->when(
                in_array($institutionType, InstitutionTypeEnum::values(), true),
                fn (Builder $query) => $query->where('institution_type', $institutionType),
            )
            ->when($occupation !== '', fn (Builder $query) => $query->where('occupation', $occupation))
            ->when($education !== '', fn (Builder $query) => $query->where('education', $education))
            ->orderByDesc('updated_at')
            ->paginate(15)
            ->withQueryString();

        $activeSatker = SatkerContext::current() ?? SatkerContext::primarySatker();

        /** @var list<int> $pageSatkerIds */
        $pageSatkerIds = collect($visitors->items())
            ->pluck('satker_id')
            ->filter()
            ->unique()
            ->values()
            ->all();

        $satkersById = count($pageSatkerIds) > 0
            ? Satker::query()
                ->whereIn('id', $pageSatkerIds)
                ->get(['id', 'occupation_options', 'education_options'])
                ->keyBy('id')
            : collect();

        $satkerProfileOptions = [];
        foreach ($satkersById as $satkerId => $satkerModel) {
            $satkerProfileOptions[(string) $satkerId] = [
                'occupations' => $optionService->occupationSelectOptions($satkerModel),
                'educations' => $optionService->educationSelectOptions($satkerModel),
            ];
        }

        $stats = [
            'total' => Visitor::query()->count(),
            'withVisits' => Visitor::query()->has('visits')->count(),
            'withRequests' => Visitor::query()->has('serviceRequests')->count(),
            'newThisMonth' => Visitor::query()
                ->where('created_at', '>=', now()->startOfMonth())
                ->count(),
        ];

        return Inertia::render('visitors/index', [
            'visitors' => $visitors,
            'stats' => $stats,
            'filters' => [
                'search' => $search,
                'institution_type' => $institutionType,
                'occupation' => $occupation,
                'education' => $education,
            ],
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
            'satkerProfileOptions' => $satkerProfileOptions,
        ]);
    }

    public function show(Visitor $visitor, VisitorOptionService $optionService): Response
    {
        $this->authorize('view', $visitor);

        $visitor->load('satker:id,code,slug,name,occupation_options,education_options');

        $visits = $visitor->visits()
            ->with([
                'serviceType:id,category,name,sla_days',
                'targetUnit:id,code,name',
                'targetEmployee:id,full_name',
                'handler:id,full_name',
                'linkedRequest:id,ticket_number,current_status',
            ])
            ->orderByDesc('checkin_at')
            ->get()
            ->map(fn (Visit $visit): array => [
                'id' => $visit->id,
                'visit_code' => $visit->visit_code,
                'queue_number' => $visit->queue_number,
                'visit_category' => $visit->visit_category->value,
                'visit_party_type' => $visit->visit_party_type->value,
                'male_count' => $visit->male_count,
                'female_count' => $visit->female_count,
                'status' => $visit->status->value,
                'purpose_detail' => $visit->purpose_detail,
                'follow_up_note' => $visit->follow_up_note,
                'custom_answers' => $visit->custom_answers,
                'attachment_url' => $visit->attachment_url,
                'photo_url' => $visit->photo_url,
                'checkin_at' => $visit->checkin_at->toIso8601String(),
                'checkout_at' => $visit->checkout_at?->toIso8601String(),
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
                'handler' => $visit->handler ? [
                    'id' => $visit->handler->id,
                    'full_name' => $visit->handler->full_name,
                ] : null,
                'linked_request' => $visit->linkedRequest ? [
                    'id' => $visit->linkedRequest->id,
                    'ticket_number' => $visit->linkedRequest->ticket_number,
                    'current_status' => $visit->linkedRequest->current_status->value,
                ] : null,
            ]);

        $serviceRequests = $visitor->serviceRequests()
            ->with([
                'serviceType:id,name,sla_days',
                'assignedUnit:id,code,name',
                'assignee:id,full_name',
            ])
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (ServiceRequest $serviceRequest): array => [
                'id' => $serviceRequest->id,
                'ticket_number' => $serviceRequest->ticket_number,
                'channel' => $serviceRequest->channel->value,
                'subject' => $serviceRequest->subject,
                'current_status' => $serviceRequest->current_status->value,
                'due_date' => $serviceRequest->due_date?->toDateString(),
                'created_at' => $serviceRequest->created_at?->toIso8601String(),
                'service_type' => $serviceRequest->serviceType ? [
                    'id' => $serviceRequest->serviceType->id,
                    'name' => $serviceRequest->serviceType->name,
                ] : null,
                'assigned_unit' => $serviceRequest->assignedUnit ? [
                    'id' => $serviceRequest->assignedUnit->id,
                    'code' => $serviceRequest->assignedUnit->code,
                    'name' => $serviceRequest->assignedUnit->name,
                ] : null,
                'assignee' => $serviceRequest->assignee ? [
                    'id' => $serviceRequest->assignee->id,
                    'full_name' => $serviceRequest->assignee->full_name,
                ] : null,
            ]);

        return Inertia::render('visitors/show', [
            'visitor' => [
                'id' => $visitor->id,
                'satker_id' => $visitor->satker_id,
                'full_name' => $visitor->full_name,
                'phone_wa' => $visitor->phone_wa,
                'email' => $visitor->email,
                'gender' => $visitor->gender?->value,
                'birth_year' => $visitor->birth_year,
                'institution_type' => $visitor->institution_type->value,
                'institution_name' => $visitor->institution_name,
                'occupation' => $visitor->occupation,
                'education' => $visitor->education,
                'address' => $visitor->address,
                'created_at' => $visitor->created_at?->toIso8601String(),
                'updated_at' => $visitor->updated_at?->toIso8601String(),
                'satker' => $visitor->satker ? [
                    'id' => $visitor->satker->id,
                    'code' => $visitor->satker->code,
                    'name' => $visitor->satker->name,
                ] : null,
            ],
            'visits' => $visits,
            'serviceRequests' => $serviceRequests,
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
            'occupations' => $optionService->occupationSelectOptions($visitor->satker, $visitor->occupation),
            'educations' => $optionService->educationSelectOptions($visitor->satker, $visitor->education),
        ]);
    }

    public function update(UpdateVisitorRequest $request, Visitor $visitor): RedirectResponse
    {
        $this->authorize('update', $visitor);

        $before = $visitor->only([
            'full_name',
            'phone_wa',
            'email',
            'gender',
            'birth_year',
            'institution_type',
            'institution_name',
            'occupation',
            'education',
            'address',
        ]);

        $validated = $request->validated();
        if (! isset($validated['institution_type']) || $validated['institution_type'] === '') {
            unset($validated['institution_type']);
        }

        $visitor->update($validated);

        AuditLogger::record(
            $request,
            $request->user(),
            'UPDATE',
            'visitors',
            $visitor->id,
            $visitor->satker_id,
            ['before' => $before, 'after' => $visitor->only(array_keys($before))],
        );

        return back()->with('success', "Profil pengunjung {$visitor->full_name} berhasil diperbarui.");
    }

    public function destroy(Request $request, Visitor $visitor): RedirectResponse
    {
        $this->authorize('delete', $visitor);

        $serviceRequestsCount = $visitor->serviceRequests()->count();
        if ($serviceRequestsCount > 0) {
            return back()->with(
                'error',
                "Pengunjung {$visitor->full_name} masih memiliki {$serviceRequestsCount} tiket layanan sehingga tidak dapat dihapus.",
            );
        }

        $deletedId = $visitor->id;
        $satkerId = $visitor->satker_id;
        $fullName = $visitor->full_name;
        $phoneWa = $visitor->phone_wa;
        $publicFilesToDelete = [];
        $deletedVisitsCount = 0;

        DB::transaction(function () use ($visitor, &$publicFilesToDelete, &$deletedVisitsCount): void {
            $visits = $visitor->visits()->get();
            $deletedVisitsCount = $visits->count();

            foreach ($visits as $visit) {
                foreach ([$visit->photo_url, $visit->attachment_url] as $publicUrl) {
                    if (is_string($publicUrl) && str_starts_with($publicUrl, '/storage/')) {
                        $relativePath = substr($publicUrl, strlen('/storage/'));
                        if ($relativePath !== '') {
                            $publicFilesToDelete[] = $relativePath;
                        }
                    }
                }
                $visit->delete();
            }

            $visitor->delete();
        });

        foreach ($publicFilesToDelete as $relativePath) {
            Storage::disk('public')->delete($relativePath);
        }

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'visitors',
            $deletedId,
            $satkerId,
            [
                'full_name' => $fullName,
                'phone_wa' => $phoneWa,
                'deleted_visits_count' => $deletedVisitsCount,
            ],
        );

        return to_route('visitors.index')->with('success', "Data pengunjung {$fullName} berhasil dihapus.");
    }

    /**
     * @return array<string, mixed>
     */
    private function formatLookupPayload(?Visitor $visitor): array
    {
        if (! $visitor instanceof Visitor) {
            return [
                'found' => false,
                'visitor' => null,
            ];
        }

        return [
            'found' => true,
            'visitor' => [
                'full_name' => $visitor->full_name,
                'phone_wa' => $visitor->phone_wa,
                'email' => $visitor->email,
                'gender' => $visitor->gender?->value,
                'birth_year' => $visitor->birth_year,
                'institution_type' => $visitor->institution_type->value,
                'institution_name' => $visitor->institution_name,
                'occupation' => $visitor->occupation,
                'education' => $visitor->education,
                'address' => $visitor->address,
            ],
        ];
    }
}
