<?php

namespace App\Http\Requests\Settings;

use App\Concerns\ProfileValidationRules;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

class ProfileUpdateRequest extends FormRequest
{
    use ProfileValidationRules;

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $updates = [];

        if (! $this->filled('full_name') && is_string($this->input('name'))) {
            $updates['full_name'] = $this->input('name');
        }

        if (is_string($this->input('username'))) {
            $updates['username'] = Str::lower(trim($this->input('username')));
        }

        if (config('fortify.lowercase_usernames') && is_string($this->input('email'))) {
            $updates['email'] = Str::lower($this->input('email'));
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return $this->profileRules($this->user()->id);
    }
}
