<?php

namespace App\Http\Requests\Master;

use App\Concerns\ResolvesTargetSatker;
use App\Enums\RoleEnum;
use App\Models\User;
use App\Rules\WhatsAppNumber;
use App\Support\PhoneNormalizer;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class UserRequest extends FormRequest
{
    use ResolvesTargetSatker;

    public function authorize(): bool
    {
        /** @var User|null $targetUser */
        $targetUser = $this->route('user');

        return $targetUser instanceof User
            ? (bool) $this->user()?->can('update', $targetUser)
            : (bool) $this->user()?->can('create', User::class);
    }

    protected function prepareForValidation(): void
    {
        $actor = $this->user();
        $role = $this->input('role');
        $isSuperAdminActor = $actor instanceof User && $actor->hasRole(RoleEnum::SUPER_ADMIN);

        $satkerId = $isSuperAdminActor
            ? ($role === RoleEnum::SUPER_ADMIN->value
                ? null
                : $this->resolveTargetSatkerId($actor, $this->input('satker_id')))
            : $actor?->satker_id;

        $nip = is_string($this->input('nip')) ? trim($this->input('nip')) : null;
        $username = is_string($this->input('username')) ? Str::lower(trim($this->input('username'))) : $this->input('username');
        $email = is_string($this->input('email')) ? Str::lower(trim($this->input('email'))) : $this->input('email');
        $rawPhoneWa = $this->input('phone_wa');
        $phoneWa = is_string($rawPhoneWa) && PhoneNormalizer::isValid($rawPhoneWa)
            ? PhoneNormalizer::normalize($rawPhoneWa)
            : $rawPhoneWa;
        $unitId = $this->input('unit_id');

        $this->merge([
            'satker_id' => $satkerId,
            'nip' => $nip !== '' ? $nip : null,
            'username' => $username,
            'email' => $email,
            'phone_wa' => $phoneWa,
            'unit_id' => is_numeric($unitId) ? (int) $unitId : null,
            'is_active' => $this->boolean('is_active', true),
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $actor = $this->user();
        /** @var User|null $targetUser */
        $targetUser = $this->route('user');
        $isSuperAdminActor = $actor instanceof User && $actor->hasRole(RoleEnum::SUPER_ADMIN);

        $allowedRoles = $isSuperAdminActor
            ? RoleEnum::values()
            : [
                RoleEnum::ADMIN->value,
                RoleEnum::OPERATOR->value,
                RoleEnum::VIEWER->value,
            ];

        $role = $this->input('role');
        $satkerId = $this->input('satker_id');

        return [
            'role' => ['required', 'string', Rule::in($allowedRoles)],
            'satker_id' => [
                $role === RoleEnum::SUPER_ADMIN->value ? 'nullable' : 'required',
                'integer',
                'exists:satkers,id',
            ],
            'unit_id' => [
                'nullable',
                'integer',
                Rule::exists('units', 'id')->where(function ($query) use ($satkerId): void {
                    if (is_numeric($satkerId)) {
                        $query->where('satker_id', (int) $satkerId);
                    } else {
                        $query->whereRaw('1 = 0');
                    }
                }),
            ],
            'nip' => ['nullable', 'string', 'max:30', Rule::unique('users', 'nip')->ignore($targetUser?->id)],
            'username' => ['required', 'string', 'min:3', 'max:60', 'regex:/^[a-z0-9._-]+$/', Rule::unique('users', 'username')->ignore($targetUser?->id)],
            'full_name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:120', Rule::unique('users', 'email')->ignore($targetUser?->id)],
            'phone_wa' => ['required', 'string', 'min:8', 'max:25', new WhatsAppNumber],
            'password' => $targetUser instanceof User
                ? ['nullable', 'string', 'confirmed', Password::defaults()]
                : ['required', 'string', 'confirmed', Password::defaults()],
            'is_active' => ['required', 'boolean'],
        ];
    }
}
