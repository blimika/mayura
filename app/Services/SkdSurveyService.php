<?php

namespace App\Services;

use App\Enums\RequestStatusEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\SkdSurveyMail;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use App\Support\AuditLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

class SkdSurveyService
{
    public function __construct(
        private readonly WhatsAppService $whatsAppService,
        private readonly MessageTemplateService $messageTemplateService,
    ) {}

    /**
     * Send SKD survey link via WhatsApp & Email for a completed Visit and flag it as SKD respondent.
     *
     * @return array{wa_log: WaNotificationLog|null, email_sent: bool, recipient_email: string|null}
     */
    public function sendForVisit(Visit $visit, User $actor, ?Request $request = null): array
    {
        if ($visit->status !== VisitStatusEnum::SELESAI) {
            throw ValidationException::withMessages([
                'visit' => ['Link Survei SKD hanya dapat dikirim untuk kunjungan yang berstatus SELESAI.'],
            ]);
        }

        $visit->loadMissing(['satker', 'visitor', 'serviceType']);

        /** @var Satker $satker */
        $satker = $visit->satker;
        $visitor = $visit->visitor;

        $skdUrl = $this->resolveSkdUrl($satker);
        $bpsWebsiteUrl = $this->resolveBpsWebsiteUrl($satker);

        if (! $visitor instanceof Visitor) {
            throw ValidationException::withMessages([
                'visit' => ['Data pengunjung untuk kunjungan ini tidak ditemukan.'],
            ]);
        }

        $serviceName = $visit->serviceType->name ?? $visit->visit_category->label();
        $serviceDateLabel = ($visit->checkout_at ?? $visit->checkin_at)->format('d/m/Y H:i').' WITA';

        $result = $this->dispatchNotifications(
            satker: $satker,
            visitor: $visitor,
            referenceCode: $visit->visit_code,
            sourceLabel: 'Kunjungan Langsung',
            serviceName: $serviceName,
            serviceDateLabel: $serviceDateLabel,
            skdUrl: $skdUrl,
            bpsWebsiteUrl: $bpsWebsiteUrl,
        );

        $waDelivered = $result['wa_log'] instanceof WaNotificationLog
            && $result['wa_log']->status !== WaLogStatusEnum::FAILED;

        if ($waDelivered || $result['email_sent']) {
            $visit->update([
                'is_skd_respondent' => true,
                'skd_sent_at' => now(),
                'skd_sent_count' => $visit->skd_sent_count + 1,
                'skd_flagged_by' => $visit->skd_flagged_by ?? $actor->id,
            ]);
        }

        AuditLogger::record(
            $request,
            $actor,
            'SEND_SKD_SURVEY',
            'visits',
            $visit->id,
            $satker->id,
            [
                'visit_code' => $visit->visit_code,
                'skd_url' => $skdUrl,
                'wa_log_id' => $result['wa_log']?->id,
                'recipient_phone' => $result['wa_log']?->recipient_phone,
                'wa_status' => $result['wa_log']?->status->value,
                'recipient_email' => $result['recipient_email'],
                'email_sent' => $result['email_sent'],
            ],
        );

        return $result;
    }

