<?php

namespace Database\Factories;

use App\Models\Holiday;
use App\Models\Satker;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Holiday>
 */
class HolidayFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'holiday_date' => fake()->dateTimeBetween('now', '+1 year')->format('Y-m-d'),
            'name' => fake()->randomElement([
                'Hari Kemerdekaan Republik Indonesia',
                'Hari Raya Idul Fitri',
                'Hari Raya Nyepi',
                'Hari Raya Waisak',
                'Hari Raya Natal',
                'Cuti Bersama Nasional',
            ]),
            'is_national' => true,
            'description' => null,
            'created_by' => null,
        ];
    }
}
