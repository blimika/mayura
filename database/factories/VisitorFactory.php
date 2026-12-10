<?php

namespace Database\Factories;

use App\Enums\EducationEnum;
use App\Enums\GenderEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Models\Satker;
use App\Models\Visitor;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Visitor>
 */
class VisitorFactory extends Factory
{
    protected $model = Visitor::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'full_name' => fake()->name(),
            'phone_wa' => '0812'.fake()->unique()->numerify('########'),
            'email' => fake()->safeEmail(),
            'gender' => fake()->randomElement(GenderEnum::cases()),
            'birth_year' => fake()->numberBetween(1965, 2006),
            'institution_type' => fake()->randomElement(InstitutionTypeEnum::cases()),
            'institution_name' => fake()->company(),
            'occupation' => fake()->randomElement(OccupationEnum::values()),
            'education' => fake()->randomElement(EducationEnum::values()),
            'address' => fake()->address(),
        ];
    }
}
