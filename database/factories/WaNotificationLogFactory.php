<?php

namespace Database\Factories;

use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\Satker;
use App\Models\WaNotificationLog;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<WaNotificationLog>
 */
class WaNotificationLogFactory extends Factory
{
    protected $model = WaNotificationLog::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'recipient_phone' => '0812'.fake()->numerify('########'),
            'template_type' => WaTemplateTypeEnum::TIKET_BARU,
            'message_body' => fake()->sentence(),
            'status' => WaLogStatusEnum::SENT,
            'sent_at' => now(),
        ];
    }

    public function failed(): static
    {
        return $this->state(fn (): array => [
            'status' => WaLogStatusEnum::FAILED,
            'sent_at' => null,
        ]);
    }
}
