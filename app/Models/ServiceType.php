<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\ServiceCategoryEnum;
use Database\Factories\ServiceTypeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property ServiceCategoryEnum $category
 * @property string $name
 * @property int $sla_days
 * @property bool $requires_document
 * @property int $sort_order
 * @property array<int, array<string, mixed>>|null $custom_fields
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'category',
    'name',
    'sla_days',
    'requires_document',
    'sort_order',
    'custom_fields',
    'is_active',
])]
class ServiceType extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<ServiceTypeFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'category' => ServiceCategoryEnum::class,
            'sla_days' => 'integer',
            'requires_document' => 'boolean',
            'sort_order' => 'integer',
            'custom_fields' => 'array',
            'is_active' => 'boolean',
        ];
    }

    /**
     * @return HasMany<ServiceRequest, $this>
     */
    public function serviceRequests(): HasMany
    {
        return $this->hasMany(ServiceRequest::class);
    }

    /**
     * @return HasMany<Visit, $this>
     */
    public function visits(): HasMany
    {
        return $this->hasMany(Visit::class);
    }
}
