<?php

namespace App\Console\Commands;

use App\Services\DutyScheduleService;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

class NotifyDutyRosterCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'mayura:notify-duty-roster
        {--date= : Tanggal jadwal (YYYY-MM-DD), default hari ini WITA}
        {--force : Kirim ulang meskipun akhir pekan, belum waktunya, atau sudah pernah dikirim}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Kirim notifikasi WhatsApp jadwal petugas jaga harian (1 Resepsionis & 2 Petugas PST) setiap hari kerja sesuai jam notifikasi satker (WITA)';

    public function handle(DutyScheduleService $dutyScheduleService): int
    {
        $dateOption = $this->option('date');
        $hasExplicitDate = is_string($dateOption) && trim($dateOption) !== '';
        $force = (bool) $this->option('force');

        $targetDate = $hasExplicitDate
            ? Carbon::parse($dateOption, DutyScheduleService::DEFAULT_TIMEZONE)
            : now(DutyScheduleService::DEFAULT_TIMEZONE);

        if (! $hasExplicitDate) {
            Cache::put(
                DutyScheduleService::SCHEDULER_HEARTBEAT_CACHE_KEY,
                now(DutyScheduleService::DEFAULT_TIMEZONE)->toIso8601String(),
                now()->addDays(2),
            );
        }

        if (! $force && $targetDate->isWeekend()) {
            $this->info("Melewati pengiriman pada akhir pekan ({$targetDate->toDateString()}).");

            return self::SUCCESS;
        }

        $respectReminderTime = ! $force && ! $hasExplicitDate;
        $result = $dutyScheduleService->notifyRosterForDate(
            $targetDate,
            null,
            $force,
            null,
            null,
            $respectReminderTime,
        );

        $this->info(
            "Notifikasi jadwal jaga {$targetDate->toDateString()}: {$result['sent']} terkirim, {$result['failed']} gagal, {$result['skipped']} dilewati.",
        );

        return self::SUCCESS;
    }
}
