<?php

namespace App\Enums;

enum RequestChannelEnum: string
{
    case ONLINE = 'ONLINE';
    case WALK_IN_PST = 'WALK_IN_PST';
    case WHATSAPP = 'WHATSAPP';

    public function label(): string
    {
        return match ($this) {
            self::ONLINE => 'Portal Online',
            self::WALK_IN_PST => 'Walk-In PST',
            self::WHATSAPP => 'WhatsApp',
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
