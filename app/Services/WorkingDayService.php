<?php

namespace App\Services;

use App\Models\Holiday;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

class WorkingDayService
{
    public const string DEFAULT_SERVICE_START_TIME = '08:00';

    public const string DEFAULT_SERVICE_END_TIME = '16:00';

    /**
     * In-memory per-request holiday cache keyed by "{satkerKey}:{year}" => ["YYYY-MM-DD" => "Holiday Name"].
     *
     * @var array<string, array<string, string>>
     */
    private static array $yearCache = [];

    public static function clearCache(?int $satkerId = null): void
    {
        if ($satkerId === null) {
            self::$yearCache = [];

            return;
        }

        $prefix = $satkerId.':';
        foreach (array_keys(self::$yearCache) as $key) {
            if (str_starts_with($key, $prefix) || str_starts_with($key, 'global:')) {
                unset(self::$yearCache[$key]);
            }
        }
    }

    public function isWeekend(CarbonInterface|string $date): bool
    {
        $carbon = $this->toCarbon($date);

        return $carbon->isSaturday() || $carbon->isSunday();
    }

    public function holidayName(Satker|int|null $satker, CarbonInterface|string $date): ?string
    {
        $carbon = $this->toCarbon($date);
        $holidays = $this->holidaysForYear($satker, $carbon->year);

        return $holidays[$carbon->toDateString()] ?? null;
    }

    public function isHoliday(Satker|int|null $satker, CarbonInterface|string $date): bool
    {
        return $this->holidayName($satker, $date) !== null;
    }

    public function isWorkingDay(Satker|int|null $satker, CarbonInterface|string|null $date = null): bool
    {
        $carbon = $this->toCarbon($date ?? now());

        return ! $this->isWeekend($carbon) && ! $this->isHoliday($satker, $carbon);
    }

    /**
     * Resolve configured walk-in service hours (HH:MM) for a Satker, with defaults.
     *
     * @return array{start: string, end: string}
     */
    public function resolveServiceHours(Satker|int|null $satker): array
    {
        $model = $satker instanceof Satker
            ? $satker
            : (is_int($satker) ? Satker::query()->find($satker) : null);

        $start = is_string($model?->service_start_time) && preg_match('/^\d{2}:\d{2}$/', trim($model->service_start_time)) === 1
            ? trim($model->service_start_time)
            : self::DEFAULT_SERVICE_START_TIME;

        $end = is_string($model?->service_end_time) && preg_match('/^\d{2}:\d{2}$/', trim($model->service_end_time)) === 1
            ? trim($model->service_end_time)
            : self::DEFAULT_SERVICE_END_TIME;

        if ($end <= $start) {
            return [
                'start' => self::DEFAULT_SERVICE_START_TIME,
                'end' => self::DEFAULT_SERVICE_END_TIME,
            ];
        }

        return [
            'start' => $start,
            'end' => $end,
        ];
    }

    /**
     * Determine whether the given timestamp falls on a working day (Mon–Fri, non-holiday)
     * AND within the Satker's configured service hours.
     */
    public function isWithinServiceHours(Satker|int|null $satker, CarbonInterface|string|null $dateTime = null): bool
    {
        $target = $this->toCarbon($dateTime ?? now());

        if (! $this->isWorkingDay($satker, $target)) {
            return false;
        }

        $hours = $this->resolveServiceHours($satker);
        $currentTime = $target->format('H:i');

        return $currentTime >= $hours['start'] && $currentTime <= $hours['end'];
    }

    /**
     * Find the strictly next working day after the given date (excluding Saturday, Sunday, and holidays).
     */
    public function nextWorkingDay(Satker|int|null $satker, CarbonInterface|string|null $from = null): Carbon
    {
        return $this->addWorkingDays($satker, $from ?? now(), 1);
    }

