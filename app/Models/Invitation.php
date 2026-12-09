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
 * @property int|null $visitor_id
 * @property string $invitee_name
 * @property string|null $invitee_institution
 * @property string $invitee_phone_wa
 * @property string $invite_code
 * @property string $qr_token
 * @property WaSentStatusEnum $wa_sent_status
 * @property Carbon|null $wa_sent_at
 * @property CheckinStatusEnum $checkin_status
 * @property Carbon|null $checkin_at
 * @property int|null $verified_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'event_id',
    'visitor_id',
    'invitee_name',
    'invitee_institution',
    'invitee_phone_wa',
    'invite_code',
    'qr_token',
    'wa_sent_status',
    'wa_sent_at',
    'checkin_status',
    'checkin_at',
    'verified_by',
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
            'checkin_status' => CheckinStatusEnum::class,
            'checkin_at' => 'datetime',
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
}
