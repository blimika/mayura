<?php

namespace App\Enums;

enum InstitutionTypeEnum: string
{
    case OPD_PEMERINTAH = 'OPD/Pemerintah';
    case AKADEMISI_MAHASISWA = 'Akademisi/Mahasiswa';
    case SWASTA = 'Swasta';
    case MEDIA = 'Media';
    case UMUM = 'Umum';

    public function label(): string
    {
        return $this->value;
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
