<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Services\WorkingDayService;
use Database\Factories\ServiceRequestFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property string $ticket_number
 * @property string $tracking_pin
 * @property int $visitor_id
 * @property RequestChannelEnum $channel
 * @property int $service_type_id
 * @property string $subject
 * @property string $description
 * @property string|null $attachment_url
 * @property int|null $assigned_unit_id
 * @property int|null $assigned_to
 * @property RequestStatusEnum $current_status
 * @property Carbon|null $due_date
 * @property string|null $result_file_url
 * @property Carbon|null $completed_at
 * @property Carbon|null $feedback_reminded_at
 * @property bool $is_skd_respondent
 * @property Carbon|null $skd_sent_at
 * @property int $skd_sent_count
 * @property int|null $skd_flagged_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'ticket_number',
    'tracking_pin',
    'visitor_id',
    'channel',
    'service_type_id',
    'subject',
    'description',
    'attachment_url',
    'assigned_unit_id',
    'assigned_to',
    'current_status',
    'due_date',
    'result_file_url',
    'completed_at',
    'feedback_reminded_at',
    'is_skd_respondent',
    'skd_sent_at',
    'skd_sent_count',
    'skd_flagged_by',
])]
class ServiceRequest extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<ServiceRequestFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'channel' => RequestChannelEnum::class,
            'current_status' => RequestStatusEnum::class,
            'due_date' => 'date',
            'completed_at' => 'datetime',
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
     * @return BelongsTo<Unit, $this>
     */
    public function assignedUnit(): BelongsTo
    {
        return $this->belongsTo(Unit::class, 'assigned_unit_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function skdFlagger(): BelongsTo
    {
        return $this->belongsTo(User::class, 'skd_flagged_by');
    }

    /**
     * @return HasMany<RequestTrackingLog, $this>
     */
    public function trackingLogs(): HasMany
    {
        return $this->hasMany(RequestTrackingLog::class, 'request_id');
    }

    /**
     * @return HasMany<Visit, $this>
     */
    public function linkedVisits(): HasMany
    {
        return $this->hasMany(Visit::class, 'linked_request_id');
    }

    /**
     * Compute SLA indicator badge for this service request.
     *
     * @return array{level: 'GREEN'|'YELLOW'|'RED'|'DONE', label: string, days_remaining: int|null}
     */
    public function slaIndicator(): array
    {
        if ($this->current_status->isTerminal()) {
            return [
                'level' => 'DONE',
                'label' => $this->current_status->label(),
                'days_remaining' => null,
            ];
        }

        if ($this->due_date === null) {
            return [
                'level' => 'GREEN',
                'label' => 'Tanpa Batas SLA',
                'days_remaining' => null,
            ];
        }

        /** @var WorkingDayService $workingDayService */
        $workingDayService = app(WorkingDayService::class);
        $today = now()->startOfDay();
        $dueDate = $this->due_date->copy()->startOfDay();

        if ($today->greaterThan($dueDate)) {
            $overdueWorkingDays = $workingDayService->countWorkingDaysBetween($this->satker_id, $dueDate, $today);

            return [
                'level' => 'RED',
                'label' => $overdueWorkingDays > 0
                    ? "Terlambat {$overdueWorkingDays} hari kerja"
                    : 'Melewati Jatuh Tempo',
                'days_remaining' => $overdueWorkingDays > 0 ? -$overdueWorkingDays : -1,
            ];
        }

        if ($today->equalTo($dueDate)) {
            return [
                'level' => 'YELLOW',
                'label' => 'Jatuh Tempo Hari Ini',
                'days_remaining' => 0,
            ];
        }

        $daysRemaining = $workingDayService->countWorkingDaysBetween($this->satker_id, $today, $dueDate);

        if ($daysRemaining <= 1) {
            return [
                'level' => 'YELLOW',
                'label' => $daysRemaining === 0 ? 'Jatuh Tempo Hari Ini' : 'H-1 Hari Kerja',
                'days_remaining' => $daysRemaining,
            ];
        }

        return [
            'level' => 'GREEN',
            'label' => "Aman ({$daysRemaining} hari kerja lagi)",
            'days_remaining' => $daysRemaining,
        ];
    }

    /**
     * @return HasMany<Feedback, $this>
     */
    public function feedbacks(): HasMany
    {
        return $this->hasMany(Feedback::class, 'request_id');
    }
}
