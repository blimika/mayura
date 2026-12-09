<?php

namespace App\Policies;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use App\Support\SatkerContext;

class SatkerPolicy
{
    public function viewAny(User $user): bool
    {
        return SatkerContext::isMultiSatkerEnabled()
            && $user->hasRole(RoleEnum::SUPER_ADMIN)
            && $user->can('satkers.view');
    }

    public function view(User $user, Satker $satker): bool
    {
        return SatkerContext::isMultiSatkerEnabled()
            && $user->hasRole(RoleEnum::SUPER_ADMIN)
            && $user->can('satkers.view');
    }

    public function create(User $user): bool
    {
        return SatkerContext::isMultiSatkerEnabled()
            && $user->hasRole(RoleEnum::SUPER_ADMIN)
            && $user->can('satkers.create');
    }

    public function update(User $user, Satker $satker): bool
    {
        return SatkerContext::isMultiSatkerEnabled()
            && $user->hasRole(RoleEnum::SUPER_ADMIN)
            && $user->can('satkers.update');
    }

    public function delete(User $user, Satker $satker): bool
    {
        return SatkerContext::isMultiSatkerEnabled()
            && $user->hasRole(RoleEnum::SUPER_ADMIN)
            && $user->can('satkers.delete');
    }
}
