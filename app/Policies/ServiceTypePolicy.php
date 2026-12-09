<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Models\ServiceType;
use App\Models\User;

class ServiceTypePolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->can('service_types.view');
    }

    public function view(User $user, ServiceType $serviceType): bool
    {
        return $user->can('service_types.view') && $this->sameSatkerOrSuperAdmin($user, $serviceType->satker_id);
    }

    public function create(User $user): bool
    {
        return $user->can('service_types.create');
    }

    public function update(User $user, ServiceType $serviceType): bool
    {
        return $user->can('service_types.update') && $this->sameSatkerOrSuperAdmin($user, $serviceType->satker_id);
    }

    public function delete(User $user, ServiceType $serviceType): bool
    {
        return $user->can('service_types.delete') && $this->sameSatkerOrSuperAdmin($user, $serviceType->satker_id);
    }
}
