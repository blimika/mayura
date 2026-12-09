<?php

namespace Database\Factories;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AuditLog>
 */
class AuditLogFactory extends Factory
{
    protected $model = AuditLog::class;

    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'satker_id' => null,
            'user_id' => null,
            'action' => 'UPDATE',
            'entity_name' => 'users',
            'entity_id' => 1,
            'changes_json' => ['after' => ['status' => 'ok']],
            'ip_address' => '127.0.0.1',
            'created_at' => now(),
        ];
    }
}
