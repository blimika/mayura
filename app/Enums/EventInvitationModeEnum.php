<?php

namespace App\Enums;

enum EventInvitationModeEnum: string
{
    case DIRECT = 'DIRECT';
    case CONFIRMATION = 'CONFIRMATION';

    public function label(): string
    {
        return match ($this) {
            self::DIRECT => 'Tanpa Perlu Konfirmasi',
            self::CONFIRMATION => 'Butuh Konfirmasi Kehadiran',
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
