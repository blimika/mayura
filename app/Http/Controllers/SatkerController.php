<?php

namespace App\Http\Controllers;

use App\Http\Requests\Master\SatkerRequest;
use App\Models\Satker;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SatkerController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Satker::class);

        $search = trim((string) $request->string('search'));
        $status = $request->string('status')->toString();

        $satkers = Satker::query()
            ->withCount(['units', 'users', 'serviceTypes'])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('code', 'like', "%{$search}%")
                        ->orWhere('slug', 'like', "%{$search}%")
                        ->orWhere('name', 'like', "%{$search}%");
                });
            })
            ->when($status === 'active', fn (Builder $query) => $query->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $query) => $query->where('is_active', false))
            ->orderBy('code')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('satkers/index', [
            'satkers' => $satkers,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
        ]);
    }

    public function store(SatkerRequest $request): RedirectResponse
    {
        $this->authorize('create', Satker::class);

        $satker = Satker::query()->create($request->validated());

        AuditLogger::record(
            $request,
            $request->user(),
            'CREATE',
            'satkers',
            $satker->id,
            $satker->id,
            $satker->only(['code', 'slug', 'name', 'is_active']),
        );

        return to_route('satkers.index')->with('success', "Satker {$satker->name} berhasil ditambahkan.");
    }

    public function update(SatkerRequest $request, Satker $satker): RedirectResponse
    {
        $this->authorize('update', $satker);

        $before = $satker->only(['code', 'slug', 'name', 'address', 'phone', 'logo_url', 'is_active']);
        $satker->update($request->validated());

        AuditLogger::record(
            $request,
            $request->user(),
            'UPDATE',
            'satkers',
            $satker->id,
            $satker->id,
            ['before' => $before, 'after' => $satker->only(array_keys($before))],
        );

        return to_route('satkers.index')->with('success', "Satker {$satker->name} berhasil diperbarui.");
    }

    public function destroy(Request $request, Satker $satker): RedirectResponse
    {
        $this->authorize('delete', $satker);

        if (
            $satker->users()->exists()
            || $satker->visitors()->exists()
            || $satker->events()->exists()
            || $satker->serviceRequests()->exists()
            || $satker->visits()->exists()
        ) {
            return back()->with('error', 'Satker tidak dapat dihapus karena masih memiliki pegawai atau data operasional.');
        }

        $deletedId = $satker->id;
        $deletedName = $satker->name;

        if (SatkerContext::sessionId() === $deletedId) {
            SatkerContext::clear();
        }

        $satker->delete();

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'satkers',
            $deletedId,
            null,
            ['name' => $deletedName],
        );

        return to_route('satkers.index')->with('success', "Satker {$deletedName} berhasil dihapus.");
    }
}