    /**
     * Send SKD survey link via WhatsApp & Email for a completed ServiceRequest and flag it as SKD respondent.
     *
     * @return array{wa_log: WaNotificationLog|null, email_sent: bool, recipient_email: string|null}
     */
    public function sendForServiceRequest(ServiceRequest $serviceRequest, User $actor, ?Request $request = null): array
    {
        if ($serviceRequest->current_status !== RequestStatusEnum::SELESAI) {
            throw ValidationException::withMessages([
                'service_request' => ['Link Survei SKD hanya dapat dikirim untuk permintaan layanan yang berstatus SELESAI.'],
            ]);
        }

        $serviceRequest->loadMissing(['satker', 'visitor', 'serviceType']);

        /** @var Satker $satker */
        $satker = $serviceRequest->satker;
        $visitor = $serviceRequest->visitor;

        $skdUrl = $this->resolveSkdUrl($satker);
        $bpsWebsiteUrl = $this->resolveBpsWebsiteUrl($satker);

        if (! $visitor instanceof Visitor) {
            throw ValidationException::withMessages([
                'service_request' => ['Data pemohon untuk tiket layanan ini tidak ditemukan.'],
            ]);
        }

        $serviceName = $serviceRequest->serviceType->name ?? $serviceRequest->subject;
        $serviceDateLabel = ($serviceRequest->completed_at ?? $serviceRequest->created_at)?->format('d/m/Y H:i').' WITA';

        $result = $this->dispatchNotifications(
            satker: $satker,
            visitor: $visitor,
            referenceCode: $serviceRequest->ticket_number,
            sourceLabel: 'Tiket Layanan',
            serviceName: $serviceName,
            serviceDateLabel: $serviceDateLabel ?: now()->format('d/m/Y H:i').' WITA',
            skdUrl: $skdUrl,
            bpsWebsiteUrl: $bpsWebsiteUrl,
        );

        $waDelivered = $result['wa_log'] instanceof WaNotificationLog
            && $result['wa_log']->status !== WaLogStatusEnum::FAILED;

        if ($waDelivered || $result['email_sent']) {
            $serviceRequest->update([
                'is_skd_respondent' => true,
                'skd_sent_at' => now(),
                'skd_sent_count' => $serviceRequest->skd_sent_count + 1,
                'skd_flagged_by' => $serviceRequest->skd_flagged_by ?? $actor->id,
            ]);
        }

        AuditLogger::record(
            $request,
            $actor,
            'SEND_SKD_SURVEY',
            'service_requests',
            $serviceRequest->id,
            $satker->id,
            [
                'ticket_number' => $serviceRequest->ticket_number,
                'skd_url' => $skdUrl,
                'wa_log_id' => $result['wa_log']?->id,
                'recipient_phone' => $result['wa_log']?->recipient_phone,
                'wa_status' => $result['wa_log']?->status->value,
                'recipient_email' => $result['recipient_email'],
                'email_sent' => $result['email_sent'],
            ],
        );

        return $result;
    }

    /**
     * Randomly pick eligible completed Visits and/or ServiceRequests that have not been flagged as SKD respondents yet.
     *
     * @return list<array<string, mixed>>
     */
    public function pickRandomCandidates(
        int $count,
        string $source = 'ALL',
        string $dateFrom = '',
        string $dateTo = '',
    ): array {
        $limit = max(1, min(30, $count));
        $candidates = collect();

        if ($source === 'ALL' || $source === 'VISIT') {
            $visits = Visit::query()
                ->with([
                    'satker:id,code,name',
                    'visitor:id,full_name,phone_wa,email,institution_name',
                    'serviceType:id,name',
                ])
                ->where('status', VisitStatusEnum::SELESAI->value)
                ->where('is_skd_respondent', false)
                ->whereHas('visitor', function (Builder $q): void {
                    $q->where(function (Builder $sub): void {
                        $sub->where('phone_wa', '!=', '')
                            ->orWhereNotNull('email');
                    });
                })
                ->when($dateFrom !== '', fn (Builder $q) => $q->whereDate('checkin_at', '>=', $dateFrom))
                ->when($dateTo !== '', fn (Builder $q) => $q->whereDate('checkin_at', '<=', $dateTo))
                ->inRandomOrder()
                ->limit($limit)
                ->get();

            foreach ($visits as $visit) {
                $candidates->push([
                    'source' => 'VISIT',
                    'source_label' => 'Kunjungan Langsung',
                    'id' => $visit->id,
                    'reference_code' => $visit->visit_code,
                    'visitor_name' => $visit->visitor->full_name ?? '-',
                    'institution_name' => $visit->visitor->institution_name,
                    'phone_wa' => $visit->visitor->phone_wa ?? '',
                    'email' => $visit->visitor->email,
                    'service_name' => $visit->serviceType->name ?? $visit->visit_category->label(),
                    'completed_at' => ($visit->checkout_at ?? $visit->checkin_at)->toIso8601String(),
                    'satker_name' => $visit->satker->name ?? null,
                ]);
            }
        }

        if ($source === 'ALL' || $source === 'SERVICE_REQUEST') {
            $requests = ServiceRequest::query()
                ->with([
                    'satker:id,code,name',
                    'visitor:id,full_name,phone_wa,email,institution_name',
                    'serviceType:id,name',
                ])
                ->where('current_status', RequestStatusEnum::SELESAI->value)
                ->where('is_skd_respondent', false)
                ->whereHas('visitor', function (Builder $q): void {
                    $q->where(function (Builder $sub): void {
                        $sub->where('phone_wa', '!=', '')
                            ->orWhereNotNull('email');
                    });
                })
                ->when($dateFrom !== '', fn (Builder $q) => $q->whereDate('completed_at', '>=', $dateFrom))
                ->when($dateTo !== '', fn (Builder $q) => $q->whereDate('completed_at', '<=', $dateTo))
                ->inRandomOrder()
                ->limit($limit)
                ->get();

            foreach ($requests as $item) {
                $candidates->push([
                    'source' => 'SERVICE_REQUEST',
                    'source_label' => 'Tiket Layanan',
                    'id' => $item->id,
                    'reference_code' => $item->ticket_number,
                    'visitor_name' => $item->visitor->full_name ?? '-',
                    'institution_name' => $item->visitor->institution_name,
                    'phone_wa' => $item->visitor->phone_wa ?? '',
                    'email' => $item->visitor->email,
                    'service_name' => $item->serviceType->name ?? $item->subject,
                    'completed_at' => ($item->completed_at ?? $item->created_at)?->toIso8601String(),
                    'satker_name' => $item->satker->name ?? null,
                ]);
            }
        }

        return $candidates
            ->shuffle()
            ->take($limit)
            ->values()
            ->all();
    }

