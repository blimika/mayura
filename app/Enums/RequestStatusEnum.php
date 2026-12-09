<?php

namespace App\Enums;

enum RequestStatusEnum: string
{
    case DIAJUKAN = 'DIAJUKAN';
    case VERIFIKASI_BERKAS = 'VERIFIKASI_BERKAS';
    case PERLU_REVISI = 'PERLU_REVISI';
    case DIPROSES = 'DIPROSES';
    case MENUNGGU_PERSETUJUAN = 'MENUNGGU_PERSETUJUAN';
    case SELESAI = 'SELESAI';
    case DITOLAK = 'DITOLAK';

    public function label(): string
    {
        return match ($this) {
            self::DIAJUKAN => 'Diajukan',
            self::VERIFIKASI_BERKAS => 'Verifikasi Berkas',
            self::PERLU_REVISI => 'Perlu Revisi',
            self::DIPROSES => 'Diproses',
            self::MENUNGGU_PERSETUJUAN => 'Menunggu Persetujuan',
            self::SELESAI => 'Selesai',
            self::DITOLAK => 'Ditolak',
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * Allowed next workflow states for staff transitions.
     *
     * @return list<self>
     */
    public function allowedNextStatuses(): array
    {
        return match ($this) {
            self::DIAJUKAN => [
                self::VERIFIKASI_BERKAS,
                self::PERLU_REVISI,
                self::DIPROSES,
                self::DITOLAK,
            ],
            self::VERIFIKASI_BERKAS => [
                self::PERLU_REVISI,
                self::DIPROSES,
                self::MENUNGGU_PERSETUJUAN,
                self::SELESAI,
                self::DITOLAK,
            ],
            self::PERLU_REVISI => [
                self::VERIFIKASI_BERKAS,
                self::DIPROSES,
                self::DITOLAK,
            ],
            self::DIPROSES => [
                self::PERLU_REVISI,
                self::MENUNGGU_PERSETUJUAN,
                self::SELESAI,
                self::DITOLAK,
            ],
            self::MENUNGGU_PERSETUJUAN => [
                self::DIPROSES,
                self::PERLU_REVISI,
                self::SELESAI,
                self::DITOLAK,
            ],
            self::SELESAI, self::DITOLAK => [],
        };
    }

    public function canTransitionTo(self $next): bool
    {
        return in_array($next, $this->allowedNextStatuses(), true);
    }

    public function isTerminal(): bool
    {
        return in_array($this, [self::SELESAI, self::DITOLAK], true);
    }
}
