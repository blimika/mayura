<?php

namespace App\Services;

use App\Enums\DutyRoleEnum;
use App\Enums\RoleEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\DutySchedule;
use App\Models\Holiday;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DutyScheduleService
{
    public const string DEFAULT_TIMEZONE = 'Asia/Makassar';

    public const string DEFAULT_REMINDER_TIME = '07:45';

    public const string SCHEDULER_HEARTBEAT_CACHE_KEY = 'mayura:duty_roster_scheduler_last_run_at';

    public function __construct(
        private readonly WhatsAppService $whatsAppService,
        private readonly MessageTemplateService $messageTemplateService,
        private readonly WorkingDayService $workingDayService,
    ) {}

    public function resolveReminderTime(?Satker $satker): string
    {
        $raw = is_string($satker?->duty_reminder_time) ? trim($satker->duty_reminder_time) : '';

        return preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $raw) === 1
            ? $raw
            : self::DEFAULT_REMINDER_TIME;
    }

    /**
     * Save (upsert) the 3-officer daily roster for a satker: 1 Resepsionis + 2 Petugas PST.
     *
     * @return Collection<int, DutySchedule>
     */
    public function saveDayRoster(
        Satker $satker,
        string $dutyDate,
        int $receptionistUserId,
        int $pstOfficer1UserId,
        int $pstOfficer2UserId,
        ?string $notes,
        User $actor,
        ?Request $request = null,
        bool $recordAudit = true,
    ): Collection {
        $normalizedNotes = $notes !== null && trim($notes) !== '' ? trim($notes) : null;

        $slots = [
            ['duty_role' => DutyRoleEnum::RESEPSIONIS, 'slot_number' => 1, 'user_id' => $receptionistUserId],
            ['duty_role' => DutyRoleEnum::PST, 'slot_number' => 1, 'user_id' => $pstOfficer1UserId],
            ['duty_role' => DutyRoleEnum::PST, 'slot_number' => 2, 'user_id' => $pstOfficer2UserId],
        ];

        return SatkerContext::forSatker($satker->id, function () use ($satker, $dutyDate, $slots, $normalizedNotes, $actor, $request, $recordAudit): Collection {
            return DB::transaction(function () use ($satker, $dutyDate, $slots, $normalizedNotes, $actor, $request, $recordAudit): Collection {
                $existing = DutySchedule::withoutGlobalScope(SatkerScope::class)
                    ->where('satker_id', $satker->id)
                    ->whereDate('duty_date', $dutyDate)
                    ->get();

                $existingNotifiedByUser = $existing
                    ->filter(fn (DutySchedule $row): bool => $row->notified_at !== null)
                    ->mapWithKeys(fn (DutySchedule $row): array => [$row->user_id => $row->notified_at]);

                // Delete existing slots for that date first to avoid unique-user swap collisions
                DutySchedule::withoutGlobalScope(SatkerScope::class)
                    ->where('satker_id', $satker->id)
                    ->whereDate('duty_date', $dutyDate)
                    ->delete();

                $saved = collect();

                foreach ($slots as $slot) {
                    $record = DutySchedule::query()->create([
                        'satker_id' => $satker->id,
                        'duty_date' => $dutyDate,
                        'duty_role' => $slot['duty_role'],
                        'slot_number' => $slot['slot_number'],
                        'user_id' => $slot['user_id'],
                        'notes' => $normalizedNotes,
                        'notified_at' => $existingNotifiedByUser->get($slot['user_id']),
                        'created_by' => $actor->id,
                    ]);
                    $saved->push($record);
                }

                if ($recordAudit) {
                    AuditLogger::record(
                        $request,
                        $actor,
                        'SAVE_DUTY_SCHEDULE',
                        'duty_schedules',
                        null,
                        $satker->id,
                        [
                            'duty_date' => $dutyDate,
                            'receptionist_user_id' => $slots[0]['user_id'],
                            'pst_officer_1_user_id' => $slots[1]['user_id'],
                            'pst_officer_2_user_id' => $slots[2]['user_id'],
                            'notes' => $normalizedNotes,
                        ],
                    );
                }

                return $saved;
            });
        });
    }

    /**
     * Bulk import daily 3-officer rosters from parsed Excel/CSV rows.
     *
     * @param  list<array{
     *     row_number: int,
     *     duty_date: string|null,
     *     raw_date: string,
     *     receptionist: string,
     *     pst_officer_1: string,
     *     pst_officer_2: string,
     *     notes: string|null
     * }>  $rows
     * @return array{imported: int, skipped: int, errors: list<string>}
     */
    public function importDayRosters(
        Satker $satker,
        array $rows,
        User $actor,
        ?Request $request = null,
    ): array {
        $officers = User::query()
            ->where('is_active', true)
            ->where(function ($query) use ($satker): void {
                $query->where('satker_id', $satker->id)
                    ->orWhereHas('roles', fn ($roleQ) => $roleQ->where('name', RoleEnum::SUPER_ADMIN->value));
            })
            ->get(['id', 'username', 'full_name', 'email', 'nip']);

        /** @var array<string, User> $byUsername */
        $byUsername = [];
        /** @var array<string, User> $byNip */
        $byNip = [];
        /** @var array<string, User> $byEmail */
        $byEmail = [];
        /** @var array<string, User> $byFullName */
        $byFullName = [];

        foreach ($officers as $officer) {
            $byUsername[Str::lower(trim($officer->username))] = $officer;
            $byEmail[Str::lower(trim($officer->email))] = $officer;
            $byFullName[Str::lower(trim($officer->full_name))] = $officer;

            if ($officer->nip !== null && trim($officer->nip) !== '') {
                $byNip[Str::lower(trim($officer->nip))] = $officer;
            }
        }

        $resolveOfficer = static function (string $identifier) use ($byUsername, $byNip, $byEmail, $byFullName): ?User {
            $key = Str::lower(trim($identifier));
            if ($key === '') {
                return null;
            }

            return $byUsername[$key]
                ?? $byNip[$key]
                ?? $byEmail[$key]
                ?? $byFullName[$key]
                ?? null;
        };

        $imported = 0;
        $skipped = 0;
        $errors = [];
        $importedDates = [];

        foreach ($rows as $row) {
            $rowNum = $row['row_number'];
            $dutyDate = $row['duty_date'];

            if ($dutyDate === null) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Format tanggal '{$row['raw_date']}' tidak valid (gunakan YYYY-MM-DD atau DD/MM/YYYY).";

                continue;
            }

            $nonWorkingReason = $this->nonWorkingDayReason($satker, $dutyDate);
            if ($nonWorkingReason !== null) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Tanggal {$dutyDate} adalah {$nonWorkingReason}, tidak ada jadwal jaga.";

                continue;
            }

            if ($row['receptionist'] === '' || $row['pst_officer_1'] === '' || $row['pst_officer_2'] === '') {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Kolom Resepsionis, Petugas PST 1, dan Petugas PST 2 wajib diisi semua.";

                continue;
            }

            $receptionist = $resolveOfficer($row['receptionist']);
            $pst1 = $resolveOfficer($row['pst_officer_1']);
            $pst2 = $resolveOfficer($row['pst_officer_2']);

            $missingLabels = [];
            if (! $receptionist instanceof User) {
                $missingLabels[] = "Resepsionis '{$row['receptionist']}'";
            }
            if (! $pst1 instanceof User) {
                $missingLabels[] = "Petugas PST 1 '{$row['pst_officer_1']}'";
            }
            if (! $pst2 instanceof User) {
                $missingLabels[] = "Petugas PST 2 '{$row['pst_officer_2']}'";
            }

            if ($missingLabels !== []) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Pegawai aktif tidak ditemukan untuk ".implode(', ', $missingLabels).'.';

                continue;
            }

            if (count(array_unique([$receptionist->id, $pst1->id, $pst2->id])) < 3) {
                $skipped++;
                $errors[] = "Baris {$rowNum}: Ketiga petugas jaga tanggal {$dutyDate} harus orang yang berbeda.";

                continue;
            }

            $this->saveDayRoster(
                $satker,
                $dutyDate,
                $receptionist->id,
                $pst1->id,
                $pst2->id,
                $row['notes'],
                $actor,
                $request,
                false,
            );

            $imported++;
            $importedDates[] = $dutyDate;
        }

        if ($imported > 0) {
            AuditLogger::record(
                $request,
                $actor,
                'IMPORT_DUTY_SCHEDULES',
                'duty_schedules',
                null,
                $satker->id,
                [
                    'imported' => $imported,
                    'skipped' => $skipped,
                    'dates' => array_values(array_unique($importedDates)),
                ],
            );
        }

        return [
            'imported' => $imported,
            'skipped' => $skipped,
            'errors' => array_slice($errors, 0, 20),
        ];
    }

    /**
     * Explain why a date is NOT a duty day (weekend / registered holiday), or null when it is a working day.
     */
    public function nonWorkingDayReason(Satker $satker, CarbonInterface|string $date): ?string
    {
        $carbon = $date instanceof CarbonInterface
            ? Carbon::instance($date)
            : Carbon::parse($date, self::DEFAULT_TIMEZONE);

        if ($this->workingDayService->isWeekend($carbon)) {
            return $carbon->isSaturday() ? 'hari Sabtu' : 'hari Minggu';
        }

        $holidayName = $this->workingDayService->holidayName($satker, $carbon);
        if ($holidayName !== null) {
            return "hari libur ({$holidayName})";
        }

        return null;
    }

    /**
     * List registered holidays of a satker within a YYYY-MM month.
     *
     * @return list<array{id: int, date: string, name: string, is_national: bool, description: string|null}>
     */
    public function getMonthlyHolidays(Satker $satker, string $yearMonth): array
    {
        $monthStart = Carbon::createFromFormat('Y-m', $yearMonth, self::DEFAULT_TIMEZONE)?->startOfMonth()
            ?? now(self::DEFAULT_TIMEZONE)->startOfMonth();
        $monthEnd = $monthStart->copy()->endOfMonth();

        return Holiday::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->whereBetween('holiday_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
            ->orderBy('holiday_date')
            ->get()
            ->map(fn (Holiday $holiday): array => [
                'id' => $holiday->id,
                'date' => $holiday->holiday_date->toDateString(),
                'name' => $holiday->name,
                'is_national' => $holiday->is_national,
                'description' => $holiday->description,
            ])
            ->values()
            ->all();
    }

    /**
     * Flag a weekday (Mon–Fri) as a holiday for the satker. Any duty roster on that date is removed.
     *
     * @return array{holiday: Holiday, removed_slots: int}
     */
    public function markDateAsHoliday(
        Satker $satker,
        string $date,
        ?string $name,
        User $actor,
        ?Request $request = null,
    ): array {
        $holidayName = $name !== null && trim($name) !== '' ? trim($name) : 'Libur Kantor';

        return SatkerContext::forSatker($satker->id, function () use ($satker, $date, $holidayName, $actor, $request): array {
            return DB::transaction(function () use ($satker, $date, $holidayName, $actor, $request): array {
                $removedSlots = DutySchedule::withoutGlobalScope(SatkerScope::class)
                    ->where('satker_id', $satker->id)
                    ->whereDate('duty_date', $date)
                    ->delete();

                $holiday = Holiday::query()->create([
                    'satker_id' => $satker->id,
                    'holiday_date' => $date,
                    'name' => $holidayName,
                    'is_national' => false,
                    'description' => 'Ditandai libur dari halaman Jadwal Petugas Jaga.',
                    'created_by' => $actor->id,
                ]);

                WorkingDayService::clearCache($satker->id);

                AuditLogger::record(
                    $request,
                    $actor,
                    'MARK_DUTY_DATE_HOLIDAY',
                    'holidays',
                    $holiday->id,
                    $satker->id,
                    [
                        'holiday_date' => $date,
                        'name' => $holidayName,
                        'removed_duty_slots' => $removedSlots,
                    ],
                );

                return ['holiday' => $holiday, 'removed_slots' => $removedSlots];
            });
        });
    }

    /**
     * Cancel the holiday flag on a weekday so it becomes a regular working (duty) day again.
     *
     * @return list<string> Names of the removed holiday entries.
     */
    public function cancelHolidayOnDate(
        Satker $satker,
        string $date,
        User $actor,
        ?Request $request = null,
    ): array {
        $holidays = Holiday::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->whereDate('holiday_date', $date)
            ->get();

        $names = [];
        foreach ($holidays as $holiday) {
            $names[] = $holiday->name;
            $holiday->delete();
        }

        WorkingDayService::clearCache($satker->id);

        if ($names !== []) {
            AuditLogger::record(
                $request,
                $actor,
                'CANCEL_DUTY_DATE_HOLIDAY',
                'holidays',
                null,
                $satker->id,
                ['holiday_date' => $date, 'names' => $names],
            );
        }

        return $names;
    }

    /**
     * Delete all scheduled slots for a satker on a given date.
     */
    public function deleteDayRoster(
        Satker $satker,
        string $dutyDate,
        User $actor,
        ?Request $request = null,
    ): int {
        $deleted = DutySchedule::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->whereDate('duty_date', $dutyDate)
            ->delete();

        if ($deleted > 0) {
            AuditLogger::record(
                $request,
                $actor,
                'DELETE_DUTY_SCHEDULE',
                'duty_schedules',
                null,
                $satker->id,
                ['duty_date' => $dutyDate, 'deleted_slots' => $deleted],
            );
        }

        return $deleted;
    }

    /**
     * Build public-safe (non-PII) roster for queue display or dashboard card.
     *
     * @return array{
     *     date: string,
     *     date_label: string,
     *     receptionist: array{id: int, user_id: int, full_name: string, unit_name: string|null, notified_at: string|null}|null,
     *     pst_officers: list<array{id: int, slot_number: int, user_id: int, full_name: string, unit_name: string|null, notified_at: string|null}>,
     *     notes: string|null,
     *     total_assigned: int,
     *     is_complete: bool,
     *     all_notified: bool
     * }
     */
    public function getDailyRoster(Satker $satker, CarbonInterface|string|null $date = null): array
    {
        $targetDate = $date instanceof CarbonInterface
            ? Carbon::instance($date)->setTimezone(self::DEFAULT_TIMEZONE)
            : ($date !== null
                ? Carbon::parse($date, self::DEFAULT_TIMEZONE)
                : Carbon::now(self::DEFAULT_TIMEZONE));

        $dateStr = $targetDate->toDateString();

        $entries = DutySchedule::withoutGlobalScope(SatkerScope::class)
            ->with(['user:id,full_name,unit_id', 'user.unit:id,code,name'])
            ->where('satker_id', $satker->id)
            ->whereDate('duty_date', $dateStr)
            ->orderBy('duty_role')
            ->orderBy('slot_number')
            ->get();

        return $this->formatDayRoster($targetDate, $entries);
    }

    /**
     * Build public-safe roster for TV queue display (no phone/email/notified metadata).
     *
     * @return array{
     *     date: string,
     *     receptionist: array{full_name: string, unit_name: string|null}|null,
     *     pst_officers: list<array{slot_number: int, full_name: string, unit_name: string|null}>
     * }
     */
    public function getPublicDailyRoster(Satker $satker, CarbonInterface|string|null $date = null): array
    {
        $roster = $this->getDailyRoster($satker, $date);

        return [
            'date' => $roster['date'],
            'receptionist' => $roster['receptionist'] !== null ? [
                'full_name' => $roster['receptionist']['full_name'],
                'unit_name' => $roster['receptionist']['unit_name'],
            ] : null,
            'pst_officers' => array_map(
                fn (array $item): array => [
                    'slot_number' => $item['slot_number'],
                    'full_name' => $item['full_name'],
                    'unit_name' => $item['unit_name'],
                ],
                $roster['pst_officers'],
            ),
        ];
    }

    /**
     * List all grouped daily rosters for a satker within a given YYYY-MM month.
     *
     * @return list<array{
     *     date: string,
     *     date_label: string,
     *     receptionist: array{id: int, user_id: int, full_name: string, unit_name: string|null, notified_at: string|null}|null,
     *     pst_officers: list<array{id: int, slot_number: int, user_id: int, full_name: string, unit_name: string|null, notified_at: string|null}>,
     *     notes: string|null,
     *     total_assigned: int,
     *     is_complete: bool,
     *     all_notified: bool
     * }>
     */
    public function getMonthlyRosters(Satker $satker, string $yearMonth): array
    {
        $monthStart = Carbon::createFromFormat('Y-m', $yearMonth, self::DEFAULT_TIMEZONE)?->startOfMonth()
            ?? now(self::DEFAULT_TIMEZONE)->startOfMonth();
        $monthEnd = $monthStart->copy()->endOfMonth();

        $entries = DutySchedule::withoutGlobalScope(SatkerScope::class)
            ->with(['user:id,full_name,unit_id', 'user.unit:id,code,name'])
            ->where('satker_id', $satker->id)
            ->whereBetween('duty_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
            ->orderBy('duty_date')
            ->orderBy('duty_role')
            ->orderBy('slot_number')
            ->get()
            ->groupBy(fn (DutySchedule $row): string => $row->duty_date->toDateString());

        $result = [];
        foreach ($entries as $dateStr => $dayEntries) {
            $result[] = $this->formatDayRoster(
                Carbon::parse($dateStr, self::DEFAULT_TIMEZONE),
                $dayEntries,
            );
        }

        return $result;
    }

    /**
     * Dispatch scheduled WhatsApp reminders to duty officers for a given date.
     *
     * @return array{sent: int, failed: int, skipped: int}
     */
    public function notifyRosterForDate(
        CarbonInterface $date,
        ?Satker $onlySatker = null,
        bool $force = false,
        ?User $actor = null,
        ?Request $request = null,
        bool $respectReminderTime = false,
    ): array {
        $localDate = Carbon::instance($date)->setTimezone(self::DEFAULT_TIMEZONE);
        $dateStr = $localDate->toDateString();
        $currentTime = $localDate->format('H:i');
        $dateLabel = $this->formatIndonesianDate($localDate);

        $entries = DutySchedule::withoutGlobalScope(SatkerScope::class)
            ->with(['satker', 'user'])
            ->whereDate('duty_date', $dateStr)
            ->when($onlySatker instanceof Satker, fn ($q) => $q->where('satker_id', $onlySatker->id))
            ->whereHas('satker', fn ($q) => $q->where('is_active', true))
            ->orderBy('satker_id')
            ->orderBy('duty_role')
            ->orderBy('slot_number')
            ->get()
            ->groupBy('satker_id');

        $sent = 0;
        $failed = 0;
        $skipped = 0;

        foreach ($entries as $satkerEntries) {
            /** @var DutySchedule|null $first */
            $first = $satkerEntries->first();
            $satker = $first?->satker;
            if (! $satker instanceof Satker) {
                continue;
            }

            if (! $force && ! $this->workingDayService->isWorkingDay($satker, $localDate)) {
                $skipped += $satkerEntries->count();

                continue;
            }

            if ($respectReminderTime && ! $force) {
                $reminderTime = $this->resolveReminderTime($satker);
                if ($currentTime < $reminderTime) {
                    $skipped += $satkerEntries->count();

                    continue;
                }
            }

            $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');

            $teamSummaryLines = $satkerEntries->map(function (DutySchedule $item): string {
                $roleTitle = $item->duty_role === DutyRoleEnum::RESEPSIONIS
                    ? 'Resepsionis'
                    : "Petugas PST {$item->slot_number}";
                $officerName = $item->user instanceof User ? $item->user->full_name : '-';

                return "- {$roleTitle}: {$officerName}";
            })->implode("\n");

            foreach ($satkerEntries as $entry) {
                if (! $force && $entry->notified_at !== null) {
                    $skipped++;

                    continue;
                }

                $officer = $entry->user;
                if (! $officer instanceof User || ! $officer->is_active || trim($officer->phone_wa) === '') {
                    $skipped++;

                    continue;
                }

                $myRoleLabel = $entry->duty_role === DutyRoleEnum::RESEPSIONIS
                    ? 'Petugas Resepsionis'
                    : "Petugas PST (Slot {$entry->slot_number})";

                $messageBody = $this->messageTemplateService->renderWhatsApp(
                    $satker,
                    WaTemplateTypeEnum::JADWAL_JAGA,
                    [
                        'app_name' => $appName,
                        'satker_code' => $satker->code,
                        'satker_name' => $satker->name,
                        'officer_name' => $officer->full_name,
                        'date_label' => $dateLabel,
                        'role_label' => $myRoleLabel,
                        'team_summary' => $teamSummaryLines,
                        'notes' => (string) ($entry->notes ?? ''),
                        'notes_section' => $entry->notes ? "\n\nCatatan: {$entry->notes}" : '',
                    ],
                );

                $log = $this->whatsAppService->dispatch(
                    $satker,
                    $officer->phone_wa,
                    WaTemplateTypeEnum::JADWAL_JAGA,
                    $messageBody,
                );

                if ($log->status === WaLogStatusEnum::FAILED) {
                    $failed++;
                } else {
                    $entry->update(['notified_at' => now()]);
                    $sent++;
                }
            }

            if ($actor instanceof User) {
                AuditLogger::record(
                    $request,
                    $actor,
                    'NOTIFY_DUTY_SCHEDULE',
                    'duty_schedules',
                    null,
                    $satker->id,
                    [
                        'duty_date' => $dateStr,
                        'sent' => $sent,
                        'failed' => $failed,
                        'skipped' => $skipped,
                    ],
                );
            }
        }

        return [
            'sent' => $sent,
            'failed' => $failed,
            'skipped' => $skipped,
        ];
    }

    /**
     * @param  Collection<int, DutySchedule>  $entries
     * @return array{
     *     date: string,
     *     date_label: string,
     *     receptionist: array{id: int, user_id: int, full_name: string, unit_name: string|null, notified_at: string|null}|null,
     *     pst_officers: list<array{id: int, slot_number: int, user_id: int, full_name: string, unit_name: string|null, notified_at: string|null}>,
     *     notes: string|null,
     *     total_assigned: int,
     *     is_complete: bool,
     *     all_notified: bool
     * }
     */
    private function formatDayRoster(CarbonInterface $date, Collection $entries): array
    {
        $receptionistEntry = $entries->first(
            fn (DutySchedule $row): bool => $row->duty_role === DutyRoleEnum::RESEPSIONIS,
        );

        $pstEntries = $entries
            ->filter(fn (DutySchedule $row): bool => $row->duty_role === DutyRoleEnum::PST)
            ->sortBy('slot_number')
            ->values();

        $receptionist = $receptionistEntry instanceof DutySchedule ? [
            'id' => $receptionistEntry->id,
            'user_id' => $receptionistEntry->user_id,
            'full_name' => $receptionistEntry->user instanceof User ? $receptionistEntry->user->full_name : '-',
            'unit_name' => $receptionistEntry->user?->unit?->name,
            'notified_at' => $receptionistEntry->notified_at?->toIso8601String(),
        ] : null;

        $pstOfficers = array_values($pstEntries->map(fn (DutySchedule $row): array => [
            'id' => $row->id,
            'slot_number' => $row->slot_number,
            'user_id' => $row->user_id,
            'full_name' => $row->user instanceof User ? $row->user->full_name : '-',
            'unit_name' => $row->user?->unit?->name,
            'notified_at' => $row->notified_at?->toIso8601String(),
        ])->all());

        $totalAssigned = ($receptionist !== null ? 1 : 0) + count($pstOfficers);
        $allNotified = $entries->isNotEmpty()
            && $entries->every(fn (DutySchedule $row): bool => $row->notified_at !== null);

        $notes = $entries->first(fn (DutySchedule $row): bool => filled($row->notes))?->notes;

        return [
            'date' => $date->toDateString(),
            'date_label' => $this->formatIndonesianDate($date),
            'receptionist' => $receptionist,
            'pst_officers' => $pstOfficers,
            'notes' => $notes,
            'total_assigned' => $totalAssigned,
            'is_complete' => $receptionist !== null && count($pstOfficers) === 2,
            'all_notified' => $allNotified,
        ];
    }

    private function formatIndonesianDate(CarbonInterface $date): string
    {
        $localized = Carbon::instance($date)->setTimezone(self::DEFAULT_TIMEZONE);
        $localized->locale('id');

        return $localized->translatedFormat('l, d F Y');
    }
}
