<?php

namespace App\Http\Requests\Settings;

use App\Enums\RoleEnum;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class GuestbookSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user instanceof User
            && $user->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]);
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'guestbook_photo_enabled' => $this->boolean('guestbook_photo_enabled'),
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'guestbook_photo_enabled' => ['required', 'boolean'],
        ];
    }
}
