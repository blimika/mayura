<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Spatie\Permission\Traits\HasRoles;

/**
 * @property int $id
 * @property int|null $satker_id
 * @property string|null $nip
 * @property string $username
 * @property string $full_name
 * @property-read string $name
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string $phone_wa
 * @property string $password
 * @property int|null $unit_id
 * @property bool $is_active
 * @property bool $must_change_password
 * @property Carbon|null $last_login_at
 * @property string|null $last_login_ip
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'nip',
    'username',
    'full_name',
    'email',
    'email_verified_at',
    'phone_wa',
    'password',
    'unit_id',
    'is_active',
    'must_change_password',
])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasRoles, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    /**
     * @var list<string>
     */
    protected $appends = ['name'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'is_active' => 'boolean',
            'must_change_password' => 'boolean',
            'last_login_at' => 'datetime',
        ];
    }

    /**
     * Compatibility accessor so Fortify / UI helpers referencing `name` resolve to `full_name`.
     *
     * @return Attribute<string, never>
     */
    protected function name(): Attribute
    {
        return Attribute::get(fn (): string => $this->full_name);
    }

    public function getPasskeyDisplayName(): string
    {
        return $this->full_name !== '' ? $this->full_name : $this->username;
    }

    /**
     * @return BelongsTo<Satker, $this>
     */
    public function satker(): BelongsTo
    {
        return $this->belongsTo(Satker::class);
    }

    /**
     * @return BelongsTo<Unit, $this>
     */
    public function unit(): BelongsTo
    {
        return $this->belongsTo(Unit::class);
    }

    /**
     * @return HasMany<Event, $this>
     */
    public function createdEvents(): HasMany
    {
        return $this->hasMany(Event::class, 'created_by');
    }

    /**
     * @return HasMany<Invitation, $this>
     */
    public function verifiedInvitations(): HasMany
    {
        return $this->hasMany(Invitation::class, 'verified_by');
    }

    /**
     * @return HasMany<ServiceRequest, $this>
     */
    public function assignedRequests(): HasMany
    {
        return $this->hasMany(ServiceRequest::class, 'assigned_to');
    }

    /**
     * @return HasMany<RequestTrackingLog, $this>
     */
    public function trackingUpdates(): HasMany
    {
        return $this->hasMany(RequestTrackingLog::class, 'updated_by');
    }

    /**
     * @return HasMany<Visit, $this>
     */
    public function targetVisits(): HasMany
    {
        return $this->hasMany(Visit::class, 'target_employee_id');
    }

    /**
     * @return HasMany<Visit, $this>
     */
    public function handledVisits(): HasMany
    {
        return $this->hasMany(Visit::class, 'handled_by');
    }

    /**
     * @return HasMany<AuditLog, $this>
     */
    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class);
    }

    /**
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeForSatker(Builder $query, ?int $satkerId): Builder
    {
        if ($satkerId === null) {
            return $query;
        }

        return $query->where('satker_id', $satkerId);
    }
}
