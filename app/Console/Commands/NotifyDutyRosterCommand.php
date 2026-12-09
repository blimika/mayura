<?php

namespace App\Console\Commands;

use App\Services\DutyScheduleService;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class NotifyDutyRosterCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'mayura:notify-duty-roster
        {--date= : Tanggal jadwal (YYYY-MM-DD), default hari ini WITA}
        {--force : Kirim ulang meskipun akhir pekan atau sudah pernah dikirim}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Kirim notifikasi WhatsApp jadwal petugas jaga harian (1 Resepsionis & 2 Petugas PST) setiap hari kerja pukul 07.45 WITA';

    public function handle(DutyScheduleService $dutyScheduleService): int
    {
        $dateOption = $this->option('date');
        $force = (bool) $this->option('force');

        $targetDate = is_string($dateOption) && trim($dateOption) !== ''
            ? Carbon::parse($dateOption, DutyScheduleService::DEFAULT_TIMEZONE)
            : now(DutyScheduleService::DEFAULT_TIMEZONE);

        if (! $force && $targetDate->isWeekend()) {
            $this->info("Melewati pengiriman pada akhir pekan ({$targetDate->toDateString()}).");

            return self::SUCCESS;
        }

        $result = $dutyScheduleService->notifyRosterForDate($targetDate, null, $force);

        $this->info(
            "Notifikasi jadwal jaga {$targetDate->toDateString()}: {$result['sent']} terkirim, {$result['failed']} gagal, {$result['skipped']} dilewati.",
        );

        return self::SUCCESS;
    }
}
