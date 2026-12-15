<?php

namespace App\Http\Requests\Event;

use App\Models\Invitation;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class VerifyInvitationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('verify', Invitation::class);
    }

    protected function prepareForValidation(): void
    {
        $code = $this->input('code')
            ?? $this->input('qr_token')
            ?? $this->input('invite_code')
            ?? '';

        $this->merge([
            'code' => is_string($code) ? trim($code) : '',
            'confirm_different_date' => $this->boolean('confirm_different_date', false),
            'force_checkin' => $this->boolean('force_checkin', false),
        ]);
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'max:100'],
            'confirm_different_date' => ['boolean'],
            'force_checkin' => ['boolean'],
        ];
    }
}
