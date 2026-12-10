<?php

namespace App\Mail;

use App\Enums\WaTemplateTypeEnum;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Services\MessageTemplateService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ServiceRequestStatusUpdatedMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $renderedSubject = '';

    public string $renderedBody = '';

    public string $visibleNote = '';

    public function __construct(
        public ServiceRequest $serviceRequest,
        public string $trackingUrl,
        public string $publicNote = '',
        public bool $isVisible = true,
    ) {
        $this->serviceRequest->loadMissing(['satker', 'visitor', 'serviceType']);

        /** @var Satker $satker */
        $satker = $this->serviceRequest->satker;
        $visitor = $this->serviceRequest->visitor;
        $appName = filled($satker->app_name)
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');

        $this->visibleNote = $this->isVisible ? trim($this->publicNote) : '';
        $statusLabel = $this->serviceRequest->current_status->label();

        /** @var MessageTemplateService $templateService */
        $templateService = app(MessageTemplateService::class);
        $rendered = $templateService->renderEmail(
            $satker,
            WaTemplateTypeEnum::UPDATE_STATUS->value,
            [
                'app_name' => $appName,
                'satker_code' => $satker->code,
                'satker_name' => $satker->name,
                'visitor_name' => $visitor->full_name ?? 'Pemohon',
                'ticket_number' => $this->serviceRequest->ticket_number,
                'status_label' => $statusLabel,
                'public_note' => $this->visibleNote,
                'public_note_line' => $this->visibleNote !== '' ? "Catatan: {$this->visibleNote}\n\n" : '',
                'tracking_url' => $this->trackingUrl,
            ],
        );

        $this->renderedSubject = $rendered['subject'] !== ''
            ? $rendered['subject']
            : "[{$appName}] Pembaruan Status Tiket {$this->serviceRequest->ticket_number} — {$statusLabel}";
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
            view: 'mail.service-request-status-updated',
            with: [
                'serviceRequest' => $this->serviceRequest,
                'visitor' => $this->serviceRequest->visitor,
                'serviceType' => $this->serviceRequest->serviceType,
                'satker' => $this->serviceRequest->satker,
                'statusLabel' => $this->serviceRequest->current_status->label(),
                'visibleNote' => $this->visibleNote,
                'trackingUrl' => $this->trackingUrl,
                'customBody' => $this->renderedBody,
            ],
        );
    }
}
