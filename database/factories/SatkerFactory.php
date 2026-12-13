<?php

namespace Database\Factories;

use App\Models\Satker;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Satker>
 */
class SatkerFactory extends Factory
{
    protected $model = Satker::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $code = fake()->unique()->numerify('6###');
        $city = fake()->unique()->city();

        return [
            'code' => $code,
            'slug' => Str::slug($city.'-'.$code),
            'name' => 'BPS '.$city,
            'app_name' => null,
            'address' => fake()->address(),
            'phone' => '(0370) '.fake()->numerify('6#####'),
            'email' => null,
            'logo_url' => null,
            'is_active' => true,
            'guestbook_photo_enabled' => true,
            'wa_gateway_url' => null,
            'wa_gateway_api_key' => null,
            'service_start_time' => '08:00',
            'service_end_time' => '16:00',
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'is_active' => false,
        ]);
    }
}
