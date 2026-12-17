<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\EventInvitationModeEnum;
use App\Enums\EventStatusEnum;
use Carbon\CarbonInterface;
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
 * @property int|null $max_participants
 * @property EventInvitationModeEnum $invitation_mode
 * @property bool $lock_institutions
 * @property bool $requires_signature
 * @property list<string>|null $attendance_pdf_columns
 * @property EventStatusEnum $status
 * @property int $created_by
 * @property int|null $list_maker_id
 * @property string|null $list_maker_signature_path
 * @property string|null $attendance_pdf_place
 * @property Carbon|null $attendance_pdf_date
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
    'max_participants',
    'invitation_mode',
    'lock_institutions',
    'requires_signature',
    'attendance_pdf_columns',
    'status',
    'created_by',
    'list_maker_id',
    'list_maker_signature_path',
    'attendance_pdf_place',
    'attendance_pdf_date',
])]
class Event extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<EventFactory> */
    use HasFactory;

    /**
     * Optional columns selectable per event for the attendance PDF.
     * Note: "No" and "Nama Lengkap" are always locked on the far left.
     *
     * @var array<string, string>
     */
    public const array ATTENDANCE_PDF_COLUMN_LABELS = [
        'gender' => 'Jenis Kelamin',
        'institution' => 'Instansi',
        'position' => 'Jabatan',
        'phone_wa' => 'No. WhatsApp',
        'email' => 'Email',
        'invite_code' => 'Kode Undangan',
        'checkin_at' => 'Waktu Check-In',
        'verifier' => 'Verifikator',
        'signature' => 'Tanda Tangan',
    ];

    /**
     * @var list<string>
     */
    public const array DEFAULT_ATTENDANCE_PDF_COLUMNS = [
        'gender',
        'institution',
        'position',
        'phone_wa',
        'checkin_at',
        'signature',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'event_date' => 'date',
            'attendance_pdf_date' => 'date',
            'max_participants' => 'integer',
            'invitation_mode' => EventInvitationModeEnum::class,
            'lock_institutions' => 'boolean',
            'requires_signature' => 'boolean',
            'attendance_pdf_columns' => 'array',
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
     * @return BelongsTo<User, $this>
     */
    public function listMaker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'list_maker_id');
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

    /**
     * @return HasMany<EventInstitutionQuota, $this>
     */
    public function institutionQuotas(): HasMany
    {
        return $this->hasMany(EventInstitutionQuota::class)
            ->orderBy('institution_name');
    }

    public function hasListMakerSignature(): bool
    {
        return is_string($this->list_maker_signature_path)
            && trim($this->list_maker_signature_path) !== '';
    }

    /**
     * Resolve validated optional columns for attendance PDF rendering.
     *
     * @return list<string>
     */
    public function resolvedAttendancePdfColumns(): array
    {
        $configured = $this->attendance_pdf_columns;
        if (! is_array($configured)) {
            if (! $this->requires_signature) {
                return array_values(array_filter(
                    self::DEFAULT_ATTENDANCE_PDF_COLUMNS,
                    fn (string $col): bool => $col !== 'signature',
                ));
            }

            return self::DEFAULT_ATTENDANCE_PDF_COLUMNS;
        }

        $allowed = array_keys(self::ATTENDANCE_PDF_COLUMN_LABELS);

        return array_values(array_unique(array_filter(
            $configured,
            fn (mixed $key): bool => is_string($key) && in_array($key, $allowed, true),
        )));
    }

    /**
     * Format the place and date line shown above "Pembuat Daftar," on the attendance PDF
     * (e.g. "Mataram, 16 Desember 2026").
     */
    public function resolvedAttendancePdfDateLine(?CarbonInterface $fallbackDate = null): string
    {
        $date = $this->attendance_pdf_date ?? $this->event_date ?? $fallbackDate ?? now();
        $dateLabel = $date->toImmutable()->locale('id')->translatedFormat('j F Y');
        $place = is_string($this->attendance_pdf_place) ? trim($this->attendance_pdf_place) : '';

        return $place !== '' ? "{$place}, {$dateLabel}" : $dateLabel;
    }
}
