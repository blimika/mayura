<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        $normalized = [
            ...$input,
            'full_name' => $input['full_name'] ?? $input['name'] ?? '',
            'username' => Str::lower(trim($input['username'] ?? Str::before($input['email'] ?? '', '@'))),
            'phone_wa' => $input['phone_wa'] ?? '',
        ];

        Validator::make($normalized, [
            'full_name' => $this->nameRules(),
            'username' => $this->usernameRules(),
            'email' => $this->emailRules(),
            'phone_wa' => ['nullable', 'string', 'max:20'],
            'password' => $this->passwordRules(),
        ])->validate();

        return User::create([
            'full_name' => $normalized['full_name'],
            'username' => $normalized['username'],
            'email' => $normalized['email'],
            'phone_wa' => $normalized['phone_wa'],
            'password' => $normalized['password'],
        ]);
    }
}
