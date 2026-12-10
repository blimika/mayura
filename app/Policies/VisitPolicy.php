<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Enums\RoleEnum;
use App\Models\User;
use App\Models\Visit;

class VisitPolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->can('visits.view');
    }

    public function view(User $user, Visit $visit): bool
    {
        return $user->can('visits.view') && $this->sameSatkerOrSuperAdmin($user, $visit->satker_id);
    }

    public function create(User $user): bool
    {
        return $user->can('visits.create');
    }

    public function update(User $user, Visit $visit): bool
    {
        return $user->can('visits.update') && $this->sameSatkerOrSuperAdmin($user, $visit->satker_id);
    }

    public function escalate(User $user, Visit $visit): bool
    {
        return $user->can('visits.update')
            && $user->can('service_requests.create')
            && $this->sameSatkerOrSuperAdmin($user, $visit->satker_id);
    }

    public function delete(User $user, Visit $visit): bool
    {
        return $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])
            && $this->sameSatkerOrSuperAdmin($user, $visit->satker_id);
    }
}
