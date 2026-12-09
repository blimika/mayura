<?php

namespace Database\Factories;

use App\Enums\EventStatusEnum;
use App\Models\Event;
use App\Models\Satker;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    protected $model = Event::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'event_code' => 'EVT-5271-'.now()->format('Y').'-'.fake()->unique()->numerify('###'),
            'title' => fake()->sentence(4),
            'event_date' => now()->toDateString(),
            'start_time' => '09:00:00',
            'end_time' => '12:00:00',
            'location' => 'Aula BPS Kota Mataram',
            'unit_id' => null,
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => User::factory(),
        ];
    }
}
