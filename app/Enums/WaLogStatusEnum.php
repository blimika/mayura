<?php

namespace App\Enums;

enum WaLogStatusEnum: string
{
    case QUEUED = 'QUEUED';
    case SENT = 'SENT';
    case FAILED = 'FAILED';

    public function label(): string
    {
        return match ($this) {
            self::QUEUED => 'Antre',
            self::SENT => 'Terkirim',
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
