<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\EventStatusEnum;
use Database\Factories\EventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property string $event_code
 * @property string $title
 * @property string|null $description
 * @property Carbon $event_date
 * @property string $start_time
 * @property string|null $end_time
 * @property string $location
 * @property int|null $unit_id
 * @property EventStatusEnum $status
 * @property int $created_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'event_code',
    'title',
    'description',
    'event_date',
    'start_time',
    'end_time',
    'location',
    'unit_id',
    'status',
    'created_by',
])]
class Event extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<EventFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'event_date' => 'date',
            'status' => EventStatusEnum::class,
        ];
    }

    /**
     * @return BelongsTo<Unit, $this>
     */
    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return HasMany<Invitation, $this>
     */
    public function invitations(): HasMany
    {
        return $this->hasMany(Invitation::class);
    }

    /**
     * @return HasMany<EventRequirement, $this>
     */
    public function requirements(): HasMany
    {
        return $this->hasMany(EventRequirement::class)
            ->orderBy('sort_order')
            ->orderBy('id');
    }
}
