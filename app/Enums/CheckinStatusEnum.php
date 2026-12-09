<?php

namespace App\Enums;

enum CheckinStatusEnum: string
{
    case BELUM_HADIR = 'BELUM_HADIR';
    case HADIR = 'HADIR';

    public function label(): string
    {
        return match ($this) {
            self::BELUM_HADIR => 'Belum Hadir',
            self::HADIR => 'Hadir',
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
