<?php

namespace App\Http\Controllers;

use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitCategoryEnum;
use App\Exports\TabularReportExport;
use App\Models\User;
use App\Services\ReportExportService;
use App\Support\PdfFooterStamper;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReportController extends Controller
{
    public function index(Request $request, ReportExportService $reportExportService): Response
    {
        /** @var User $actor */
        $actor = $request->user();
        abort_unless(
            $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value, RoleEnum::VIEWER->value])
                && $actor->can('reports.export'),
            403,
        );

        $filters = $this->extractFilters($request);

        $visitRows = Collection::make($reportExportService->getVisitsRows($filters));
        $requestRows = Collection::make($reportExportService->getServiceRequestsRows($filters));
        $feedbackRows = Collection::make($reportExportService->getFeedbacksRows($filters));

        $onTimeCount = $requestRows->where('sla_compliance', 'Tepat Waktu')->count();
        $completedCount = $requestRows->whereIn('sla_compliance', ['Tepat Waktu', 'Terlambat'])->count();
        $avgRating = $feedbackRows->isNotEmpty()
            ? round((float) $feedbackRows->avg('rating'), 1)
            : 0.0;

        return Inertia::render('reports/index', [
            'filters' => $filters,
            'summary' => [
                'visitsCount' => $visitRows->count(),
                'requestsCount' => $requestRows->count(),
                'slaOnTimeRate' => $completedCount > 0 ? round(($onTimeCount / $completedCount) * 100, 1) : null,
                'feedbacksCount' => $feedbackRows->count(),
                'avgFeedbackRating' => $avgRating,
            ],
            'previews' => [
                'visits' => $visitRows->take(10)->values()->all(),
                'requests' => $requestRows->take(10)->values()->all(),
                'feedbacks' => $feedbackRows->take(10)->values()->all(),
            ],
            'visitCategories' => array_map(
                fn (VisitCategoryEnum $cat): array => [
                    'value' => $cat->value,
                    'label' => $cat->label(),
                ],
                VisitCategoryEnum::cases(),
            ),
            'requestStatuses' => array_map(
                fn (RequestStatusEnum $st): array => [
                    'value' => $st->value,
                    'label' => $st->label(),
                ],
                RequestStatusEnum::cases(),
            ),
        ]);
    }

    public function export(
        Request $request,
        ReportExportService $reportExportService,
    ): BinaryFileResponse|HttpResponse {
        /** @var User $actor */
        $actor = $request->user();
        abort_unless(
            $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value, RoleEnum::VIEWER->value])
                && $actor->can('reports.export'),
            403,
        );

        $validated = $request->validate([
            'type' => ['required', 'in:visits,requests,feedbacks'],
            'format' => ['required', 'in:xlsx,pdf'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date'],
            'visit_category' => ['nullable', 'string'],
            'request_status' => ['nullable', 'string'],
        ]);

        $filters = [
            'date_from' => (string) ($validated['date_from'] ?? ''),
            'date_to' => (string) ($validated['date_to'] ?? ''),
            'visit_category' => (string) ($validated['visit_category'] ?? ''),
            'request_status' => (string) ($validated['request_status'] ?? ''),
        ];

        $satker = $reportExportService->resolveHeaderSatker($actor);
        $satkerSuffix = $satker->code ?? 'GLOBAL';
        $timestamp = now()->format('Ymd-Hi');
        $type = (string) $validated['type'];
        $format = (string) $validated['format'];

        $config = match ($type) {
            'visits' => [
                'rows' => $reportExportService->getVisitsRows($filters),
                'headings' => ['Kode Kunjungan', 'Satker', 'Check-In', 'Check-Out', 'Nama Pengunjung', 'No. WA', 'Instansi', 'Kategori', 'Jenis Kunjungan', 'Layanan / Keperluan', 'Unit / Pegawai Tujuan', 'Status', 'Operator', 'Tindak Lanjut'],
                'sheet' => 'Rekap Buku Tamu',
                'pdf_view' => 'pdf.reports.visits-pdf',
                'filename' => "laporan-buku-tamu-{$satkerSuffix}-{$timestamp}",
                'orientation' => 'landscape',
            ],
            'requests' => [
                'rows' => $reportExportService->getServiceRequestsRows($filters),
                'headings' => ['Nomor Tiket', 'Satker', 'Tgl Pengajuan', 'Kanal', 'Pemohon', 'Jenis Layanan', 'Subjek', 'Unit', 'PIC', 'Target SLA', 'Selesai', 'Status', 'Kepatuhan SLA'],
                'sheet' => 'Rekap Layanan & SLA',
                'pdf_view' => 'pdf.reports.requests-pdf',
                'filename' => "laporan-layanan-sla-{$satkerSuffix}-{$timestamp}",
                'orientation' => 'landscape',
            ],
            default => [
                'rows' => $reportExportService->getFeedbacksRows($filters),
                'headings' => ['Tanggal Survei', 'Satker', 'Sumber', 'Kode Referensi', 'Nama Pengunjung', 'Layanan', 'Nilai Petugas (1-5)', 'Nilai Sarpras (1-5)', 'Rata-Rata (1-5)', 'Komentar / Saran'],
                'sheet' => 'Rekap Survei Kepuasan',
                'pdf_view' => 'pdf.reports.feedbacks-pdf',
                'filename' => "laporan-survei-kepuasan-{$satkerSuffix}-{$timestamp}",
                'orientation' => 'portrait',
            ],
        };

        if ($format === 'xlsx') {
            $exportRows = array_map(
                fn (array $row): array => array_values($row),
                $config['rows'],
            );

            return Excel::download(
                new TabularReportExport($exportRows, $config['headings'], $config['sheet']),
                "{$config['filename']}.xlsx",
            );
        }

        $pdf = Pdf::loadView($config['pdf_view'], [
            'satker' => $satker,
            'rows' => Collection::make($config['rows']),
            'filters' => $filters,
            'generatedAt' => now(),
            'generatedBy' => $actor->full_name,
        ])->setPaper('a4', $config['orientation']);

        PdfFooterStamper::stampPageNumbers($pdf);

        return $pdf->download("{$config['filename']}.pdf");
    }

    /**
     * @return array{date_from: string, date_to: string, visit_category: string, request_status: string}
     */
    private function extractFilters(Request $request): array
    {
        return [
            'date_from' => trim((string) $request->string('date_from', now()->startOfMonth()->toDateString())),
            'date_to' => trim((string) $request->string('date_to', now()->toDateString())),
            'visit_category' => trim((string) $request->string('visit_category')),
            'request_status' => trim((string) $request->string('request_status')),
        ];
    }
}
