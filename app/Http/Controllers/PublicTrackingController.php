<?php

namespace App\Http\Controllers;

use App\Enums\RequestStatusEnum;
use App\Http\Requests\Public\TrackingLookupRequest;
use App\Http\Requests\Public\TrackingRevisionRequest;
use App\Models\RequestTrackingLog;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Services\ServiceRequestService;
use App\Support\StoredFileDownloader;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicTrackingController extends Controller
{
    public function index(
        Request $request,
        Satker $satker,
        ServiceRequestService $serviceRequestService,
    ): Response|RedirectResponse {
        abort_unless($satker->is_active, 404);

        $sessionKey = $this->trackingSessionKey($satker);

        if ($request->boolean('reset')) {
            $request->session()->forget($sessionKey);

            return to_route('public.tracking.index', $satker);
        }

        $prefillTicket = trim((string) $request->query('ticket_number', ''));
        $trackedRequest = null;

        /** @var array{ticket_number?: string, tracking_pin?: string}|null $verifiedSession */
        $verifiedSession = $request->session()->get($sessionKey);

        if (
            is_array($verifiedSession)
            && isset($verifiedSession['ticket_number'], $verifiedSession['tracking_pin'])
            && ($prefillTicket === '' || strtoupper($prefillTicket) === $verifiedSession['ticket_number'])
        ) {
            $found = $serviceRequestService->findByTicketAndPin(
                $satker,
                $verifiedSession['ticket_number'],
                $verifiedSession['tracking_pin'],
            );

            if ($found instanceof ServiceRequest) {
                $trackedRequest = $this->formatPublicTrackingData($satker, $found);
            } else {
                $request->session()->forget($sessionKey);
            }
        }

        return Inertia::render('public/tracking', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'slug' => $satker->slug,
                'name' => $satker->name,
                'address' => $satker->address,
                'phone' => $satker->phone,
                'email' => $satker->email,
                'logo_url' => $satker->logo_url,
            ],
            'prefillTicketNumber' => $prefillTicket !== ''
                ? strtoupper($prefillTicket)
                : ($verifiedSession['ticket_number'] ?? ''),
            'trackedRequest' => $trackedRequest,
            'statusStages' => array_map(
                fn (RequestStatusEnum $status): array => [
                    'value' => $status->value,
                    'label' => $status->label(),
                ],
                RequestStatusEnum::cases(),
            ),
        ]);
    }

    public function lookup(
        TrackingLookupRequest $request,
        Satker $satker,
        ServiceRequestService $serviceRequestService,
    ): RedirectResponse {
        abort_unless($satker->is_active, 404);

        $ticketNumber = strtoupper(trim((string) $request->validated('ticket_number')));
        $trackingPin = trim((string) $request->validated('tracking_pin'));

        $found = $serviceRequestService->findByTicketAndPin($satker, $ticketNumber, $trackingPin);
        $sessionKey = $this->trackingSessionKey($satker);

        if (! $found instanceof ServiceRequest) {
            $request->session()->forget($sessionKey);

            return to_route('public.tracking.index', $satker)
                ->withInput(['ticket_number' => $ticketNumber])
                ->withErrors([
                    'ticket_number' => 'Nomor tiket atau PIN lacak tidak cocok pada satker ini.',
                ]);
        }

        $request->session()->put($sessionKey, [
            'ticket_number' => $found->ticket_number,
            'tracking_pin' => $found->tracking_pin,
        ]);

        return to_route('public.tracking.index', $satker);
    }

    public function submitRevision(
        TrackingRevisionRequest $request,
        Satker $satker,
        ServiceRequestService $serviceRequestService,
    ): RedirectResponse {
        abort_unless($satker->is_active, 404);

        $ticketNumber = strtoupper(trim((string) $request->validated('ticket_number')));
        $trackingPin = trim((string) $request->validated('tracking_pin'));

        $found = $serviceRequestService->findByTicketAndPin($satker, $ticketNumber, $trackingPin);

        if (! $found instanceof ServiceRequest) {
            return back()->withErrors([
                'ticket_number' => 'Verifikasi nomor tiket dan PIN lacak gagal.',
            ]);
        }

        $serviceRequestService->submitVisitorRevision(
            $found,
            (string) ($request->validated('revision_note') ?? ''),
            $request->file('attachment'),
            $request,
        );

        $request->session()->put($this->trackingSessionKey($satker), [
            'ticket_number' => $found->ticket_number,
            'tracking_pin' => $found->tracking_pin,
        ]);

        return to_route('public.tracking.index', $satker)
            ->with('success', 'Dokumen/catatan perbaikan berhasil dikirim dan kembali masuk tahap verifikasi berkas.');
    }

    public function downloadResult(
        Request $request,
        Satker $satker,
        ServiceRequestService $serviceRequestService,
    ): StreamedResponse|RedirectResponse {
        abort_unless($satker->is_active, 404);

        /** @var array{ticket_number?: string, tracking_pin?: string}|null $verifiedSession */
        $verifiedSession = $request->session()->get($this->trackingSessionKey($satker));

        $ticketNumber = trim((string) $request->query('ticket_number', $verifiedSession['ticket_number'] ?? ''));
        $trackingPin = trim((string) $request->query('tracking_pin', $verifiedSession['tracking_pin'] ?? ''));

        $found = $serviceRequestService->findByTicketAndPin($satker, $ticketNumber, $trackingPin);

        abort_unless(
            $found instanceof ServiceRequest
                && $found->current_status === RequestStatusEnum::SELESAI
                && is_string($found->result_file_url)
                && $found->result_file_url !== '',
            404,
            'Dokumen hasil layanan belum tersedia.',
        );

        $extension = pathinfo($found->result_file_url, PATHINFO_EXTENSION);
        $filename = $extension !== ''
            ? "hasil-{$found->ticket_number}.{$extension}"
            : "hasil-{$found->ticket_number}";

        return StoredFileDownloader::download($found->result_file_url, $filename);
    }

    private function trackingSessionKey(Satker $satker): string
    {
        return "tracking_verified.{$satker->id}";
    }

    /**
     * Format strictly sanitized payload for public tracking view (excluding internal_note and staff accounts).
     *
     * @return array<string, mixed>
     */
    private function formatPublicTrackingData(Satker $satker, ServiceRequest $ticket): array
    {
        $visibleLogs = $ticket->trackingLogs()
            ->where('is_visible_to_visitor', true)
            ->orderBy('id')
            ->get(['id', 'status_from', 'status_to', 'public_note', 'created_at'])
            ->map(fn (RequestTrackingLog $log): array => [
                'id' => $log->id,
                'status_from' => $log->status_from?->value,
                'status_to' => $log->status_to->value,
                'status_to_label' => $log->status_to->label(),
                'public_note' => $log->public_note,
                'internal_note' => null,
                'is_visible_to_visitor' => true,
                'created_at' => $log->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        $downloadResultUrl = $ticket->current_status === RequestStatusEnum::SELESAI
            && is_string($ticket->result_file_url)
            && $ticket->result_file_url !== ''
                ? route('public.tracking.download', $satker)
                : null;

        return [
            'id' => $ticket->id,
            'ticket_number' => $ticket->ticket_number,
            'tracking_pin' => $ticket->tracking_pin,
            'channel' => $ticket->channel->value,
            'subject' => $ticket->subject,
            'description' => $ticket->description,
            'attachment_url' => $ticket->attachment_url,
            'current_status' => $ticket->current_status->value,
            'current_status_label' => $ticket->current_status->label(),
            'due_date' => $ticket->due_date?->format('Y-m-d'),
            'result_file_url' => $ticket->result_file_url,
            'download_result_url' => $downloadResultUrl,
            'completed_at' => $ticket->completed_at?->toIso8601String(),
            'created_at' => $ticket->created_at?->toIso8601String(),
            'sla' => $ticket->slaIndicator(),
            'visitor_name' => $ticket->visitor?->full_name,
            'service_type' => $ticket->serviceType ? [
                'id' => $ticket->serviceType->id,
                'name' => $ticket->serviceType->name,
                'sla_days' => $ticket->serviceType->sla_days,
            ] : null,
            'assigned_unit' => $ticket->assignedUnit ? [
                'id' => $ticket->assignedUnit->id,
                'code' => $ticket->assignedUnit->code,
                'name' => $ticket->assignedUnit->name,
            ] : null,
            'logs' => $visibleLogs,
        ];
    }
}
