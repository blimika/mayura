<?php

namespace Database\Factories;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => ! SatkerContext::isMultiSatkerEnabled()
                ? (SatkerContext::primarySatkerId() ?? Satker::factory())
                : Satker::factory(),
            'nip' => fake()->unique()->numerify('199#######20######'),
            'username' => Str::lower(fake()->unique()->lexify('pegawai_????').fake()->numerify('###')),
            'full_name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'phone_wa' => '0812'.fake()->numerify('########'),
            'password' => static::$password ??= Hash::make('password'),
            'unit_id' => null,
            'is_active' => true,
            'remember_token' => Str::random(10),
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ];
    }

    public function superAdmin(): static
    {
        return $this->state(fn (array $attributes) => [
            'satker_id' => null,
            'unit_id' => null,
        ])->afterCreating(function (User $user): void {
            $user->assignRole(RoleEnum::SUPER_ADMIN->value);
        });
    }

    public function withRole(RoleEnum $role): static
    {
        return $this->afterCreating(function (User $user) use ($role): void {
            $user->assignRole($role->value);
        });
    }

    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_active' => false,
        ]);
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Indicate that the model has two-factor authentication configured.
     */
    public function withTwoFactor(): static
    {
        return $this->state(fn (array $attributes) => [
            'two_factor_secret' => encrypt('secret'),
            'two_factor_recovery_codes' => encrypt(json_encode(['recovery-code-1'])),
            'two_factor_confirmed_at' => now(),
        ]);
    }
}
