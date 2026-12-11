<?php

namespace App\Support;

final class IndonesianHolidayPresets
{
    /**
     * Return standard Indonesian national holidays (Hari Libur Nasional) for the requested year.
     *
     * @return list<array{date: string, name: string, is_national: bool, description: string}>
     */
    public static function forYear(int $year): array
    {
        $presets = self::allYears();

        if (isset($presets[$year])) {
            return $presets[$year];
        }

        // Fixed Gregorian national holidays fallback for any other year
        return [
            ['date' => "{$year}-01-01", 'name' => 'Tahun Baru Masehi', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
            ['date' => "{$year}-05-01", 'name' => 'Hari Buruh Internasional', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
            ['date' => "{$year}-06-01", 'name' => 'Hari Lahir Pancasila', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
            ['date' => "{$year}-08-17", 'name' => 'Hari Kemerdekaan Republik Indonesia', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
            ['date' => "{$year}-12-25", 'name' => 'Hari Raya Natal', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
        ];
    }

    /**
     * @return list<int>
     */
    public static function supportedYears(): array
    {
        return array_keys(self::allYears());
    }

    /**
     * @return array<int, list<array{date: string, name: string, is_national: bool, description: string}>>
     */
    private static function allYears(): array
    {
        return [
            2025 => [
                ['date' => '2025-01-01', 'name' => 'Tahun Baru 2025 Masehi', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-01-27', 'name' => 'Isra Mikraj Nabi Muhammad SAW', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-01-29', 'name' => 'Tahun Baru Imlek 2576 Kongzili', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-03-29', 'name' => 'Hari Suci Nyepi (Tahun Baru Saka 1947)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-03-31', 'name' => 'Hari Raya Idul Fitri 1446 H (Hari 1)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-04-01', 'name' => 'Hari Raya Idul Fitri 1446 H (Hari 2)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-04-18', 'name' => 'Wafat Yesus Kristus', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-04-20', 'name' => 'Kebangkitan Yesus Kristus (Paskah)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-05-01', 'name' => 'Hari Buruh Internasional', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-05-12', 'name' => 'Hari Raya Waisak 2569 BE', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-05-29', 'name' => 'Kenaikan Yesus Kristus', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-06-01', 'name' => 'Hari Lahir Pancasila', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-06-06', 'name' => 'Hari Raya Idul Adha 1446 H', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-06-27', 'name' => 'Tahun Baru Islam 1447 H', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-08-17', 'name' => 'Hari Kemerdekaan Republik Indonesia', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-09-05', 'name' => 'Maulid Nabi Muhammad SAW', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2025-12-25', 'name' => 'Hari Raya Natal', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
            ],
            2026 => [
                ['date' => '2026-01-01', 'name' => 'Tahun Baru 2026 Masehi', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-01-16', 'name' => 'Isra Mikraj Nabi Muhammad SAW', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-02-17', 'name' => 'Tahun Baru Imlek 2577 Kongzili', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-03-19', 'name' => 'Hari Suci Nyepi (Tahun Baru Saka 1948)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-03-20', 'name' => 'Hari Raya Idul Fitri 1447 H (Hari 1)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-03-21', 'name' => 'Hari Raya Idul Fitri 1447 H (Hari 2)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-04-03', 'name' => 'Wafat Yesus Kristus', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-04-05', 'name' => 'Kebangkitan Yesus Kristus (Paskah)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-05-01', 'name' => 'Hari Buruh Internasional', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-05-14', 'name' => 'Kenaikan Yesus Kristus', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-05-27', 'name' => 'Hari Raya Idul Adha 1447 H', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-05-31', 'name' => 'Hari Raya Waisak 2570 BE', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-06-01', 'name' => 'Hari Lahir Pancasila', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-06-16', 'name' => 'Tahun Baru Islam 1448 H', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-08-17', 'name' => 'Hari Kemerdekaan Republik Indonesia', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-08-25', 'name' => 'Maulid Nabi Muhammad SAW', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2026-12-25', 'name' => 'Hari Raya Natal', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
            ],
            2027 => [
                ['date' => '2027-01-01', 'name' => 'Tahun Baru 2027 Masehi', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-01-05', 'name' => 'Isra Mikraj Nabi Muhammad SAW', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-02-06', 'name' => 'Tahun Baru Imlek 2578 Kongzili', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-03-09', 'name' => 'Hari Suci Nyepi (Tahun Baru Saka 1949)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-03-10', 'name' => 'Hari Raya Idul Fitri 1448 H (Hari 1)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-03-11', 'name' => 'Hari Raya Idul Fitri 1448 H (Hari 2)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-03-26', 'name' => 'Wafat Yesus Kristus', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-03-28', 'name' => 'Kebangkitan Yesus Kristus (Paskah)', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-05-01', 'name' => 'Hari Buruh Internasional', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-05-06', 'name' => 'Kenaikan Yesus Kristus', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-05-16', 'name' => 'Hari Raya Idul Adha 1448 H', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-05-20', 'name' => 'Hari Raya Waisak 2571 BE', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-06-01', 'name' => 'Hari Lahir Pancasila', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-06-06', 'name' => 'Tahun Baru Islam 1449 H', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-08-15', 'name' => 'Maulid Nabi Muhammad SAW', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-08-17', 'name' => 'Hari Kemerdekaan Republik Indonesia', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
                ['date' => '2027-12-25', 'name' => 'Hari Raya Natal', 'is_national' => true, 'description' => 'Hari Libur Nasional'],
            ],
        ];
    }
}
