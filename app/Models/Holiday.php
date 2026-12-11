<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Services\WorkingDayService;
use Database\Factories\HolidayFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property Carbon $holiday_date
 * @property string $name
 * @property bool $is_national
 * @property string|null $description
 * @property int|null $created_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'holiday_date',
    'name',
    'is_national',
    'description',
    'created_by',
])]
class Holiday extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<HolidayFactory> */
    use HasFactory;

    protected static function booted(): void
    {
        static::saved(function (self $holiday): void {
            WorkingDayService::clearCache($holiday->satker_id);
        });

        static::deleted(function (self $holiday): void {
            WorkingDayService::clearCache($holiday->satker_id);
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'holiday_date' => 'date',
            'is_national' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
