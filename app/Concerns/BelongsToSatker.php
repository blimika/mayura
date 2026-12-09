<?php

namespace App\Concerns;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\User;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Auth;

trait BelongsToSatker
{
    public static function bootBelongsToSatker(): void
    {
        static::addGlobalScope(new SatkerScope);

        static::creating(function (Model $model): void {
            $overrideId = SatkerContext::overrideId();

            if ($overrideId !== null) {
                $model->setAttribute('satker_id', $overrideId);

                return;
            }

            $user = Auth::user();

            if (! SatkerContext::isMultiSatkerEnabled()) {
                if ($user instanceof User || $model->getAttribute('satker_id') === null) {
                    $primaryId = SatkerContext::primarySatkerId();

                    if ($primaryId !== null) {
                        $model->setAttribute('satker_id', $primaryId);
                    }
                }

                return;
            }

            if ($user instanceof User && ! $user->hasRole(RoleEnum::SUPER_ADMIN) && $user->satker_id !== null) {
                $model->setAttribute('satker_id', $user->satker_id);

                return;
            }

            if ($model->getAttribute('satker_id') === null) {
                $satkerId = SatkerContext::currentId();

                if ($satkerId !== null) {
                    $model->setAttribute('satker_id', $satkerId);
                }
            }
        });
    }

    /**
     * @return BelongsTo<Satker, $this>
     */
    public function satker(): BelongsTo
    {
        return $this->belongsTo(Satker::class);
    }
}
