<?php

namespace App\Mail;

use App\Enums\WaTemplateTypeEnum;
use App\Models\Satker;
use App\Models\Visitor;
use App\Services\MessageTemplateService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SkdSurveyMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $renderedSubject = '';

    public string $renderedBody = '';

    public function __construct(
        public Satker $satker,
        public Visitor $visitor,
        public string $referenceCode,
        public string $sourceLabel,
        public string $serviceName,
        public string $serviceDateLabel,
        public string $skdUrl,
        public ?string $bpsWebsiteUrl = null,
    ) {
        $appName = filled($this->satker->app_name)
            ? $this->satker->app_name
            : (string) config('app.name', 'MAYURA');

        /** @var MessageTemplateService $templateService */
        $templateService = app(MessageTemplateService::class);
        $rendered = $templateService->renderEmail(
            $this->satker,
            WaTemplateTypeEnum::SURVEI_SKD->value,
            [
                'app_name' => $appName,
                'satker_code' => $this->satker->code,
                'satker_name' => $this->satker->name,
                'visitor_name' => $this->visitor->full_name ?: 'Pengunjung',
                'reference_code' => $this->referenceCode,
                'source_label' => $this->sourceLabel,
                'service_name' => $this->serviceName,
                'skd_url' => $this->skdUrl,
                'bps_website_url' => (string) ($this->bpsWebsiteUrl ?? ''),
            ],
        );

        $this->renderedSubject = $rendered['subject'] !== ''
            ? $rendered['subject']
            : "[{$appName}] Undangan Survei Kebutuhan Data (SKD) — {$this->referenceCode}";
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
            view: 'mail.skd-survey',
            with: [
                'satker' => $this->satker,
                'visitor' => $this->visitor,
                'referenceCode' => $this->referenceCode,
                'sourceLabel' => $this->sourceLabel,
                'serviceName' => $this->serviceName,
                'serviceDateLabel' => $this->serviceDateLabel,
                'skdUrl' => $this->skdUrl,
                'bpsWebsiteUrl' => $this->bpsWebsiteUrl,
                'customBody' => $this->renderedBody,
            ],
        );
    }
}
