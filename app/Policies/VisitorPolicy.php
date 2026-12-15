<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Enums\RoleEnum;
use App\Models\User;
use App\Models\Visitor;

class VisitorPolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->can('visitors.view');
    }

    public function view(User $user, Visitor $visitor): bool
    {
        return $user->can('visitors.view') && $this->sameSatkerOrSuperAdmin($user, $visitor->satker_id);
    }

    public function update(User $user, Visitor $visitor): bool
    {
        return $user->can('visitors.update') && $this->sameSatkerOrSuperAdmin($user, $visitor->satker_id);
    }

    public function delete(User $user, Visitor $visitor): bool
    {
        return $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])
            && $this->sameSatkerOrSuperAdmin($user, $visitor->satker_id);
    }
}
