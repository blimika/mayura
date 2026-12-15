<?php

namespace App\Models;

use Database\Factories\SatkerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $code
 * @property string $slug
 * @property string $name
 * @property string|null $app_name
 * @property string $address
 * @property string $phone
 * @property string|null $email
 * @property string|null $logo_url
 * @property bool $is_active
 * @property bool $guestbook_photo_enabled
 * @property list<string>|null $occupation_options
 * @property list<string>|null $education_options
 * @property string|null $wa_gateway_url
 * @property string|null $wa_gateway_api_key
 * @property string|null $skd_survey_url
 * @property string|null $bps_website_url
 * @property string $service_start_time
 * @property string $service_end_time
 * @property string $duty_reminder_time
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'code',
    'slug',
    'name',
    'app_name',
    'address',
    'phone',
    'email',
    'logo_url',
    'is_active',
    'guestbook_photo_enabled',
    'occupation_options',
    'education_options',
    'wa_gateway_url',
    'wa_gateway_api_key',
    'skd_survey_url',
    'bps_website_url',
    'service_start_time',
    'service_end_time',
    'duty_reminder_time',
])]
class Satker extends Model
{
    /** @use HasFactory<SatkerFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $hidden = [
        'wa_gateway_api_key',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'guestbook_photo_enabled' => 'boolean',
            'occupation_options' => 'array',
            'education_options' => 'array',
            'wa_gateway_api_key' => 'encrypted',
        ];
    }

    /**
     * @return HasMany<Unit, $this>
     */
    public function units(): HasMany
    {
        return $this->hasMany(Unit::class);
    }

    /**
     * @return HasMany<User, $this>
     */
    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    /**
     * @return HasMany<ServiceType, $this>
     */
    public function serviceTypes(): HasMany
    {
        return $this->hasMany(ServiceType::class);
    }

    /**
     * @return HasMany<Visitor, $this>
     */
    public function visitors(): HasMany
    {
        return $this->hasMany(Visitor::class);
    }

    /**
     * @return HasMany<Event, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }

    /**
     * @return HasMany<Invitation, $this>
     */
    public function invitations(): HasMany
    {
        return $this->hasMany(Invitation::class);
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

    /**
     * @return HasMany<Feedback, $this>
     */
    public function feedbacks(): HasMany
    {
        return $this->hasMany(Feedback::class);
    }

    /**
     * @return HasMany<WaNotificationLog, $this>
     */
    public function waNotificationLogs(): HasMany
    {
        return $this->hasMany(WaNotificationLog::class);
    }

    /**
     * @return HasMany<AuditLog, $this>
     */
    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class);
    }

    /**
     * @return HasMany<DutySchedule, $this>
     */
    public function dutySchedules(): HasMany
    {
        return $this->hasMany(DutySchedule::class);
    }

    /**
     * @return HasMany<MessageTemplate, $this>
     */
    public function messageTemplates(): HasMany
    {
        return $this->hasMany(MessageTemplate::class);
    }

    /**
     * @return HasMany<Holiday, $this>
     */
    public function holidays(): HasMany
    {
        return $this->hasMany(Holiday::class);
    }
}
