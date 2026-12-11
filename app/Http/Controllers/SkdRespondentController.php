<?php

namespace App\Http\Controllers;

use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Exports\TabularReportExport;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\User;
use App\Models\Visit;
use App\Services\SkdSurveyService;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class SkdRespondentController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $actor */
        $actor = $request->user();
        abort_unless($actor->can('visits.view') || $actor->can('service_requests.view'), 403);

        $search = trim((string) $request->string('search'));
        $source = strtoupper($request->string('source')->toString());
        if (! in_array($source, ['ALL', 'VISIT', 'SERVICE_REQUEST'], true)) {
            $source = 'ALL';
        }
        $dateFrom = $request->string('date_from')->toString();
        $dateTo = $request->string('date_to')->toString();

        $allItems = $this->collectRespondents($search, $source, $dateFrom, $dateTo);

        $perPage = 15;
        $page = max(1, (int) $request->integer('page', 1));
        $paginated = new LengthAwarePaginator(
            $allItems->forPage($page, $perPage)->values()->all(),
            $allItems->count(),
            $perPage,
            $page,
            [
                'path' => $request->url(),
                'query' => $request->query(),
            ],
        );

        $flaggedVisitsCount = Visit::query()->where('is_skd_respondent', true)->count();
        $flaggedRequestsCount = ServiceRequest::query()->where('is_skd_respondent', true)->count();
        $eligibleVisitsCount = Visit::query()
            ->where('status', VisitStatusEnum::SELESAI->value)
            ->where('is_skd_respondent', false)
            ->count();
        $eligibleRequestsCount = ServiceRequest::query()
            ->where('current_status', RequestStatusEnum::SELESAI->value)
            ->where('is_skd_respondent', false)
            ->count();

        $activeSatker = SatkerContext::current() ?? SatkerContext::primarySatker();
        $skdSurveyUrl = $activeSatker instanceof Satker ? trim((string) ($activeSatker->skd_survey_url ?? '')) : '';
        $bpsWebsiteUrl = $activeSatker instanceof Satker ? trim((string) ($activeSatker->bps_website_url ?? '')) : '';

        return Inertia::render('skd-respondents/index', [
            'respondents' => $paginated,
            'stats' => [
                'totalRespondents' => $flaggedVisitsCount + $flaggedRequestsCount,
                'fromVisits' => $flaggedVisitsCount,
                'fromRequests' => $flaggedRequestsCount,
                'eligibleUnflagged' => $eligibleVisitsCount + $eligibleRequestsCount,
            ],
            'filters' => [
                'search' => $search,
                'source' => $source,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
            ],
            'skdConfig' => [
                'configured' => $skdSurveyUrl !== '',
                'skd_survey_url' => $skdSurveyUrl !== '' ? $skdSurveyUrl : null,
                'bps_website_url' => $bpsWebsiteUrl !== '' ? $bpsWebsiteUrl : null,
            ],
            'can' => [
                'manage' => $actor->can('visits.update') || $actor->can('service_requests.update_status'),
                'configure_settings' => $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            ],
        ]);
    }

    public function randomCandidates(Request $request, SkdSurveyService $skdSurveyService): JsonResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        abort_unless($actor->can('visits.update') || $actor->can('service_requests.update_status'), 403);

        $count = max(1, min(30, (int) $request->integer('count', 5)));
        $source = strtoupper($request->string('source')->toString());
        if (! in_array($source, ['ALL', 'VISIT', 'SERVICE_REQUEST'], true)) {
            $source = 'ALL';
        }
        $dateFrom = $request->string('date_from')->toString();
        $dateTo = $request->string('date_to')->toString();

        $candidates = $skdSurveyService->pickRandomCandidates($count, $source, $dateFrom, $dateTo);

        return response()->json([
            'candidates' => $candidates,
        ]);
    }

    public function sendBatch(Request $request, SkdSurveyService $skdSurveyService): RedirectResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        abort_unless($actor->can('visits.update') || $actor->can('service_requests.update_status'), 403);

        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.source' => ['required', 'in:VISIT,SERVICE_REQUEST'],
            'items.*.id' => ['required', 'integer', 'min:1'],
        ], [
            'items.required' => 'Pilih minimal satu responden untuk dikirimi link SKD.',
            'items.min' => 'Pilih minimal satu responden untuk dikirimi link SKD.',
        ]);

        $sentCount = 0;
        $failedCount = 0;

        foreach ($validated['items'] as $entry) {
            $itemSource = (string) $entry['source'];
            $itemId = (int) $entry['id'];

            try {
                if ($itemSource === 'VISIT') {
                    $visit = Visit::query()->find($itemId);
                    if (! $visit instanceof Visit || ! $actor->can('update', $visit)) {
                        $failedCount++;

                        continue;
                    }
                    $result = $skdSurveyService->sendForVisit($visit, $actor, $request);
                } else {
                    $serviceRequest = ServiceRequest::query()->find($itemId);
                    if (! $serviceRequest instanceof ServiceRequest || ! $actor->can('sendSkd', $serviceRequest)) {
                        $failedCount++;

                        continue;
                    }
                    $result = $skdSurveyService->sendForServiceRequest($serviceRequest, $actor, $request);
                }

                $waSucceeded = $result['wa_log'] !== null && $result['wa_log']->status !== WaLogStatusEnum::FAILED;
                if ($waSucceeded || $result['email_sent']) {
                    $sentCount++;
                } else {
                    $failedCount++;
                }
            } catch (ValidationException $exception) {
                if ($sentCount === 0 && count($validated['items']) === 1) {
                    throw $exception;
                }
                if (isset($exception->errors()['skd_survey_url'])) {
                    throw $exception;
                }
                $failedCount++;
            }
        }

        if ($sentCount === 0) {
            return back()->with('error', 'Link Survei SKD gagal dikirim ke seluruh responden terpilih.');
        }

        $message = "Link Survei SKD berhasil dikirim ke {$sentCount} responden dan ditandai sebagai Responden SKD.";
        if ($failedCount > 0) {
            $message .= " ({$failedCount} gagal dikirim.)";
        }

        return back()->with('success', $message);
    }

    public function unflag(Request $request, string $source, int $id): RedirectResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        abort_unless($actor->can('visits.update') || $actor->can('service_requests.update_status'), 403);

        $normalizedSource = strtoupper($source);
        if ($normalizedSource === 'VISIT') {
            $visit = Visit::query()->findOrFail($id);
            $this->authorize('update', $visit);

            $visit->update([
                'is_skd_respondent' => false,
                'skd_sent_at' => null,
                'skd_sent_count' => 0,
                'skd_flagged_by' => null,
            ]);

            AuditLogger::record(
                $request,
                $actor,
                'UNFLAG_SKD_RESPONDENT',
                'visits',
                $visit->id,
                $visit->satker_id,
                ['visit_code' => $visit->visit_code],
            );

            return back()->with('success', "Flag Responden SKD untuk kunjungan {$visit->visit_code} berhasil dihapus.");
        }

        if ($normalizedSource === 'SERVICE_REQUEST') {
            $serviceRequest = ServiceRequest::query()->findOrFail($id);
            $this->authorize('sendSkd', $serviceRequest);

            $serviceRequest->update([
                'is_skd_respondent' => false,
                'skd_sent_at' => null,
                'skd_sent_count' => 0,
                'skd_flagged_by' => null,
            ]);

            AuditLogger::record(
                $request,
                $actor,
                'UNFLAG_SKD_RESPONDENT',
                'service_requests',
                $serviceRequest->id,
                $serviceRequest->satker_id,
                ['ticket_number' => $serviceRequest->ticket_number],
            );

            return back()->with('success', "Flag Responden SKD untuk tiket {$serviceRequest->ticket_number} berhasil dihapus.");
        }

        abort(404);
    }

    public function export(Request $request): BinaryFileResponse
    {
        /** @var User $actor */
        $actor = $request->user();
        abort_unless($actor->can('visits.view') || $actor->can('service_requests.view'), 403);

        $search = trim((string) $request->string('search'));
        $source = strtoupper($request->string('source')->toString());
        if (! in_array($source, ['ALL', 'VISIT', 'SERVICE_REQUEST'], true)) {
            $source = 'ALL';
        }
        $dateFrom = $request->string('date_from')->toString();
        $dateTo = $request->string('date_to')->toString();

        $items = $this->collectRespondents($search, $source, $dateFrom, $dateTo);

        $rows = $items->values()->map(fn (array $item, int $idx): array => [
            $idx + 1,
            $item['source_label'],
            $item['reference_code'],
            $item['visitor_name'],
            $item['institution_name'] ?? '-',
            $item['phone_wa'] ?: '-',
            $item['email'] ?? '-',
            $item['service_name'],
            $item['completed_at'] ? Carbon::parse($item['completed_at'])->format('d/m/Y H:i') : '-',
            $item['skd_sent_at'] ? Carbon::parse($item['skd_sent_at'])->format('d/m/Y H:i') : '-',
            $item['skd_sent_count'],
            $item['flagged_by_name'] ?? '-',
        ])->all();

        $headings = [
            'No',
            'Sumber Layanan',
            'Kode Referensi',
            'Nama Responden',
            'Instansi',
            'No. WhatsApp',
            'Email',
            'Jenis Layanan',
            'Waktu Layanan Selesai',
            'Terakhir Kirim SKD',
            'Jumlah Kirim',
            'Dipilih Oleh',
        ];

        $filename = 'responden-skd-'.now()->format('Ymd-His').'.xlsx';

        return Excel::download(
            new TabularReportExport($rows, $headings, 'Responden SKD'),
            $filename,
        );
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function collectRespondents(
        string $search,
        string $source,
        string $dateFrom,
        string $dateTo,
    ): Collection {
        $items = collect();

        if ($source === 'ALL' || $source === 'VISIT') {
            $visits = Visit::query()
                ->with([
                    'satker:id,code,name',
                    'visitor:id,full_name,phone_wa,email,institution_name',
                    'serviceType:id,name',
                    'skdFlagger:id,full_name',
                ])
                ->where('is_skd_respondent', true)
                ->when($search !== '', function (Builder $query) use ($search): void {
                    $query->where(function (Builder $sub) use ($search): void {
                        $sub->where('visit_code', 'like', "%{$search}%")
                            ->orWhereHas('visitor', function (Builder $vq) use ($search): void {
                                $vq->where('full_name', 'like', "%{$search}%")
                                    ->orWhere('phone_wa', 'like', "%{$search}%")
                                    ->orWhere('email', 'like', "%{$search}%")
                                    ->orWhere('institution_name', 'like', "%{$search}%");
                            });
                    });
                })
                ->when($dateFrom !== '', fn (Builder $q) => $q->whereDate('skd_sent_at', '>=', $dateFrom))
                ->when($dateTo !== '', fn (Builder $q) => $q->whereDate('skd_sent_at', '<=', $dateTo))
                ->orderByDesc('skd_sent_at')
                ->orderByDesc('id')
                ->get();

            foreach ($visits as $visit) {
                $items->push([
                    'key' => "VISIT-{$visit->id}",
                    'source' => 'VISIT',
                    'source_label' => 'Kunjungan Langsung',
                    'id' => $visit->id,
                    'reference_code' => $visit->visit_code,
                    'visitor_id' => $visit->visitor_id,
                    'visitor_name' => $visit->visitor->full_name ?? '-',
                    'institution_name' => $visit->visitor->institution_name,
                    'phone_wa' => $visit->visitor->phone_wa ?? '',
                    'email' => $visit->visitor->email,
                    'service_name' => $visit->serviceType->name ?? $visit->visit_category->label(),
                    'completed_at' => ($visit->checkout_at ?? $visit->checkin_at)->toIso8601String(),
                    'skd_sent_at' => $visit->skd_sent_at?->toIso8601String(),
                    'skd_sent_count' => $visit->skd_sent_count,
                    'flagged_by_name' => $visit->skdFlagger?->full_name,
                    'satker' => $visit->satker ? [
                        'id' => $visit->satker->id,
                        'code' => $visit->satker->code,
                        'name' => $visit->satker->name,
                    ] : null,
                ]);
            }
        }

        if ($source === 'ALL' || $source === 'SERVICE_REQUEST') {
            $requests = ServiceRequest::query()
                ->with([
                    'satker:id,code,name',
                    'visitor:id,full_name,phone_wa,email,institution_name',
                    'serviceType:id,name',
                    'skdFlagger:id,full_name',
                ])
                ->where('is_skd_respondent', true)
                ->when($search !== '', function (Builder $query) use ($search): void {
                    $query->where(function (Builder $sub) use ($search): void {
                        $sub->where('ticket_number', 'like', "%{$search}%")
                            ->orWhere('subject', 'like', "%{$search}%")
                            ->orWhereHas('visitor', function (Builder $vq) use ($search): void {
                                $vq->where('full_name', 'like', "%{$search}%")
                                    ->orWhere('phone_wa', 'like', "%{$search}%")
                                    ->orWhere('email', 'like', "%{$search}%")
                                    ->orWhere('institution_name', 'like', "%{$search}%");
                            });
                    });
                })
                ->when($dateFrom !== '', fn (Builder $q) => $q->whereDate('skd_sent_at', '>=', $dateFrom))
                ->when($dateTo !== '', fn (Builder $q) => $q->whereDate('skd_sent_at', '<=', $dateTo))
                ->orderByDesc('skd_sent_at')
                ->orderByDesc('id')
                ->get();

            foreach ($requests as $item) {
                $items->push([
                    'key' => "SERVICE_REQUEST-{$item->id}",
                    'source' => 'SERVICE_REQUEST',
                    'source_label' => 'Tiket Layanan',
                    'id' => $item->id,
                    'reference_code' => $item->ticket_number,
                    'visitor_id' => $item->visitor_id,
                    'visitor_name' => $item->visitor->full_name ?? '-',
                    'institution_name' => $item->visitor->institution_name,
                    'phone_wa' => $item->visitor->phone_wa ?? '',
                    'email' => $item->visitor->email,
                    'service_name' => $item->serviceType->name ?? $item->subject,
                    'completed_at' => ($item->completed_at ?? $item->created_at)?->toIso8601String(),
                    'skd_sent_at' => $item->skd_sent_at?->toIso8601String(),
                    'skd_sent_count' => $item->skd_sent_count,
                    'flagged_by_name' => $item->skdFlagger?->full_name,
                    'satker' => $item->satker ? [
                        'id' => $item->satker->id,
                        'code' => $item->satker->code,
                        'name' => $item->satker->name,
                    ] : null,
                ]);
            }
        }

        return $items->sortByDesc(fn (array $row): string => (string) ($row['skd_sent_at'] ?? ''))->values();
    }
}
