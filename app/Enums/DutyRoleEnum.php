<?php

namespace App\Enums;

enum DutyRoleEnum: string
{
    case RESEPSIONIS = 'RESEPSIONIS';
    case PST = 'PST';

    public function label(): string
    {
        return match ($this) {
            self::RESEPSIONIS => 'Petugas Resepsionis',
            self::PST => 'Petugas PST',
        };
    }

    public function dailyQuota(): int
    {
        return match ($this) {
            self::RESEPSIONIS => 1,
            self::PST => 2,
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
