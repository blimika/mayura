<?php

namespace App\Concerns;

use App\Enums\RoleEnum;
use App\Models\User;
use App\Support\SatkerContext;

trait ResolvesTargetSatker
{
    protected function resolveTargetSatkerId(?User $actor, mixed $inputSatkerId): ?int
    {
        if (! $actor instanceof User) {
            return null;
        }

        if (! SatkerContext::isMultiSatkerEnabled()) {
            return SatkerContext::primarySatkerId();
        }

        if ($actor->hasRole(RoleEnum::SUPER_ADMIN)) {
            if (is_numeric($inputSatkerId)) {
                return (int) $inputSatkerId;
            }

            return SatkerContext::currentId();
        }

        return $actor->satker_id;
    }
}
