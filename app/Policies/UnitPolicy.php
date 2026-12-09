<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Models\Unit;
use App\Models\User;

class UnitPolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->can('units.view');
    }

    public function view(User $user, Unit $unit): bool
    {
        return $user->can('units.view') && $this->sameSatkerOrSuperAdmin($user, $unit->satker_id);
    }

    public function create(User $user): bool
    {
        return $user->can('units.create');
    }

    public function update(User $user, Unit $unit): bool
    {
        return $user->can('units.update') && $this->sameSatkerOrSuperAdmin($user, $unit->satker_id);
    }

    public function delete(User $user, Unit $unit): bool
    {
        return $user->can('units.delete') && $this->sameSatkerOrSuperAdmin($user, $unit->satker_id);
    }
}
