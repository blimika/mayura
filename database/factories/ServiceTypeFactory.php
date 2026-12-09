<?php

namespace Database\Factories;

use App\Enums\ServiceCategoryEnum;
use App\Models\Satker;
use App\Models\ServiceType;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ServiceType>
 */
class ServiceTypeFactory extends Factory
{
    protected $model = ServiceType::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'category' => fake()->randomElement(ServiceCategoryEnum::cases()),
            'name' => fake()->words(3, true),
            'sla_days' => fake()->numberBetween(1, 7),
            'requires_document' => false,
            'sort_order' => 0,
            'custom_fields' => null,
            'is_active' => true,
        ];
    }
}
