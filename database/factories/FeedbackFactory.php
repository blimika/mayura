<?php

namespace Database\Factories;

use App\Models\Feedback;
use App\Models\Satker;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Feedback>
 */
class FeedbackFactory extends Factory
{
    protected $model = Feedback::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $staffRating = fake()->numberBetween(4, 5);
        $facilityRating = fake()->numberBetween(4, 5);

        return [
            'satker_id' => Satker::factory(),
            'visit_id' => null,
            'request_id' => null,
            'rating' => round(($staffRating + $facilityRating) / 2, 2),
            'staff_rating' => $staffRating,
            'facility_rating' => $facilityRating,
            'comment' => fake()->sentence(),
            'created_at' => now(),
        ];
    }
}
