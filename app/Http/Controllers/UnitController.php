<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Http\Requests\Master\UnitRequest;
use App\Models\Satker;
use App\Models\Unit;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class UnitController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Unit::class);

        /** @var User $actor */
        $actor = $request->user();
        $multiSatker = SatkerContext::isMultiSatkerEnabled();
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $search = trim((string) $request->string('search'));
        $status = $request->string('status')->toString();

        $units = Unit::query()
            ->with('satker:id,code,name')
            ->withCount('users')
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('code', 'like', "%{$search}%")
                        ->orWhere('name', 'like', "%{$search}%");
                });
            })
            ->when($status === 'active', fn (Builder $query) => $query->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $query) => $query->where('is_active', false))
            ->orderBy('satker_id')
            ->orderByDesc('is_pst')
            ->orderBy('code')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('units/index', [
            'units' => $units,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
            'satkers' => ($multiSatker && $isSuperAdmin)
                ? Satker::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name'])
                : [],
            'defaultSatkerId' => SatkerContext::currentId(),
        ]);
    }

    public function store(UnitRequest $request): RedirectResponse
    {
        $this->authorize('create', Unit::class);

        $unit = Unit::query()->create($request->validated());

        AuditLogger::record(
            $request,
            $request->user(),
            'CREATE',
            'units',
            $unit->id,
            $unit->satker_id,
            $unit->only(['satker_id', 'code', 'name', 'is_pst', 'is_active']),
        );

        return to_route('units.index')->with('success', "Unit kerja {$unit->name} berhasil ditambahkan.");
    }

    public function update(UnitRequest $request, Unit $unit): RedirectResponse
    {
        $this->authorize('update', $unit);

        $before = $unit->only(['satker_id', 'code', 'name', 'is_pst', 'is_active']);
        $unit->update($request->validated());

        AuditLogger::record(
            $request,
            $request->user(),
            'UPDATE',
            'units',
            $unit->id,
            $unit->satker_id,
            ['before' => $before, 'after' => $unit->only(array_keys($before))],
        );

        return to_route('units.index')->with('success', "Unit kerja {$unit->name} berhasil diperbarui.");
    }

    public function destroy(Request $request, Unit $unit): RedirectResponse
    {
        $this->authorize('delete', $unit);

        if (
            $unit->users()->exists()
            || $unit->events()->exists()
            || $unit->assignedRequests()->exists()
            || $unit->visits()->exists()
        ) {
            return back()->with('error', 'Unit kerja tidak dapat dihapus karena masih digunakan oleh pegawai atau data operasional.');
        }

        $deletedId = $unit->id;
        $satkerId = $unit->satker_id;
        $name = $unit->name;

        $unit->delete();

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'units',
            $deletedId,
            $satkerId,
            ['name' => $name],
        );

        return to_route('units.index')->with('success', "Unit kerja {$name} berhasil dihapus.");
    }
}
