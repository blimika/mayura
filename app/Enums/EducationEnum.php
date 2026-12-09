<?php

namespace App\Enums;

enum EducationEnum: string
{
    case TIDAK_SEKOLAH = 'Tidak Sekolah';
    case SD = 'SD/Sederajat';
    case SMP = 'SMP/Sederajat';
    case SMA = 'SMA/Sederajat';
    case DIPLOMA = 'Diploma';
    case SARJANA = 'Sarjana';
    case MAGISTER = 'Magister';
    case DOKTOR = 'Doktor';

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