    /**
     * Add N working days to a starting date, skipping Saturday, Sunday, and registered holidays.
     */
    public function addWorkingDays(
        Satker|int|null $satker,
        CarbonInterface|string $startDate,
        int $workingDays,
    ): Carbon {
        $cursor = $this->toCarbon($startDate)->startOfDay();
        $target = max(0, $workingDays);

        if ($target === 0) {
            return $cursor;
        }

        $added = 0;
        $guard = 0;

        while ($added < $target && $guard < 3660) {
            $cursor->addDay();
            $guard++;

            if ($this->isWorkingDay($satker, $cursor)) {
                $added++;
            }
        }

        return $cursor;
    }

    /**
     * Count working days strictly after $fromDate up to and including $toDate.
     * Returns 0 if $toDate <= $fromDate.
     */
    public function countWorkingDaysBetween(
        Satker|int|null $satker,
        CarbonInterface|string $fromDate,
        CarbonInterface|string $toDate,
    ): int {
        $start = $this->toCarbon($fromDate)->startOfDay();
        $end = $this->toCarbon($toDate)->startOfDay();

        if ($end->lessThanOrEqualTo($start)) {
            return 0;
        }

        $count = 0;
        $cursor = $start->copy();
        $guard = 0;

        while ($cursor->lessThan($end) && $guard < 3660) {
            $cursor->addDay();
            $guard++;

            if ($this->isWorkingDay($satker, $cursor)) {
                $count++;
            }
        }

        return $count;
    }

    /**
     * Build structured office open/closed status for walk-in visits on a given date/time.
     *
     * @return array{
     *     is_open: bool,
     *     is_working_day: bool,
     *     is_weekend: bool,
     *     is_holiday: bool,
     *     is_before_open: bool,
     *     is_outside_service_hours: bool,
     *     holiday_name: string|null,
     *     service_start_time: string,
     *     service_end_time: string,
     *     service_hours_label: string,
     *     reason: string|null,
     *     message: string,
     *     today_date: string,
     *     today_label: string,
     *     next_working_day: string,
     *     next_working_day_label: string,
     *     reopen_date: string,
     *     reopen_label: string
     * }
     */
    public function getOfficeStatus(Satker|int $satker, CarbonInterface|string|null $date = null): array
    {
        $targetDate = $this->toCarbon($date ?? now());
        $isWeekend = $this->isWeekend($targetDate);
        $holidayName = $this->holidayName($satker, $targetDate);
        $isHoliday = $holidayName !== null;
        $isWorkingDay = ! $isWeekend && ! $isHoliday;

        $hours = $this->resolveServiceHours($satker);
        $serviceHoursLabel = "{$hours['start']} – {$hours['end']} WITA";
        $currentTime = $targetDate->format('H:i');
        $isBeforeOpen = $isWorkingDay && $currentTime < $hours['start'];
        $isAfterClose = $isWorkingDay && $currentTime > $hours['end'];
        $isOutsideServiceHours = $isBeforeOpen || $isAfterClose;

        $isOpen = $isWorkingDay && ! $isOutsideServiceHours;

        $todayLabel = $this->formatIndonesianDate($targetDate);
        $dayName = $this->formatIndonesianDayName($targetDate);
        $nextWorkingDay = $this->nextWorkingDay($satker, $targetDate);
        $nextWorkingDayLabel = $this->formatIndonesianDate($nextWorkingDay);

        $reopenDate = $isBeforeOpen
            ? $targetDate->toDateString()
            : $nextWorkingDay->toDateString();
        $reopenLabel = $isBeforeOpen
            ? "{$todayLabel} pukul {$hours['start']} WITA"
            : "{$nextWorkingDayLabel} pukul {$hours['start']} WITA";

        $reason = null;
        if ($isHoliday && $isWeekend) {
            $reason = "Hari {$dayName} & Hari Libur ({$holidayName})";
        } elseif ($isHoliday) {
            $reason = "Hari Libur: {$holidayName}";
        } elseif ($isWeekend) {
            $reason = "Hari {$dayName} (Akhir Pekan)";
        } elseif ($isOutsideServiceHours) {
            $reason = "Di Luar Jam Layanan ({$serviceHoursLabel})";
        }

        if ($isOpen) {
            $message = "Layanan kunjungan langsung dibuka pada hari kerja (Senin–Jumat, di luar hari libur) pukul {$serviceHoursLabel}.";
        } elseif ($isBeforeOpen) {
            $message = "Kunjungan langsung dilayani pada hari kerja (Senin–Jumat) pukul {$serviceHoursLabel}. Saat ini belum memasuki jam layanan. Layanan dibuka hari ini pukul {$hours['start']} WITA.";
        } elseif ($isAfterClose) {
            $message = "Kunjungan langsung dilayani pada hari kerja (Senin–Jumat) pukul {$serviceHoursLabel}. Jam layanan hari ini telah berakhir. Layanan dibuka kembali pada {$nextWorkingDayLabel} pukul {$hours['start']} WITA.";
        } else {
            $message = "Kunjungan langsung hanya dilayani pada hari kerja (Senin–Jumat, di luar hari libur) pukul {$serviceHoursLabel}. Hari ini kantor tutup ({$reason}). Layanan dibuka kembali pada {$nextWorkingDayLabel} pukul {$hours['start']} WITA.";
        }

        return [
            'is_open' => $isOpen,
            'is_working_day' => $isWorkingDay,
            'is_weekend' => $isWeekend,
            'is_holiday' => $isHoliday,
            'is_before_open' => $isBeforeOpen,
            'is_outside_service_hours' => $isOutsideServiceHours,
            'holiday_name' => $holidayName,
            'service_start_time' => $hours['start'],
            'service_end_time' => $hours['end'],
            'service_hours_label' => $serviceHoursLabel,
            'reason' => $reason,
            'message' => $message,
            'today_date' => $targetDate->toDateString(),
            'today_label' => $todayLabel,
            'next_working_day' => $nextWorkingDay->toDateString(),
            'next_working_day_label' => $nextWorkingDayLabel,
            'reopen_date' => $reopenDate,
            'reopen_label' => $reopenLabel,
        ];
    }

