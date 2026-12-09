<?php

namespace App\Imports;

use App\Services\DutyScheduleService;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use PhpOffice\PhpSpreadsheet\Shared\Date as ExcelDate;
use Throwable;

class DutySchedulesImport implements ToCollection, WithHeadingRow
{
    /**
     * @var list<array{
     *     row_number: int,
     *     duty_date: string|null,
     *     raw_date: string,
     *     receptionist: string,
     *     pst_officer_1: string,
     *     pst_officer_2: string,
     *     notes: string|null
     * }>
     */
    private array $rows = [];

    /**
     * @param  Collection<array-key, mixed>  $collection
     */
    public function collection(Collection $collection): void
    {
        $rowIndex = 0;

        foreach ($collection as $item) {
            $rowNumber = $rowIndex + 2;
            $rowIndex++;

            $row = is_array($item) ? $item : ($item instanceof Collection ? $item->toArray() : []);

            $rawDateValue = $this->firstNonEmptyRaw($row, ['duty_date', 'tanggal', 'tanggal_jaga', 'tgl', 'date']);
            $receptionist = $this->firstNonEmptyString($row, ['receptionist', 'resepsionis', 'petugas_resepsionis', 'receptionist_username']);
            $pst1 = $this->firstNonEmptyString($row, ['pst_officer_1', 'pst_1', 'petugas_pst_1', 'pst1', 'petugas_pst1']);
            $pst2 = $this->firstNonEmptyString($row, ['pst_officer_2', 'pst_2', 'petugas_pst_2', 'pst2', 'petugas_pst2']);
            $notes = $this->firstNonEmptyString($row, ['notes', 'catatan', 'keterangan']);

            if (
                $rawDateValue === null
                && $receptionist === ''
                && $pst1 === ''
                && $pst2 === ''
                && $notes === ''
            ) {
                continue;
            }

            $parsedDate = $this->parseDate($rawDateValue);

            $this->rows[] = [
                'row_number' => $rowNumber,
                'duty_date' => $parsedDate,
                'raw_date' => $rawDateValue !== null ? trim((string) $rawDateValue) : '',
                'receptionist' => $receptionist,
                'pst_officer_1' => $pst1,
                'pst_officer_2' => $pst2,
                'notes' => $notes !== '' ? mb_substr($notes, 0, 500) : null,
            ];
        }
    }

    /**
     * @return list<array{
     *     row_number: int,
     *     duty_date: string|null,
     *     raw_date: string,
     *     receptionist: string,
     *     pst_officer_1: string,
     *     pst_officer_2: string,
     *     notes: string|null
     * }>
     */
    public function rows(): array
    {
        return $this->rows;
    }

    /**
     * @param  array<array-key, mixed>  $row
     * @param  list<string>  $keys
     */
    private function firstNonEmptyRaw(array $row, array $keys): mixed
    {
        foreach ($keys as $key) {
            if (! array_key_exists($key, $row) || $row[$key] === null) {
                continue;
            }

            if (is_string($row[$key]) && trim($row[$key]) === '') {
                continue;
            }

            return $row[$key];
        }

        return null;
    }

    /**
     * @param  array<array-key, mixed>  $row
     * @param  list<string>  $keys
     */
    private function firstNonEmptyString(array $row, array $keys): string
    {
        $raw = $this->firstNonEmptyRaw($row, $keys);
        if ($raw === null) {
            return '';
        }

        if (is_float($raw) && floor($raw) === $raw) {
            return sprintf('%.0f', $raw);
        }

        return trim((string) $raw);
    }

    private function parseDate(mixed $raw): ?string
    {
        if ($raw === null) {
            return null;
        }

        if (is_int($raw) || is_float($raw) || (is_string($raw) && is_numeric(trim($raw)))) {
            $numeric = (float) $raw;
            if ($numeric > 25000 && $numeric < 80000) {
                try {
                    return ExcelDate::excelToDateTimeObject($numeric)->format('Y-m-d');
                } catch (Throwable) {
                    return null;
                }
            }
        }

        $str = trim((string) $raw);
        if ($str === '') {
            return null;
        }

        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $str) === 1) {
            try {
                $parsed = Carbon::createFromFormat('!Y-m-d', $str, DutyScheduleService::DEFAULT_TIMEZONE);

                return $parsed !== null && $parsed->format('Y-m-d') === $str ? $str : null;
            } catch (Throwable) {
                return null;
            }
        }

        foreach (['!d/m/Y', '!d-m-Y', '!Y/m/d'] as $format) {
            try {
                $parsed = Carbon::createFromFormat($format, $str, DutyScheduleService::DEFAULT_TIMEZONE);
                if ($parsed !== null) {
                    return $parsed->format('Y-m-d');
                }
            } catch (Throwable) {
                // try next format
            }
        }

        try {
            return Carbon::parse($str, DutyScheduleService::DEFAULT_TIMEZONE)->format('Y-m-d');
        } catch (Throwable) {
            return null;
        }
    }
}
