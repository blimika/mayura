<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Models\Invitation;
use App\Models\User;

class InvitationPolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->can('invitations.view');
    }

    public function view(User $user, Invitation $invitation): bool
    {
        return $user->can('invitations.view') && $this->sameSatkerOrSuperAdmin($user, $invitation->satker_id);
    }

    public function create(User $user): bool
    {
        return $user->can('invitations.create');
    }

    public function delete(User $user, Invitation $invitation): bool
    {
        return $user->can('invitations.delete') && $this->sameSatkerOrSuperAdmin($user, $invitation->satker_id);
    }

    public function sendWa(User $user, Invitation $invitation): bool
    {
        return $user->can('invitations.send_wa') && $this->sameSatkerOrSuperAdmin($user, $invitation->satker_id);
    }

    public function verify(User $user): bool
    {
        return $user->can('invitations.verify');
    }
}
