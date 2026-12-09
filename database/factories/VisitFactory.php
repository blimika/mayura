<?php

namespace Database\Factories;

use App\Enums\VisitCategoryEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Enums\VisitStatusEnum;
use App\Models\Satker;
use App\Models\Visit;
use App\Models\Visitor;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Visit>
 */
class VisitFactory extends Factory
{
    protected $model = Visit::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => Satker::factory(),
            'visit_code' => 'VIS-5271-'.now()->format('Ymd').'-'.fake()->unique()->numerify('###'),
            'queue_number' => null,
            'visitor_id' => Visitor::factory(),
            'visit_category' => VisitCategoryEnum::PST,
            'visit_party_type' => VisitPartyTypeEnum::PERORANGAN,
            'male_count' => null,
            'female_count' => null,
            'service_type_id' => null,
            'invitation_id' => null,
            'target_unit_id' => null,
            'target_employee_id' => null,
            'purpose_detail' => fake()->sentence(),
            'follow_up_note' => null,
            'custom_answers' => null,
            'attachment_url' => null,
            'photo_url' => null,
            'status' => VisitStatusEnum::MENUNGGU,
            'linked_request_id' => null,
            'checkin_at' => now(),
            'called_at' => null,
            'call_count' => 0,
            'checkout_at' => null,
            'handled_by' => null,
        ];
    }
}
