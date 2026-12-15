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
        if (! $user->can('service_requests.assign') || ! $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id)) {
            return false;
        }

        return ! $serviceRequest->current_status->isTerminal();
    }

    public function claim(User $user, ServiceRequest $serviceRequest): bool
    {
        if (! $user->can('service_requests.update_status') || ! $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id)) {
            return false;
        }

        if ($serviceRequest->current_status->isTerminal()) {
            return false;
        }

        return $serviceRequest->assigned_to === null;
    }

    public function updateStatus(User $user, ServiceRequest $serviceRequest): bool
    {
        if (! $user->can('service_requests.update_status') || ! $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id)) {
            return false;
        }

        if ($user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])) {
            return true;
        }

        // Only the operator who claimed the ticket or was delegated as PIC can process it
        return $serviceRequest->assigned_to !== null
            && $serviceRequest->assigned_to === $user->id;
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

    public function remindFeedback(User $user, ServiceRequest $serviceRequest): bool
    {
        return ($user->can('service_requests.update_status') || $user->can('visits.update'))
            && $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id);
    }

    public function delete(User $user, ServiceRequest $serviceRequest): bool
    {
        return $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])
            && $this->sameSatkerOrSuperAdmin($user, $serviceRequest->satker_id);
    }
}
