<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Enums\RoleEnum;
use App\Models\AuditLog;
use App\Models\User;

class AuditLogPolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])
            && $user->can('audit_logs.view');
    }

    public function view(User $user, AuditLog $auditLog): bool
    {
        return $this->viewAny($user)
            && ($user->hasRole(RoleEnum::SUPER_ADMIN) || $this->sameSatkerOrSuperAdmin($user, $auditLog->satker_id));
    }
}
