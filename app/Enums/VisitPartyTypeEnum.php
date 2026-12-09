<?php

namespace App\Enums;

enum VisitPartyTypeEnum: string
{
    case PERORANGAN = 'PERORANGAN';
    case KELOMPOK = 'KELOMPOK';

    public function label(): string
    {
        return match ($this) {
            self::PERORANGAN => 'Perorangan',
            self::KELOMPOK => 'Kelompok',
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
