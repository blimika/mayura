<?php

namespace App\Enums;

enum OccupationEnum: string
{
    case TIDAK_BEKERJA = 'Tidak/Belum Bekerja';
    case PELAJAR_MAHASISWA = 'Pelajar/Mahasiswa';
    case ASN = 'ASN';
    case TNI_POLRI = 'TNI/POLRI';
    case PEGAWAI_BUMN_BUMD = 'Pegawai BUMN/D';
    case PENELITI_DOSEN = 'Peneliti/Dosen';
    case WIRASWASTA = 'Wiraswasta';
    case LAINNYA = 'Lainnya';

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