    /**
     * Load holiday map for a satker and year from DB (cached in memory per request).
     *
     * @return array<string, string>
     */
    private function holidaysForYear(Satker|int|null $satker, int $year): array
    {
        $satkerId = $satker instanceof Satker ? $satker->id : $satker;
        $cacheKey = ($satkerId !== null ? (string) $satkerId : 'global').':'.$year;

        if (isset(self::$yearCache[$cacheKey])) {
            return self::$yearCache[$cacheKey];
        }

        $query = Holiday::withoutGlobalScope(SatkerScope::class)
            ->whereBetween('holiday_date', ["{$year}-01-01", "{$year}-12-31"]);

        if ($satkerId !== null) {
            $query->where('satker_id', $satkerId);
        } else {
            $query->where('is_national', true);
        }

        $map = [];
        foreach ($query->get(['holiday_date', 'name']) as $holiday) {
            $map[$holiday->holiday_date->toDateString()] = $holiday->name;
        }

        self::$yearCache[$cacheKey] = $map;

        return $map;
    }

    private function toCarbon(CarbonInterface|string $date): Carbon
    {
        if ($date instanceof CarbonInterface) {
            return Carbon::instance($date);
        }

        return Carbon::parse($date);
    }

    private function formatIndonesianDate(CarbonInterface $date): string
    {
        $localized = Carbon::instance($date);
        $localized->locale('id');

        return $localized->translatedFormat('l, d F Y');
    }

    private function formatIndonesianDayName(CarbonInterface $date): string
    {
        $localized = Carbon::instance($date);
        $localized->locale('id');

        return $localized->translatedFormat('l');
    }
}
