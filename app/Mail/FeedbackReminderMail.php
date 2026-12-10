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

class FeedbackReminderMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $renderedSubject = '';

    public string $renderedBody = '';

    public string $serviceName = '';

    public function __construct(
        public Visit $visit,
        public string $surveyUrl,
    ) {
        $this->visit->loadMissing(['satker', 'visitor', 'serviceType']);

        /** @var Satker $satker */
        $satker = $this->visit->satker;
        $visitor = $this->visit->visitor;
        $appName = filled($satker->app_name)
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');

        $this->serviceName = $this->visit->serviceType->name ?? $this->visit->visit_category->label();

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
                'visit_code' => $this->visit->visit_code,
                'service_name' => $this->serviceName,
                'survey_url' => $this->surveyUrl,
            ],
        );

        $this->renderedSubject = $rendered['subject'] !== ''
            ? $rendered['subject']
            : "[{$appName}] Pengingat Survei Kepuasan Masyarakat — {$this->visit->visit_code}";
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
            view: 'mail.feedback-reminder',
            with: [
                'visit' => $this->visit,
                'visitor' => $this->visit->visitor,
                'satker' => $this->visit->satker,
                'serviceName' => $this->serviceName,
                'surveyUrl' => $this->surveyUrl,
                'customBody' => $this->renderedBody,
            ],
        );
    }
}
