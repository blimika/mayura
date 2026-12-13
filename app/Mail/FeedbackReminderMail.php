<?php

namespace App\Mail;

use App\Enums\WaTemplateTypeEnum;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\Visit;
use App\Services\MessageTemplateService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class FeedbackReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public ?Visit $visit = null;

    public ?ServiceRequest $serviceRequest = null;

    public string $renderedSubject = '';

    public string $renderedBody = '';

    public string $serviceName = '';

    public string $referenceCode = '';

    public string $referenceLabel = 'Kode Layanan';

    public string $dateLabel = 'Tanggal Layanan';

    public string $dateValue = '';

    public ?string $subjectLine = null;

    public function __construct(
        Visit|ServiceRequest $target,
        public string $surveyUrl,
    ) {
        if ($target instanceof Visit) {
            $this->visit = $target;
            $this->visit->loadMissing(['satker', 'visitor', 'serviceType']);

            /** @var Satker $satker */
            $satker = $this->visit->satker;
            $visitor = $this->visit->visitor;
            $this->referenceCode = $this->visit->visit_code;
            $this->referenceLabel = 'Kode Kunjungan';
            $this->serviceName = $this->visit->serviceType->name ?? $this->visit->visit_category->label();
            $this->dateLabel = 'Tanggal Kunjungan';
            $this->dateValue = $this->visit->checkin_at->format('d/m/Y H:i').' WITA';
            $this->subjectLine = $this->visit->purpose_detail;
        } else {
            $this->serviceRequest = $target;
            $this->serviceRequest->loadMissing(['satker', 'visitor', 'serviceType']);

            /** @var Satker $satker */
            $satker = $this->serviceRequest->satker;
            $visitor = $this->serviceRequest->visitor;
            $this->referenceCode = $this->serviceRequest->ticket_number;
            $this->referenceLabel = 'Nomor Tiket';
            $this->serviceName = $this->serviceRequest->serviceType->name ?? $this->serviceRequest->subject;
            $this->dateLabel = 'Tanggal Selesai';
            $this->dateValue = ($this->serviceRequest->completed_at ?? $this->serviceRequest->created_at ?? now())->format('d/m/Y H:i').' WITA';
            $this->subjectLine = $this->serviceRequest->subject;
        }

        $appName = filled($satker->app_name)
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');

        /** @var MessageTemplateService $templateService */
        $templateService = app(MessageTemplateService::class);
        $rendered = $templateService->renderEmail(
            $satker,
            WaTemplateTypeEnum::PENGINGAT_SURVEI->value,
            [
                'app_name' => $appName,
                'satker_code' => $satker->code,
                'satker_name' => $satker->name,
                'visitor_name' => $visitor->full_name ?? 'Pengunjung',
                'visit_code' => $this->referenceCode,
                'reference_code' => $this->referenceCode,
                'service_name' => $this->serviceName,
                'survey_url' => $this->surveyUrl,
            ],
        );

        $this->renderedSubject = $rendered['subject'] !== ''
            ? $rendered['subject']
            : "[{$appName}] Terima Kasih & Survei Kepuasan Masyarakat — {$this->referenceCode}";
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
        $satker = $this->visit instanceof Visit ? $this->visit->satker : $this->serviceRequest?->satker;
        $visitor = $this->visit instanceof Visit ? $this->visit->visitor : $this->serviceRequest?->visitor;

        return new Content(
            view: 'mail.feedback-reminder',
            with: [
                'visit' => $this->visit,
                'serviceRequest' => $this->serviceRequest,
                'visitor' => $visitor,
                'satker' => $satker,
                'referenceCode' => $this->referenceCode,
                'referenceLabel' => $this->referenceLabel,
                'serviceName' => $this->serviceName,
                'subjectLine' => $this->subjectLine,
                'dateLabel' => $this->dateLabel,
                'dateValue' => $this->dateValue,
                'surveyUrl' => $this->surveyUrl,
                'customBody' => $this->renderedBody,
            ],
        );
    }
}
