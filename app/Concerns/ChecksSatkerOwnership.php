<?php

namespace App\Concerns;

use App\Enums\RoleEnum;
use App\Models\User;
use App\Support\SatkerContext;

trait ChecksSatkerOwnership
{
    protected function sameSatkerOrSuperAdmin(User $user, ?int $modelSatkerId): bool
    {
        if (! SatkerContext::isMultiSatkerEnabled()) {
            $primaryId = SatkerContext::primarySatkerId();

            return $primaryId !== null && $modelSatkerId === $primaryId;
        }

        if ($user->hasRole(RoleEnum::SUPER_ADMIN)) {
            return true;
        }

        return $user->satker_id !== null && $user->satker_id === $modelSatkerId;
    }
}
