<?php

namespace App\Policies;

use App\Enums\RoleEnum;
use App\Models\User;
use App\Support\SatkerContext;

class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])
            && $user->can('users.view');
    }

    public function view(User $user, User $target): bool
    {
        if (! $user->can('users.view')) {
            return false;
        }

        if ($user->hasRole(RoleEnum::SUPER_ADMIN)) {
            return $this->superAdminCanAccessTarget($target);
        }

        return $user->hasRole(RoleEnum::ADMIN)
            && $user->satker_id !== null
            && $target->satker_id === $user->satker_id
            && ! $target->hasRole(RoleEnum::SUPER_ADMIN);
    }

    public function create(User $user): bool
    {
        return $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])
            && $user->can('users.create');
    }

    public function update(User $user, User $target): bool
    {
        if (! $user->can('users.update')) {
            return false;
        }

        if ($user->hasRole(RoleEnum::SUPER_ADMIN)) {
            return $this->superAdminCanAccessTarget($target);
        }

        return $user->hasRole(RoleEnum::ADMIN)
            && $user->satker_id !== null
            && $target->satker_id === $user->satker_id
            && ! $target->hasRole(RoleEnum::SUPER_ADMIN);
    }

    public function delete(User $user, User $target): bool
    {
        if ($user->id === $target->id || ! $user->can('users.delete')) {
            return false;
        }

        if ($user->hasRole(RoleEnum::SUPER_ADMIN)) {
            return $this->superAdminCanAccessTarget($target);
        }

        return $user->hasRole(RoleEnum::ADMIN)
            && $user->satker_id !== null
            && $target->satker_id === $user->satker_id
            && ! $target->hasRole(RoleEnum::SUPER_ADMIN);
    }

    private function superAdminCanAccessTarget(User $target): bool
    {
        if (SatkerContext::isMultiSatkerEnabled()) {
            return true;
        }

        if ($target->hasRole(RoleEnum::SUPER_ADMIN)) {
            return true;
        }

        $primaryId = SatkerContext::primarySatkerId();

        return $primaryId !== null && $target->satker_id === $primaryId;
    }
}
