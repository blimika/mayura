<?php

namespace Database\Factories;

use App\Models\Satker;
use App\Models\Unit;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Unit>
 */
class UnitFactory extends Factory
{
    protected $model = Unit::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'code' => strtoupper(fake()->unique()->lexify('UNIT_????')),
            'name' => fake()->words(3, true),
            'is_pst' => false,
            'is_active' => true,
        ];
    }
}
