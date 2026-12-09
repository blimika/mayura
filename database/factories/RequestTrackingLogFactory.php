<?php

namespace Database\Factories;

use App\Enums\RequestStatusEnum;
use App\Models\RequestTrackingLog;
use App\Models\ServiceRequest;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<RequestTrackingLog>
 */
class RequestTrackingLogFactory extends Factory
{
    protected $model = RequestTrackingLog::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'request_id' => ServiceRequest::factory(),
            'status_from' => null,
            'status_to' => RequestStatusEnum::DIAJUKAN,
            'public_note' => 'Permintaan layanan berhasil diterima sistem.',
            'internal_note' => null,
            'is_visible_to_visitor' => true,
            'updated_by' => null,
            'created_at' => now(),
        ];
    }
}
