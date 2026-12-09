<?php

namespace App\Policies;

use App\Concerns\ChecksSatkerOwnership;
use App\Enums\RoleEnum;
use App\Models\User;
use App\Models\WaNotificationLog;

class WaNotificationLogPolicy
{
    use ChecksSatkerOwnership;

    public function viewAny(User $user): bool
    {
        return $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])
            && $user->can('wa_logs.view');
    }

    public function retry(User $user, WaNotificationLog $log): bool
    {
        return $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value])
            && $user->can('wa_logs.retry')
            && $this->sameSatkerOrSuperAdmin($user, $log->satker_id);
    }
}
