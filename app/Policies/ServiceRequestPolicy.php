<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Enums\RoleEnum;
use App\Models\ServiceRequest;
use App\Models\User;

class ServiceRequestPolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->can('service_requests.view');
    }

    public function view(User $user, ServiceRequest $serviceRequest): bool
    {
        return $user->can('service_requests.view')
            && $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id);
    }

    public function assign(User $user, ServiceRequest $serviceRequest): bool
    {
        return $user->can('service_requests.assign')
            && $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id);
    }

    public function updateStatus(User $user, ServiceRequest $serviceRequest): bool
    {
        if (! $user->can('service_requests.update_status') || ! $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id)) {
            return false;
        }

        if ($user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])) {
            return true;
        }

        // Assigned tickets can only be updated by the PIC or operators in the assigned unit
        if ($serviceRequest->assigned_to !== null || $serviceRequest->assigned_unit_id !== null) {
            if ($serviceRequest->assigned_to === $user->id) {
                return true;
            }

            return $serviceRequest->assigned_unit_id !== null
                && $user->unit_id !== null
                && $serviceRequest->assigned_unit_id === $user->unit_id;
        }

        // Unassigned incoming tickets can be verified/processed by same-satker operators
        return true;
    }

    public function uploadResult(User $user, ServiceRequest $serviceRequest): bool
    {
        return $user->can('service_requests.upload_result') && $this->updateStatus($user, $serviceRequest);
    }

    public function sendSkd(User $user, ServiceRequest $serviceRequest): bool
    {
        return ($user->can('service_requests.update_status') || $user->can('visits.update'))
            && $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id);
    }
}
