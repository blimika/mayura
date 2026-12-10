<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\CheckinStatusEnum;
use App\Enums\WaSentStatusEnum;
use Database\Factories\InvitationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property int $event_id
 * @property int|null $event_institution_quota_id
 * @property int|null $visitor_id
 * @property string $invitee_name
 * @property string|null $invitee_gender
 * @property string|null $invitee_institution
 * @property string|null $invitee_position
 * @property string $invitee_phone_wa
 * @property string|null $invitee_email
 * @property string $invite_code
 * @property string $qr_token
 * @property WaSentStatusEnum $wa_sent_status
 * @property Carbon|null $wa_sent_at
 * @property Carbon|null $email_sent_at
 * @property Carbon|null $confirmed_at
 * @property CheckinStatusEnum $checkin_status
 * @property Carbon|null $checkin_at
 * @property int|null $verified_by
 * @property string|null $signature_path
 * @property Carbon|null $signed_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'event_id',
    'event_institution_quota_id',
    'visitor_id',
    'invitee_name',
    'invitee_gender',
    'invitee_institution',
    'invitee_position',
    'invitee_phone_wa',
    'invitee_email',
    'invite_code',
    'qr_token',
    'wa_sent_status',
    'wa_sent_at',
    'email_sent_at',
    'confirmed_at',
    'checkin_status',
    'checkin_at',
    'verified_by',
    'signature_path',
    'signed_at',
])]
class Invitation extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<InvitationFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'wa_sent_status' => WaSentStatusEnum::class,
            'wa_sent_at' => 'datetime',
            'email_sent_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'checkin_status' => CheckinStatusEnum::class,
            'checkin_at' => 'datetime',
            'signed_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return BelongsTo<EventInstitutionQuota, $this>
     */
    public function institutionQuota(): BelongsTo
    {
        return $this->belongsTo(EventInstitutionQuota::class, 'event_institution_quota_id');
    }

    /**
     * @return BelongsTo<Visitor, $this>
     */
    public function visitor(): BelongsTo
    {
        return $this->belongsTo(Visitor::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    /**
     * @return HasMany<Visit, $this>
     */
    public function visits(): HasMany
    {
        return $this->hasMany(Visit::class);
    }

    public function hasSignature(): bool
    {
        return $this->signature_path !== null && trim($this->signature_path) !== '';
    }
}
