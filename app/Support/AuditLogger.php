<?php

namespace App\Support;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;

final class AuditLogger
{
    /**
     * Record a structured audit trail entry.
     *
     * @param  array<string, mixed>|null  $changes
     */
    public static function record(
        ?Request $request,
        ?User $actor,
        string $action,
        string $entityName,
        ?int $entityId,
        ?int $satkerId = null,
        ?array $changes = null,
    ): void {
        AuditLog::query()->create([
            'satker_id' => $satkerId ?? $actor?->satker_id,
            'user_id' => $actor?->id,
            'action' => $action,
            'entity_name' => $entityName,
            'entity_id' => $entityId,
            'changes_json' => $changes,
            'ip_address' => $request?->ip(),
            'created_at' => now(),
        ]);
    }
}
