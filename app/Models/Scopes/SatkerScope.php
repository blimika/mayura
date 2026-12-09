<?php

namespace App\Models\Scopes;

use App\Enums\RoleEnum;
use App\Models\User;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;
use Illuminate\Support\Facades\Auth;

/**
 * @implements Scope<Model>
 */
class SatkerScope implements Scope
{
    /**
     * Apply the scope to a given Eloquent query builder.
     *
     * @param  Builder<covariant Model>  $builder
     */
    public function apply(Builder $builder, Model $model): void
    {
        $overrideId = SatkerContext::overrideId();

        if ($overrideId !== null) {
            $builder->where($model->qualifyColumn('satker_id'), $overrideId);

            return;
        }

        $user = Auth::user();

        if (! $user instanceof User) {
            return;
        }

        if (! SatkerContext::isMultiSatkerEnabled()) {
            $primaryId = SatkerContext::primarySatkerId();

            if ($primaryId === null) {
                $builder->whereRaw('1 = 0');

                return;
            }

            $builder->where($model->qualifyColumn('satker_id'), $primaryId);

            return;
        }

        if ($user->hasRole(RoleEnum::SUPER_ADMIN)) {
            $activeSatkerId = SatkerContext::sessionId();

            if ($activeSatkerId !== null) {
                $builder->where($model->qualifyColumn('satker_id'), $activeSatkerId);
            }

            return;
        }

        if ($user->satker_id === null) {
            $builder->whereRaw('1 = 0');

            return;
        }

        $builder->where($model->qualifyColumn('satker_id'), $user->satker_id);
    }
}
