<?php

namespace App\Enums;

enum EventRequirementStageEnum: string
{
    case PRE_EVENT = 'PRE_EVENT';
    case EXECUTION = 'EXECUTION';
    case POST_EVENT = 'POST_EVENT';

    public function label(): string
    {
        return match ($this) {
            self::PRE_EVENT => 'Persiapan Event',
            self::EXECUTION => 'Pelaksanaan',
            self::POST_EVENT => 'Pasca Event (Selesai)',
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
