<?php

namespace Database\Factories;

use App\Enums\CheckinStatusEnum;
use App\Enums\WaSentStatusEnum;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Satker;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Invitation>
 */
class InvitationFactory extends Factory
{
    protected $model = Invitation::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'event_id' => Event::factory(),
            'visitor_id' => null,
            'invitee_name' => fake()->name(),
            'invitee_institution' => fake()->company(),
            'invitee_phone_wa' => '0812'.fake()->unique()->numerify('########'),
            'invite_code' => 'MTM-'.strtoupper(Str::random(4)),
            'qr_token' => bin2hex(random_bytes(20)),
            'wa_sent_status' => WaSentStatusEnum::PENDING,
            'wa_sent_at' => null,
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
            'checkin_at' => null,
            'verified_by' => null,
        ];
    }
}
