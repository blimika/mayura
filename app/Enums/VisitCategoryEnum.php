<?php

namespace App\Enums;

enum VisitCategoryEnum: string
{
    case PST = 'PST';
    case URUSAN_KANTOR = 'URUSAN_KANTOR';
    case UNDANGAN = 'UNDANGAN';

    public function label(): string
    {
        return match ($this) {
            self::PST => 'Pelayanan Statistik Terpadu (PST)',
            self::URUSAN_KANTOR => 'Urusan Kantor / Tamu Umum',
            self::UNDANGAN => 'Tamu Undangan / Kegiatan',
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
