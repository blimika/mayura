<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Exports\DutySchedulesTemplateExport;
use App\Http\Requests\Operational\ImportDutySchedulesRequest;
use App\Http\Requests\Operational\SaveDutyScheduleRequest;
use App\Imports\DutySchedulesImport;
use App\Models\Satker;
use App\Models\User;
use App\Services\DutyScheduleService;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class DutyScheduleController extends Controller
{
    public function index(Request $request, DutyScheduleService $dutyScheduleService): Response
    {
        /** @var User $actor */
        $actor = $request->user();
        abort_unless($actor->can('visits.view'), 403);

        $satker = $this->resolveSatker();
        abort_unless($satker instanceof Satker, 404);

        $monthParam = trim((string) $request->query('month', ''));
        $activeMonth = preg_match('/^\d{4}-\d{2}$/', $monthParam) === 1
            ? $monthParam
            : now(DutyScheduleService::DEFAULT_TIMEZONE)->format('Y-m');

        $canManage = $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]);

        $officers = User::query()
            ->with('unit:id,code,name')
            ->where('is_active', true)
            ->where(function ($query) use ($satker): void {
                $query->where('satker_id', $satker->id)
                    ->orWhereHas('roles', fn ($roleQ) => $roleQ->where('name', RoleEnum::SUPER_ADMIN->value));
            })
            ->orderBy('full_name')
            ->get(['id', 'full_name', 'phone_wa', 'unit_id'])
            ->map(fn (User $officer): array => [
                'id' => $officer->id,
                'full_name' => $officer->full_name,
                'phone_wa' => $officer->phone_wa,
                'unit_name' => $officer->unit?->name,
            ])
            ->values()
            ->all();

        $todayRoster = $dutyScheduleService->getDailyRoster($satker);
        $monthlyRosters = $dutyScheduleService->getMonthlyRosters($satker, $activeMonth);
        $monthlyHolidays = $dutyScheduleService->getMonthlyHolidays($satker, $activeMonth);
        $todayNonWorkingReason = $dutyScheduleService->nonWorkingDayReason(
            $satker,
            now(DutyScheduleService::DEFAULT_TIMEZONE)->startOfDay(),
        );
        $schedulerLastRunRaw = Cache::get(DutyScheduleService::SCHEDULER_HEARTBEAT_CACHE_KEY);
        $schedulerLastRunAt = is_string($schedulerLastRunRaw) && trim($schedulerLastRunRaw) !== ''
            ? $schedulerLastRunRaw
            : null;

        return Inertia::render('duty-schedules/index', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'slug' => $satker->slug,
                'name' => $satker->name,
            ],
            'activeMonth' => $activeMonth,
            'todayDate' => now(DutyScheduleService::DEFAULT_TIMEZONE)->toDateString(),
            'todayRoster' => $todayRoster,
            'monthlyRosters' => $monthlyRosters,
            'monthlyHolidays' => $monthlyHolidays,
            'todayNonWorkingReason' => $todayNonWorkingReason,
            'dutyReminderTime' => $dutyScheduleService->resolveReminderTime($satker),
            'schedulerLastRunAt' => $schedulerLastRunAt,
            'officers' => $officers,
            'canManage' => $canManage,
            'importSummary' => $request->session()->get('importSummary'),
        ]);
    }

    public function downloadTemplate(Request $request): BinaryFileResponse
    {
        $actor = $request->user();
        abort_unless(
            $actor instanceof User && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            403,
        );

        return Excel::download(new DutySchedulesTemplateExport, 'template-jadwal-petugas-jaga.xlsx');
    }

    public function import(
        ImportDutySchedulesRequest $request,
        DutyScheduleService $dutyScheduleService,
    ): RedirectResponse {
        $satker = $this->resolveSatker();
        abort_unless($satker instanceof Satker, 404);

        /** @var User $actor */
        $actor = $request->user();

        /** @var UploadedFile $file */
        $file = $request->file('file');

        $import = new DutySchedulesImport;
        Excel::import($import, $file);

        $rows = $import->rows();
        if ($rows === []) {
            return back()->with('error', 'Tidak ada baris data jadwal yang ditemukan pada file Excel/CSV.');
        }

        $summary = $dutyScheduleService->importDayRosters($satker, $rows, $actor, $request);

        if ($summary['imported'] === 0) {
            return back()
                ->with('error', "Impor selesai tanpa data baru ({$summary['skipped']} baris dilewati karena tidak valid).")
                ->with('importSummary', $summary);
        }

        $message = "Berhasil mengimpor {$summary['imported']} hari jadwal petugas jaga.";
        if ($summary['skipped'] > 0) {
            $message .= " {$summary['skipped']} baris dilewati.";
        }

        return back()
            ->with('success', $message)
            ->with('importSummary', $summary);
    }

    public function store(
        SaveDutyScheduleRequest $request,
        DutyScheduleService $dutyScheduleService,
    ): RedirectResponse {
        $satker = $this->resolveSatker();
        abort_unless($satker instanceof Satker, 404);

        /** @var User $actor */
        $actor = $request->user();
        $validated = $request->validated();

        $dutyScheduleService->saveDayRoster(
            $satker,
            (string) $validated['duty_date'],
            (int) $validated['receptionist_user_id'],
            (int) $validated['pst_officer_1_user_id'],
            (int) $validated['pst_officer_2_user_id'],
            isset($validated['notes']) ? (string) $validated['notes'] : null,
            $actor,
            $request,
        );

        return back()->with(
            'success',
            "Jadwal petugas jaga tanggal {$validated['duty_date']} (1 Resepsionis & 2 Petugas PST) berhasil disimpan.",
        );
    }

    public function updateReminderTime(
        Request $request,
        DutyScheduleService $dutyScheduleService,
    ): RedirectResponse {
        $actor = $this->authorizeManager($request);
        $satker = $this->resolveSatker();
        abort_unless($satker instanceof Satker, 404);

        $validated = $request->validate([
            'duty_reminder_time' => ['required', 'date_format:H:i'],
        ], [
            'duty_reminder_time.required' => 'Jam notifikasi wajib diisi.',
            'duty_reminder_time.date_format' => 'Format jam notifikasi harus HH:MM (contoh: 07:45).',
        ]);

        $before = $dutyScheduleService->resolveReminderTime($satker);
        $newTime = trim((string) $validated['duty_reminder_time']);

        $satker->update([
            'duty_reminder_time' => $newTime,
        ]);

        AuditLogger::record(
            $request,
            $actor,
            'UPDATE_DUTY_REMINDER_TIME',
            'satkers',
            $satker->id,
            $satker->id,
            [
                'before' => $before,
                'after' => $newTime,
            ],
        );

        return back()->with(
            'success',
            "Jam notifikasi otomatis jadwal petugas jaga diperbarui menjadi {$newTime} WITA.",
        );
    }

    public function destroy(
        Request $request,
        string $dutyDate,
        DutyScheduleService $dutyScheduleService,
    ): RedirectResponse {
        $actor = $request->user();
        abort_unless(
            $actor instanceof User && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            403,
        );
        abort_unless(preg_match('/^\d{4}-\d{2}-\d{2}$/', $dutyDate) === 1, 404);

        $satker = $this->resolveSatker();
        abort_unless($satker instanceof Satker, 404);

        $dutyScheduleService->deleteDayRoster($satker, $dutyDate, $actor, $request);

        return back()->with('success', "Jadwal petugas jaga tanggal {$dutyDate} berhasil dihapus.");
    }

    public function notify(
        Request $request,
        string $dutyDate,
        DutyScheduleService $dutyScheduleService,
    ): RedirectResponse {
        $actor = $request->user();
        abort_unless(
            $actor instanceof User && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            403,
        );
        abort_unless(preg_match('/^\d{4}-\d{2}-\d{2}$/', $dutyDate) === 1, 404);

        $satker = $this->resolveSatker();
        abort_unless($satker instanceof Satker, 404);

        $targetDate = Carbon::parse($dutyDate, DutyScheduleService::DEFAULT_TIMEZONE);
        $result = $dutyScheduleService->notifyRosterForDate($targetDate, $satker, true, $actor, $request);

        if ($result['sent'] === 0 && $result['failed'] === 0) {
            return back()->with('error', "Tidak ada petugas jaga dengan nomor WhatsApp aktif pada tanggal {$dutyDate}.");
        }

        if ($result['failed'] > 0) {
            return back()->with(
                'error',
                "Notifikasi jadwal jaga {$dutyDate}: {$result['sent']} terkirim, {$result['failed']} gagal dikirim ke WhatsApp.",
            );
        }

        return back()->with(
            'success',
            "Notifikasi WhatsApp jadwal jaga tanggal {$dutyDate} berhasil dikirim ke {$result['sent']} petugas.",
        );
    }

    public function markHoliday(
        Request $request,
        string $dutyDate,
        DutyScheduleService $dutyScheduleService,
    ): RedirectResponse {
        $actor = $this->authorizeManager($request);
        $satker = $this->resolveSatker();
        abort_unless($satker instanceof Satker, 404);

        $validated = $request->validate([
            'name' => ['nullable', 'string', 'max:150'],
        ]);

        $date = $this->parseDutyDate($dutyDate);
        if ($date->isWeekend()) {
            return back()->with('error', 'Hari Sabtu dan Minggu sudah merupakan hari libur (tidak ada jadwal jaga).');
        }

        $reason = $dutyScheduleService->nonWorkingDayReason($satker, $date);
        if ($reason !== null) {
            return back()->with('error', "Tanggal {$dutyDate} sudah ditandai sebagai {$reason}.");
        }

        $result = $dutyScheduleService->markDateAsHoliday(
            $satker,
            $date->toDateString(),
            $validated['name'] ?? null,
            $actor,
            $request,
        );

        $message = "Tanggal {$dutyDate} ditandai sebagai hari libur ({$result['holiday']->name}).";
        if ($result['removed_slots'] > 0) {
            $message .= ' Jadwal petugas jaga pada tanggal tersebut telah dihapus.';
        }

        return back()->with('success', $message);
    }

    public function cancelHoliday(
        Request $request,
        string $dutyDate,
        DutyScheduleService $dutyScheduleService,
    ): RedirectResponse {
        $actor = $this->authorizeManager($request);
        $satker = $this->resolveSatker();
        abort_unless($satker instanceof Satker, 404);

        $date = $this->parseDutyDate($dutyDate);
        if ($date->isWeekend()) {
            return back()->with('error', 'Hari Sabtu dan Minggu tidak dapat dijadikan hari kerja jaga.');
        }

        $names = $dutyScheduleService->cancelHolidayOnDate($satker, $date->toDateString(), $actor, $request);

        if ($names === []) {
            return back()->with('error', "Tanggal {$dutyDate} bukan hari libur.");
        }

        return back()->with(
            'success',
            'Libur "'.implode(', ', $names)."\" pada tanggal {$dutyDate} dibatalkan. Tanggal tersebut kembali menjadi hari kerja.",
        );
    }

    private function authorizeManager(Request $request): User
    {
        $actor = $request->user();
        abort_unless(
            $actor instanceof User && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            403,
        );

        return $actor;
    }

    private function parseDutyDate(string $dutyDate): Carbon
    {
        abort_unless(preg_match('/^\d{4}-\d{2}-\d{2}$/', $dutyDate) === 1, 404);

        $date = Carbon::createFromFormat('Y-m-d', $dutyDate, DutyScheduleService::DEFAULT_TIMEZONE);
        abort_unless($date instanceof Carbon && $date->toDateString() === $dutyDate, 404);

        return $date->startOfDay();
    }

    private function resolveSatker(): ?Satker
    {
        return SatkerContext::current() ?? SatkerContext::primarySatker();
    }
}
