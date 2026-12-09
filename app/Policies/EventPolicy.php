<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Models\Event;
use App\Models\User;

class EventPolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->can('events.view');
    }

    public function view(User $user, Event $event): bool
    {
        return $user->can('events.view') && $this->sameSatkerOrSuperAdmin($user, $event->satker_id);
    }

    public function create(User $user): bool
    {
        return $user->can('events.create');
    }

    public function update(User $user, Event $event): bool
    {
        return $user->can('events.update') && $this->sameSatkerOrSuperAdmin($user, $event->satker_id);
    }

    public function delete(User $user, Event $event): bool
    {
        return $user->can('events.delete') && $this->sameSatkerOrSuperAdmin($user, $event->satker_id);
    }

    public function manageParticipants(User $user, Event $event): bool
    {
        return ($user->can('invitations.create') || $user->can('invitations.send_wa'))
            && $this->sameSatkerOrSuperAdmin($user, $event->satker_id);
    }

    public function exportPdf(User $user, Event $event): bool
    {
        return $user->can('events.view')
            && $user->can('invitations.view')
            && $this->sameSatkerOrSuperAdmin($user, $event->satker_id);
    }
}
