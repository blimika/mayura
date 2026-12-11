<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Http\Requests\Master\HolidayRequest;
use App\Models\Holiday;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\User;
use App\Services\WorkingDayService;
use App\Support\AuditLogger;
use App\Support\IndonesianHolidayPresets;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class HolidayController extends Controller
{
    public function index(Request $request, WorkingDayService $workingDayService): Response
    {
        $this->authorizeAdmin($request);

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        $currentYear = now()->year;
        $requestedYear = $request->integer('year', $currentYear);
        $year = ($requestedYear >= 2020 && $requestedYear <= 2050) ? $requestedYear : $currentYear;

        $holidays = Holiday::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->whereBetween('holiday_date', ["{$year}-01-01", "{$year}-12-31"])
            ->orderBy('holiday_date')
            ->get()
            ->map(function (Holiday $holiday): array {
                $date = $holiday->holiday_date->copy();
                $date->locale('id');

                return [
                    'id' => $holiday->id,
                    'holiday_date' => $date->toDateString(),
                    'date_label' => $date->translatedFormat('l, d F Y'),
                    'is_weekend' => $date->isSaturday() || $date->isSunday(),
                    'name' => $holiday->name,
                    'is_national' => $holiday->is_national,
                    'description' => $holiday->description,
                ];
            })
            ->values()
            ->all();

        $existingYears = Holiday::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->get(['holiday_date'])
            ->map(fn (Holiday $h): int => $h->holiday_date->year)
            ->all();

        $availableYears = array_values(array_unique([
            ...IndonesianHolidayPresets::supportedYears(),
            $currentYear - 1,
            $currentYear,
            $currentYear + 1,
            $year,
            ...$existingYears,
        ]));
        sort($availableYears);

        $nationalCount = count(array_filter($holidays, fn (array $item): bool => $item['is_national']));
        $localCount = count($holidays) - $nationalCount;

        return Inertia::render('holidays/index', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'name' => $satker->name,
            ],
            'year' => $year,
            'availableYears' => $availableYears,
            'holidays' => $holidays,
            'stats' => [
                'total' => count($holidays),
                'national' => $nationalCount,
                'local' => $localCount,
            ],
            'officeStatus' => $workingDayService->getOfficeStatus($satker),
        ]);
    }

    public function store(HolidayRequest $request): RedirectResponse
    {
        $actor = $this->authorizeAdmin($request);
        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        $validated = $request->validated();

        $holiday = SatkerContext::forSatker($satker->id, function () use ($satker, $validated, $actor): Holiday {
            return Holiday::query()->create([
                'satker_id' => $satker->id,
                'holiday_date' => $validated['holiday_date'],
                'name' => $validated['name'],
                'is_national' => (bool) $validated['is_national'],
                'description' => $validated['description'] ?? null,
                'created_by' => $actor->id,
            ]);
        });

        AuditLogger::record(
            $request,
            $actor,
            'CREATE_HOLIDAY',
            'holidays',
            $holiday->id,
            $satker->id,
            [
                'holiday_date' => $holiday->holiday_date->toDateString(),
                'name' => $holiday->name,
                'is_national' => $holiday->is_national,
            ],
        );

        $year = Carbon::parse($validated['holiday_date'])->year;

        return to_route('holidays.index', ['year' => $year])
            ->with('success', "Hari libur \"{$holiday->name}\" ({$holiday->holiday_date->format('d/m/Y')}) berhasil ditambahkan.");
    }

    public function update(HolidayRequest $request, Holiday $holiday): RedirectResponse
    {
        $actor = $this->authorizeAdmin($request);
        $this->ensureHolidayOwnership($actor, $holiday);

        $validated = $request->validated();
        $before = [
            'holiday_date' => $holiday->holiday_date->toDateString(),
            'name' => $holiday->name,
            'is_national' => $holiday->is_national,
            'description' => $holiday->description,
        ];

        $holiday->update([
            'holiday_date' => $validated['holiday_date'],
            'name' => $validated['name'],
            'is_national' => (bool) $validated['is_national'],
            'description' => $validated['description'] ?? null,
        ]);

        AuditLogger::record(
            $request,
            $actor,
            'UPDATE_HOLIDAY',
            'holidays',
            $holiday->id,
            $holiday->satker_id,
            [
                'before' => $before,
                'after' => [
                    'holiday_date' => $holiday->holiday_date->toDateString(),
                    'name' => $holiday->name,
                    'is_national' => $holiday->is_national,
                    'description' => $holiday->description,
                ],
            ],
        );

        $year = Carbon::parse($validated['holiday_date'])->year;

        return to_route('holidays.index', ['year' => $year])
            ->with('success', "Hari libur \"{$holiday->name}\" berhasil diperbarui.");
    }

    public function destroy(Request $request, Holiday $holiday): RedirectResponse
    {
        $actor = $this->authorizeAdmin($request);
        $this->ensureHolidayOwnership($actor, $holiday);

        $deletedId = $holiday->id;
        $satkerId = $holiday->satker_id;
        $name = $holiday->name;
        $dateStr = $holiday->holiday_date->toDateString();
        $year = $holiday->holiday_date->year;

        $holiday->delete();

        AuditLogger::record(
            $request,
            $actor,
            'DELETE_HOLIDAY',
            'holidays',
            $deletedId,
            $satkerId,
            [
                'holiday_date' => $dateStr,
                'name' => $name,
            ],
        );

        return to_route('holidays.index', ['year' => $year])
            ->with('success', "Hari libur \"{$name}\" berhasil dihapus.");
    }

    public function loadPresets(Request $request): RedirectResponse
    {
        $actor = $this->authorizeAdmin($request);
        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        $validated = $request->validate([
            'year' => ['required', 'integer', 'min:2020', 'max:2050'],
        ]);

        $year = (int) $validated['year'];
        $presets = IndonesianHolidayPresets::forYear($year);

        $created = 0;
        $skipped = 0;

        SatkerContext::forSatker($satker->id, function () use ($satker, $presets, $actor, &$created, &$skipped): void {
            foreach ($presets as $item) {
                $exists = Holiday::withoutGlobalScope(SatkerScope::class)
                    ->where('satker_id', $satker->id)
                    ->whereDate('holiday_date', $item['date'])
                    ->exists();

                if ($exists) {
                    $skipped++;

                    continue;
                }

                Holiday::query()->create([
                    'satker_id' => $satker->id,
                    'holiday_date' => $item['date'],
                    'name' => $item['name'],
                    'is_national' => $item['is_national'],
                    'description' => $item['description'],
                    'created_by' => $actor->id,
                ]);
                $created++;
            }
        });

        WorkingDayService::clearCache($satker->id);

        AuditLogger::record(
            $request,
            $actor,
            'IMPORT_HOLIDAY_PRESETS',
            'holidays',
            null,
            $satker->id,
            [
                'year' => $year,
                'created' => $created,
                'skipped' => $skipped,
            ],
        );

        $message = $created > 0
            ? "Berhasil memuat {$created} hari libur nasional tahun {$year}".($skipped > 0 ? " ({$skipped} tanggal sudah terdaftar sebelumnya)." : '.')
            : "Semua {$skipped} hari libur nasional tahun {$year} sudah terdaftar sebelumnya.";

        return to_route('holidays.index', ['year' => $year])->with('success', $message);
    }

    private function authorizeAdmin(Request $request): User
    {
        $actor = $request->user();
        abort_unless(
            $actor instanceof User && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            403,
        );

        return $actor;
    }

    private function ensureHolidayOwnership(User $actor, Holiday $holiday): void
    {
        if ($actor->hasRole(RoleEnum::SUPER_ADMIN)) {
            return;
        }

        abort_unless($holiday->satker_id === $actor->satker_id, 403);
    }

    private function resolveEditableSatker(): ?Satker
    {
        return SatkerContext::current() ?? SatkerContext::primarySatker();
    }
}
