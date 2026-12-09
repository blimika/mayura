<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\DutyRoleEnum;
use Database\Factories\DutyScheduleFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property Carbon $duty_date
 * @property DutyRoleEnum $duty_role
 * @property int $slot_number
 * @property int $user_id
 * @property string|null $notes
 * @property Carbon|null $notified_at
 * @property int|null $created_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'duty_date',
    'duty_role',
    'slot_number',
    'user_id',
    'notes',
    'notified_at',
    'created_by',
])]
class DutySchedule extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<DutyScheduleFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'duty_date' => 'date',
            'duty_role' => DutyRoleEnum::class,
            'slot_number' => 'integer',
            'notified_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
