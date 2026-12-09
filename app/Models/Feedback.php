<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use Database\Factories\FeedbackFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property int|null $visit_id
 * @property int|null $request_id
 * @property float $rating
 * @property int|null $staff_rating
 * @property int|null $facility_rating
 * @property string|null $comment
 * @property Carbon|null $created_at
 */
#[Fillable([
    'satker_id',
    'visit_id',
    'request_id',
    'rating',
    'staff_rating',
    'facility_rating',
    'comment',
    'created_at',
])]
class Feedback extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<FeedbackFactory> */
    use HasFactory;

    protected $table = 'feedbacks';

    public const null UPDATED_AT = null;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'rating' => 'float',
            'staff_rating' => 'integer',
            'facility_rating' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Visit, $this>
     */
    public function visit(): BelongsTo
    {
        return $this->belongsTo(Visit::class);
    }

    /**
     * @return BelongsTo<ServiceRequest, $this>
     */
    public function serviceRequest(): BelongsTo
    {
        return $this->belongsTo(ServiceRequest::class, 'request_id');
    }
}
