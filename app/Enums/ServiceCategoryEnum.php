<?php

namespace App\Enums;

enum ServiceCategoryEnum: string
{
    case PST = 'PST';
    case URUSAN_KANTOR = 'URUSAN_KANTOR';

    public function label(): string
    {
        return match ($this) {
            self::PST => 'Pelayanan Statistik Terpadu (PST)',
            self::URUSAN_KANTOR => 'Urusan Kantor',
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
