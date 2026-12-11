<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Enums\VisitStatusEnum;
use Database\Factories\VisitFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property string $visit_code
 * @property string|null $queue_number
 * @property int $visitor_id
 * @property VisitCategoryEnum $visit_category
 * @property VisitPartyTypeEnum $visit_party_type
 * @property int|null $male_count
 * @property int|null $female_count
 * @property int|null $service_type_id
 * @property int|null $invitation_id
 * @property int|null $target_unit_id
 * @property int|null $target_employee_id
 * @property string|null $purpose_detail
 * @property string|null $follow_up_note
 * @property array<string, mixed>|null $custom_answers
 * @property string|null $attachment_url
 * @property string|null $photo_url
 * @property VisitStatusEnum $status
 * @property int|null $linked_request_id
 * @property Carbon $checkin_at
 * @property Carbon|null $called_at
 * @property Carbon|null $served_at
 * @property int $call_count
 * @property Carbon|null $checkout_at
 * @property Carbon|null $feedback_reminded_at
 * @property bool $is_skd_respondent
 * @property Carbon|null $skd_sent_at
 * @property int $skd_sent_count
 * @property int|null $skd_flagged_by
 * @property int|null $handled_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'visit_code',
    'queue_number',
    'visitor_id',
    'visit_category',
    'visit_party_type',
    'male_count',
    'female_count',
    'service_type_id',
    'invitation_id',
    'target_unit_id',
    'target_employee_id',
    'purpose_detail',
    'follow_up_note',
    'custom_answers',
    'attachment_url',
    'photo_url',
    'status',
    'linked_request_id',
    'checkin_at',
    'called_at',
    'served_at',
    'call_count',
    'checkout_at',
    'feedback_reminded_at',
    'is_skd_respondent',
    'skd_sent_at',
    'skd_sent_count',
    'skd_flagged_by',
    'handled_by',
])]
class Visit extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<VisitFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'visit_category' => VisitCategoryEnum::class,
            'visit_party_type' => VisitPartyTypeEnum::class,
            'male_count' => 'integer',
            'female_count' => 'integer',
            'custom_answers' => 'array',
            'status' => VisitStatusEnum::class,
            'checkin_at' => 'datetime',
            'called_at' => 'datetime',
            'served_at' => 'datetime',
            'call_count' => 'integer',
            'checkout_at' => 'datetime',
            'feedback_reminded_at' => 'datetime',
            'is_skd_respondent' => 'boolean',
            'skd_sent_at' => 'datetime',
            'skd_sent_count' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Visitor, $this>
     */
    public function visitor(): BelongsTo
    {
        return $this->belongsTo(Visitor::class);
    }

    /**
     * @return BelongsTo<ServiceType, $this>
     */
    public function serviceType(): BelongsTo
    {
        return $this->belongsTo(ServiceType::class);
    }

    /**
     * @return BelongsTo<Invitation, $this>
     */
    public function invitation(): BelongsTo
    {
        return $this->belongsTo(Invitation::class);
    }

    /**
     * @return BelongsTo<Unit, $this>
     */
    public function targetUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'target_unit_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function targetEmployee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_employee_id');
    }

    /**
     * @return BelongsTo<ServiceRequest, $this>
     */
    public function linkedRequest(): BelongsTo
    {
        return $this->belongsTo(ServiceRequest::class, 'linked_request_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function handler(): BelongsTo
    {
        return $this->belongsTo(User::class, 'handled_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function skdFlagger(): BelongsTo
    {
        return $this->belongsTo(User::class, 'skd_flagged_by');
    }

    /**
     * @return HasMany<Feedback, $this>
     */
    public function feedbacks(): HasMany
    {
        return $this->hasMany(Feedback::class);
    }
}
