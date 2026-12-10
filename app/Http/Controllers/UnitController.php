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
use Illuminate\Support\Facades\DB;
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
            ->withCount(['users', 'events', 'assignedRequests', 'visits'])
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

        $allUnits = Unit::query()
            ->orderByDesc('is_active')
            ->orderBy('code')
            ->get(['id', 'satker_id', 'code', 'name', 'is_active']);

        return Inertia::render('units/index', [
            'units' => $units,
            'allUnits' => $allUnits,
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

        $counts = [
            'users' => $unit->users()->count(),
            'events' => $unit->events()->count(),
            'requests' => $unit->assignedRequests()->count(),
            'visits' => $unit->visits()->count(),
        ];
        $hasRelations = array_sum($counts) > 0;
        $force = $request->boolean('force');

        if ($hasRelations && ! $force) {
            $details = $this->formatUsageSummary($counts);

            return back()->with(
                'error',
                "Unit kerja {$unit->name} masih terhubung ke {$details}. Nonaktifkan unit atau pilih opsi hapus dengan lepas/pindah relasi.",
            );
        }

        $reassignTarget = null;
        $reassignId = $request->input('reassign_to_unit_id');
        if ($hasRelations && is_numeric($reassignId) && (int) $reassignId > 0) {
            $reassignTarget = Unit::query()
                ->where('satker_id', $unit->satker_id)
                ->where('id', (int) $reassignId)
                ->where('id', '!=', $unit->id)
                ->first();

            if (! $reassignTarget instanceof Unit) {
                return back()->with('error', 'Unit tujuan pemindahan tidak valid atau berbeda satker.');
            }
        }

        $deletedId = $unit->id;
        $satkerId = $unit->satker_id;
        $name = $unit->name;

        DB::transaction(function () use ($unit, $hasRelations, $reassignTarget): void {
            if ($hasRelations) {
                $targetId = $reassignTarget?->id;
                $unit->users()->update(['unit_id' => $targetId]);
                $unit->events()->update(['unit_id' => $targetId]);
                $unit->assignedRequests()->update(['assigned_unit_id' => $targetId]);
                $unit->visits()->update(['target_unit_id' => $targetId]);
            }

            $unit->delete();
        });

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'units',
            $deletedId,
            $satkerId,
            [
                'name' => $name,
                'force' => $force,
                'reassigned_to_unit_id' => $reassignTarget?->id,
                'reassigned_to_unit_name' => $reassignTarget?->name,
                'affected_counts' => $counts,
            ],
        );

        if ($hasRelations && $reassignTarget instanceof Unit) {
            return to_route('units.index')->with(
                'success',
                "Unit kerja {$name} berhasil dihapus dan data terkait dipindahkan ke {$reassignTarget->name}.",
            );
        }

        if ($hasRelations) {
            return to_route('units.index')->with(
                'success',
                "Unit kerja {$name} berhasil dihapus (relasi pada data terkait telah dilepas).",
            );
        }

        return to_route('units.index')->with('success', "Unit kerja {$name} berhasil dihapus.");
    }

    /**
     * @param  array{users: int, events: int, requests: int, visits: int}  $counts
     */
    private function formatUsageSummary(array $counts): string
    {
        $parts = [];
        if ($counts['users'] > 0) {
            $parts[] = "{$counts['users']} pegawai";
        }
        if ($counts['visits'] > 0) {
            $parts[] = "{$counts['visits']} kunjungan tamu";
        }
        if ($counts['requests'] > 0) {
            $parts[] = "{$counts['requests']} tiket layanan";
        }
        if ($counts['events'] > 0) {
            $parts[] = "{$counts['events']} event";
        }

        return implode(', ', $parts);
    }
}
