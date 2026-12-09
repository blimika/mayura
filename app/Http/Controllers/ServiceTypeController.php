<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Http\Requests\Master\ServiceTypeRequest;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ServiceTypeController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', ServiceType::class);

        /** @var User $actor */
        $actor = $request->user();
        $multiSatker = SatkerContext::isMultiSatkerEnabled();
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $search = trim((string) $request->string('search'));
        $category = $request->string('category')->toString();

        $serviceTypes = ServiceType::query()
            ->with('satker:id,code,name')
            ->when($search !== '', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))
            ->when(
                in_array($category, ServiceCategoryEnum::values(), true),
                fn (Builder $query) => $query->where('category', $category),
            )
            ->orderBy('satker_id')
            ->orderBy('category')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('service-types/index', [
            'serviceTypes' => $serviceTypes,
            'filters' => [
                'search' => $search,
                'category' => $category,
            ],
            'categories' => array_map(
                fn (ServiceCategoryEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                ServiceCategoryEnum::cases(),
            ),
            'satkers' => ($multiSatker && $isSuperAdmin)
                ? Satker::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name'])
                : [],
            'defaultSatkerId' => SatkerContext::currentId(),
        ]);
    }

    public function store(ServiceTypeRequest $request): RedirectResponse
    {
        $this->authorize('create', ServiceType::class);

        $serviceType = ServiceType::query()->create($request->validated());

        AuditLogger::record(
            $request,
            $request->user(),
            'CREATE',
            'service_types',
            $serviceType->id,
            $serviceType->satker_id,
            $serviceType->only(['satker_id', 'category', 'name', 'sla_days', 'requires_document', 'sort_order', 'custom_fields', 'is_active']),
        );

        return to_route('service-types.index')->with('success', "Jenis layanan {$serviceType->name} berhasil ditambahkan.");
    }

    public function update(ServiceTypeRequest $request, ServiceType $serviceType): RedirectResponse
    {
        $this->authorize('update', $serviceType);

        $before = $serviceType->only(['satker_id', 'category', 'name', 'sla_days', 'requires_document', 'sort_order', 'custom_fields', 'is_active']);
        $serviceType->update($request->validated());

        AuditLogger::record(
            $request,
            $request->user(),
            'UPDATE',
            'service_types',
            $serviceType->id,
            $serviceType->satker_id,
            ['before' => $before, 'after' => $serviceType->only(array_keys($before))],
        );

        return to_route('service-types.index')->with('success', "Jenis layanan {$serviceType->name} berhasil diperbarui.");
    }

    public function destroy(Request $request, ServiceType $serviceType): RedirectResponse
    {
        $this->authorize('delete', $serviceType);

        if ($serviceType->serviceRequests()->exists() || $serviceType->visits()->exists()) {
            return back()->with('error', 'Jenis layanan tidak dapat dihapus karena sudah digunakan pada transaksi kunjungan atau permohonan.');
        }

        $deletedId = $serviceType->id;
        $satkerId = $serviceType->satker_id;
        $name = $serviceType->name;

        $serviceType->delete();

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'service_types',
            $deletedId,
            $satkerId,
            ['name' => $name],
        );

        return to_route('service-types.index')->with('success', "Jenis layanan {$name} berhasil dihapus.");
    }
}
