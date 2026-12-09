<?php

namespace Database\Factories;

use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Visitor;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ServiceRequest>
 */
class ServiceRequestFactory extends Factory
{
    protected $model = ServiceRequest::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'ticket_number' => sprintf('PST-5271-%s-%s', now()->format('Y'), str_pad((string) fake()->unique()->numberBetween(1, 99999), 5, '0', STR_PAD_LEFT)),
            'tracking_pin' => fake()->numerify('####'),
            'visitor_id' => Visitor::factory(),
            'channel' => RequestChannelEnum::ONLINE,
            'service_type_id' => ServiceType::factory(),
            'subject' => fake()->sentence(5),
            'description' => fake()->paragraph(),
            'attachment_url' => null,
            'assigned_unit_id' => null,
            'assigned_to' => null,
            'current_status' => RequestStatusEnum::DIAJUKAN,
            'due_date' => now()->addDays(3)->toDateString(),
            'result_file_url' => null,
            'completed_at' => null,
        ];
    }
}
