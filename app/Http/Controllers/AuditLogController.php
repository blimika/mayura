<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Models\AuditLog;
use App\Models\User;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', AuditLog::class);

        /** @var User $actor */
        $actor = $request->user();
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $activeSatkerId = SatkerContext::currentId();

        $search = trim((string) $request->string('search'));
        $action = trim((string) $request->string('action'));
        $entityName = trim((string) $request->string('entity_name'));

        $baseScope = AuditLog::query()
            ->when(
                ! $isSuperAdmin,
                fn (Builder $query) => $query->where('satker_id', $actor->satker_id),
                fn (Builder $query) => $activeSatkerId !== null ? $query->where('satker_id', $activeSatkerId) : $query,
            );

        $logs = (clone $baseScope)
            ->with(['satker:id,code,name', 'user:id,full_name,email'])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $sub) use ($search): void {
                    $sub->where('action', 'like', "%{$search}%")
                        ->orWhere('entity_name', 'like', "%{$search}%")
                        ->orWhere('ip_address', 'like', "%{$search}%")
                        ->orWhereHas('user', fn (Builder $u) => $u->where('full_name', 'like', "%{$search}%"));
                });
            })
            ->when($action !== '', fn (Builder $query) => $query->where('action', $action))
            ->when($entityName !== '', fn (Builder $query) => $query->where('entity_name', $entityName))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (AuditLog $log): array => [
                'id' => $log->id,
                'action' => $log->action,
                'entity_name' => $log->entity_name,
                'entity_id' => $log->entity_id,
                'changes_json' => $log->changes_json,
                'ip_address' => $log->ip_address,
                'created_at' => $log->created_at?->toIso8601String(),
                'satker' => $log->satker ? [
                    'id' => $log->satker->id,
                    'code' => $log->satker->code,
                    'name' => $log->satker->name,
                ] : null,
                'user' => $log->user ? [
                    'id' => $log->user->id,
                    'full_name' => $log->user->full_name,
                    'email' => $log->user->email,
                ] : null,
            ]);

        $actions = (clone $baseScope)
            ->select('action')
            ->distinct()
            ->orderBy('action')
            ->pluck('action')
            ->values()
            ->all();

        $entities = (clone $baseScope)
            ->select('entity_name')
            ->distinct()
            ->orderBy('entity_name')
            ->pluck('entity_name')
            ->values()
            ->all();

        return Inertia::render('audit-logs/index', [
            'logs' => $logs,
            'filters' => [
                'search' => $search,
                'action' => $action,
                'entity_name' => $entityName,
            ],
            'actions' => $actions,
            'entities' => $entities,
        ]);
    }
}