    /**
     * @return array{wa_log: WaNotificationLog|null, email_sent: bool, recipient_email: string|null}
     */
    private function dispatchNotifications(
        Satker $satker,
        Visitor $visitor,
        string $referenceCode,
        string $sourceLabel,
        string $serviceName,
        string $serviceDateLabel,
        string $skdUrl,
        ?string $bpsWebsiteUrl,
    ): array {
        $hasPhone = filled($visitor->phone_wa);
        $hasEmail = filled($visitor->email);

        if (! $hasPhone && ! $hasEmail) {
            throw ValidationException::withMessages([
                'skd' => ['Pengunjung tidak memiliki nomor WhatsApp maupun alamat email yang dapat dihubungi.'],
            ]);
        }

        $appName = filled($satker->app_name)
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');

        $bpsWebsiteLine = $bpsWebsiteUrl !== null
            ? "\nWebsite Resmi BPS: {$bpsWebsiteUrl}\n"
            : '';

        $log = null;
        if ($hasPhone) {
            $messageBody = $this->messageTemplateService->renderWhatsApp(
                $satker,
                WaTemplateTypeEnum::SURVEI_SKD,
                [
                    'app_name' => $appName,
                    'satker_code' => $satker->code,
                    'satker_name' => $satker->name,
                    'visitor_name' => $visitor->full_name,
                    'reference_code' => $referenceCode,
                    'source_label' => $sourceLabel,
                    'service_name' => $serviceName,
                    'skd_url' => $skdUrl,
                    'bps_website_url' => (string) ($bpsWebsiteUrl ?? ''),
                    'bps_website_line' => $bpsWebsiteLine,
                ],
            );

            $log = $this->whatsAppService->dispatch(
                $satker,
                $visitor->phone_wa,
                WaTemplateTypeEnum::SURVEI_SKD,
                $messageBody,
            );
        }

        $emailSent = false;
        $recipientEmail = $hasEmail ? (string) $visitor->email : null;
        if ($recipientEmail !== null) {
            try {
                Mail::to($recipientEmail)->send(new SkdSurveyMail(
                    satker: $satker,
                    visitor: $visitor,
                    referenceCode: $referenceCode,
                    sourceLabel: $sourceLabel,
                    serviceName: $serviceName,
                    serviceDateLabel: $serviceDateLabel,
                    skdUrl: $skdUrl,
                    bpsWebsiteUrl: $bpsWebsiteUrl,
                ));
                $emailSent = true;
            } catch (Throwable $exception) {
                Log::warning('[MAYURA Mail] Gagal mengirim email link Survei Kebutuhan Data (SKD).', [
                    'reference_code' => $referenceCode,
                    'source' => $sourceLabel,
                    'email' => $recipientEmail,
                    'error' => $exception->getMessage(),
                ]);
            }
        }

        return [
            'wa_log' => $log,
            'email_sent' => $emailSent,
            'recipient_email' => $recipientEmail,
        ];
    }

    private function resolveSkdUrl(Satker $satker): string
    {
        $url = trim((string) ($satker->skd_survey_url ?? ''));
        if ($url === '') {
            throw ValidationException::withMessages([
                'skd_survey_url' => ['Link Survei SKD belum diatur. Silakan isi Link Survei SKD di menu Master Data → Settings terlebih dahulu.'],
            ]);
        }

        return $url;
    }

    private function resolveBpsWebsiteUrl(Satker $satker): ?string
    {
        $url = trim((string) ($satker->bps_website_url ?? ''));

        return $url !== '' ? $url : null;
    }
}
