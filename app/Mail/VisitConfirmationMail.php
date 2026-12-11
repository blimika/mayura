<?php

namespace App\Mail;

use App\Enums\WaTemplateTypeEnum;
use App\Models\Satker;
use App\Models\Visit;
use App\Services\MessageTemplateService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class VisitConfirmationMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $renderedSubject = '';

    public string $renderedBody = '';

    public string $targetLabel = '';

    public string $serviceName = '';

    public string $queueLabel = '';

    public function __construct(
        public Visit $visit,
    ) {
        $this->visit->loadMissing(['satker', 'visitor', 'serviceType', 'targetUnit', 'targetEmployee']);

        /** @var Satker $satker */
        $satker = $this->visit->satker;
        $visitor = $this->visit->visitor;
        $appName = filled($satker->app_name)
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');

        $this->queueLabel = filled($this->visit->queue_number)
            ? (string) $this->visit->queue_number
            : $this->visit->visit_code;
        $this->serviceName = $this->visit->serviceType->name ?? $this->visit->visit_category->label();
        $this->targetLabel = $this->visit->targetEmployee->full_name
            ?? $this->visit->targetUnit->name
            ?? $this->visit->visit_category->label();

        /** @var MessageTemplateService $templateService */
        $templateService = app(MessageTemplateService::class);
        $rendered = $templateService->renderEmail(
            $satker,
            WaTemplateTypeEnum::KUNJUNGAN_BARU->value,
            [
                'app_name' => $appName,
                'satker_code' => $satker->code,
                'satker_name' => $satker->name,
                'visitor_name' => $visitor->full_name ?? 'Pengunjung',
                'queue_number' => $this->queueLabel,
                'visit_code' => $this->visit->visit_code,
                'visit_category' => $this->visit->visit_category->label(),
                'service_name' => $this->serviceName,
                'target_label' => $this->targetLabel,
                'checkin_time' => $this->visit->checkin_at->format('d/m/Y H:i'),
                'purpose' => $this->visit->purpose_detail ?: '-',
            ],
        );

        $this->renderedSubject = $rendered['subject'] !== ''
            ? $rendered['subject']
            : "[{$appName}] Bukti Kunjungan Langsung — {$this->queueLabel}";
        $this->renderedBody = $rendered['body'];
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->renderedSubject,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'mail.visit-confirmation',
            with: [
                'visit' => $this->visit,
                'visitor' => $this->visit->visitor,
                'satker' => $this->visit->satker,
                'queueLabel' => $this->queueLabel,
                'serviceName' => $this->serviceName,
                'targetLabel' => $this->targetLabel,
                'customBody' => $this->renderedBody,
            ],
        );
    }
}
