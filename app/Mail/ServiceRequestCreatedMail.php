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

class ServiceRequestCreatedMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $renderedSubject = '';

    public string $renderedBody = '';

    public string $dueDateLabel = '-';

    public function __construct(
        public ServiceRequest $serviceRequest,
        public string $trackingUrl,
    ) {
        $this->serviceRequest->loadMissing(['satker', 'visitor', 'serviceType']);

        /** @var Satker $satker */
        $satker = $this->serviceRequest->satker;
        $visitor = $this->serviceRequest->visitor;
        $serviceType = $this->serviceRequest->serviceType;
        $appName = filled($satker->app_name)
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');

        $this->dueDateLabel = $this->serviceRequest->due_date?->format('d/m/Y') ?? '-';

        /** @var MessageTemplateService $templateService */
        $templateService = app(MessageTemplateService::class);
        $rendered = $templateService->renderEmail(
            $satker,
            WaTemplateTypeEnum::TIKET_BARU->value,
            [
                'app_name' => $appName,
                'satker_code' => $satker->code,
                'satker_name' => $satker->name,
                'visitor_name' => $visitor->full_name ?? 'Pemohon',
                'ticket_number' => $this->serviceRequest->ticket_number,
                'tracking_pin' => $this->serviceRequest->tracking_pin,
                'service_name' => $serviceType->name ?? 'Layanan PST',
                'subject' => $this->serviceRequest->subject,
                'due_date' => $this->dueDateLabel,
                'tracking_url' => $this->trackingUrl,
            ],
        );

        $this->renderedSubject = $rendered['subject'] !== ''
            ? $rendered['subject']
            : "[{$appName}] Tiket Permintaan Layanan {$this->serviceRequest->ticket_number}";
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
            view: 'mail.service-request-created',
            with: [
                'serviceRequest' => $this->serviceRequest,
                'visitor' => $this->serviceRequest->visitor,
                'serviceType' => $this->serviceRequest->serviceType,
                'satker' => $this->serviceRequest->satker,
                'dueDateLabel' => $this->dueDateLabel,
                'trackingUrl' => $this->trackingUrl,
                'customBody' => $this->renderedBody,
            ],
        );
    }
}
