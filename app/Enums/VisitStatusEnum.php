<?php

namespace App\Enums;

enum VisitStatusEnum: string
{
    case MENUNGGU = 'MENUNGGU';
    case DILAYANI = 'DILAYANI';
    case SELESAI = 'SELESAI';
    case BATAL = 'BATAL';

    public function label(): string
    {
        return match ($this) {
            self::MENUNGGU => 'Menunggu',
            self::DILAYANI => 'Sedang Dilayani',
            self::SELESAI => 'Selesai',
            self::BATAL => 'Dibatalkan',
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
