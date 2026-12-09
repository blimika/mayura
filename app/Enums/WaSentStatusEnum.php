<?php

namespace App\Enums;

enum WaSentStatusEnum: string
{
    case PENDING = 'PENDING';
    case SENT = 'SENT';
    case FAILED = 'FAILED';

    public function label(): string
    {
        return match ($this) {
            self::PENDING => 'Belum Dikirim',
            self::SENT => 'Terkirim / Diantrekan',
            self::FAILED => 'Gagal',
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
