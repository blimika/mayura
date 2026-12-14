<?php

namespace App\Enums;

enum WaTemplateTypeEnum: string
{
    case UNDANGAN = 'UNDANGAN';
    case KUNJUNGAN_BARU = 'KUNJUNGAN_BARU';
    case TIKET_BARU = 'TIKET_BARU';
    case PERMINTAAN_ONLINE_BARU = 'PERMINTAAN_ONLINE_BARU';
    case UPDATE_STATUS = 'UPDATE_STATUS';
    case TAMU_DATANG = 'TAMU_DATANG';
    case PENGINGAT_SURVEI = 'PENGINGAT_SURVEI';
    case SURVEI_SKD = 'SURVEI_SKD';
    case JADWAL_JAGA = 'JADWAL_JAGA';
    case RESET_PASSWORD = 'RESET_PASSWORD';

    public function label(): string
    {
        return match ($this) {
            self::UNDANGAN => 'Undangan Kegiatan',
            self::KUNJUNGAN_BARU => 'Bukti Kunjungan Langsung',
            self::TIKET_BARU => 'Tiket Layanan Baru',
            self::PERMINTAAN_ONLINE_BARU => 'Notifikasi Permintaan Online Baru (Petugas)',
            self::UPDATE_STATUS => 'Pembaruan Status Tiket',
            self::TAMU_DATANG => 'Notifikasi Tamu Datang',
            self::PENGINGAT_SURVEI => 'Pengingat Survei Kepuasan',
            self::SURVEI_SKD => 'Survei Kebutuhan Data (SKD)',
            self::JADWAL_JAGA => 'Pengingat Jadwal Jaga',
            self::RESET_PASSWORD => 'Reset Kata Sandi (WhatsApp)',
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
