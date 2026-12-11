<?php

namespace App\Services;

use App\Models\Holiday;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

class WorkingDayService
{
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
     * Build structured office open/closed status for walk-in visits on a given date.
     *
     * @return array{
     *     is_open: bool,
     *     is_weekend: bool,
     *     is_holiday: bool,
     *     holiday_name: string|null,
     *     reason: string|null,
     *     message: string,
     *     today_date: string,
     *     today_label: string,
     *     next_working_day: string,
     *     next_working_day_label: string
     * }
     */
    public function getOfficeStatus(Satker|int $satker, CarbonInterface|string|null $date = null): array
    {
        $targetDate = $this->toCarbon($date ?? now());
        $isWeekend = $this->isWeekend($targetDate);
        $holidayName = $this->holidayName($satker, $targetDate);
        $isHoliday = $holidayName !== null;
        $isOpen = ! $isWeekend && ! $isHoliday;

        $todayLabel = $this->formatIndonesianDate($targetDate);
        $dayName = $this->formatIndonesianDayName($targetDate);
        $nextWorkingDay = $this->nextWorkingDay($satker, $targetDate);
        $nextWorkingDayLabel = $this->formatIndonesianDate($nextWorkingDay);

        $reason = null;
        if ($isHoliday && $isWeekend) {
            $reason = "Hari {$dayName} & Hari Libur ({$holidayName})";
        } elseif ($isHoliday) {
            $reason = "Hari Libur: {$holidayName}";
        } elseif ($isWeekend) {
            $reason = "Hari {$dayName} (Akhir Pekan)";
        }

        $message = $isOpen
            ? 'Layanan kunjungan langsung dibuka pada hari kerja (Senin–Jumat, di luar hari libur nasional/hari besar).'
            : "Kunjungan langsung hanya dilayani pada hari kerja (Senin–Jumat, di luar hari libur). Hari ini kantor tutup ({$reason}). Layanan dibuka kembali pada {$nextWorkingDayLabel}.";

        return [
            'is_open' => $isOpen,
            'is_weekend' => $isWeekend,
            'is_holiday' => $isHoliday,
            'holiday_name' => $holidayName,
            'reason' => $reason,
            'message' => $message,
            'today_date' => $targetDate->toDateString(),
            'today_label' => $todayLabel,
            'next_working_day' => $nextWorkingDay->toDateString(),
            'next_working_day_label' => $nextWorkingDayLabel,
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
