<?php

namespace App\Concerns;

use App\Enums\RoleEnum;
use App\Models\User;
use Closure;

trait ValidatesVisitHandler
{
    /**
     * Build validation rules for selecting a serving operator (`handled_by`) within the visit's satker.
     *
     * @return list<mixed>
     */
    protected function visitHandlerRules(?int $satkerId): array
    {
        return [
            'nullable',
            'integer',
            function (string $attribute, mixed $value, Closure $fail) use ($satkerId): void {
                if ($value === null || $satkerId === null) {
                    return;
                }

                $operator = User::query()
                    ->whereKey((int) $value)
                    ->where('is_active', true)
                    ->first();

                if (
                    ! $operator instanceof User
                    || ! $operator->hasAnyRole([
                        RoleEnum::OPERATOR->value,
                        RoleEnum::ADMIN->value,
                        RoleEnum::SUPER_ADMIN->value,
                    ])
                    || ($operator->satker_id !== $satkerId && ! $operator->hasRole(RoleEnum::SUPER_ADMIN))
                ) {
                    $fail('Operator yang dipilih tidak valid untuk satuan kerja ini.');
                }
            },
        ];
    }
}
