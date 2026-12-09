<?php

namespace Database\Factories;

use App\Enums\DutyRoleEnum;
use App\Models\DutySchedule;
use App\Models\Satker;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DutySchedule>
 */
class DutyScheduleFactory extends Factory
{
    protected $model = DutySchedule::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'duty_date' => now('Asia/Makassar')->toDateString(),
            'duty_role' => DutyRoleEnum::PST,
            'slot_number' => 1,
            'user_id' => User::factory(),
            'notes' => null,
            'notified_at' => null,
            'created_by' => null,
        ];
    }
}
