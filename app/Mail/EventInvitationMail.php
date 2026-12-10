<?php

namespace App\Mail;

use App\Enums\WaTemplateTypeEnum;
use App\Models\Invitation;
use App\Services\InvitationService;
use App\Services\MessageTemplateService;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;

class EventInvitationMail extends Mailable
{
    use Queueable, SerializesModels;

    public string $renderedSubject = '';

    public string $renderedBody = '';

    public function __construct(
        public Invitation $invitation,
        public string $qrPngPath,
    ) {
        $this->invitation->loadMissing(['event', 'satker']);

        $satker = $this->invitation->satker;
        $event = $this->invitation->event;
        $appName = $satker && filled($satker->app_name)
            ? $satker->app_name
            : (string) config('app.name', 'MAYURA');

        $timeWindow = substr((string) $event->start_time, 0, 5);
        if (is_string($event->end_time) && $event->end_time !== '') {
            $timeWindow .= ' - '.substr($event->end_time, 0, 5);
        }

        /** @var MessageTemplateService $templateService */
        $templateService = app(MessageTemplateService::class);
        $rendered = $templateService->renderEmail(
            $satker,
            WaTemplateTypeEnum::UNDANGAN->value,
            [
                'app_name' => $appName,
                'satker_code' => $satker->code,
                'satker_name' => $satker->name,
                'invitee_name' => $this->invitation->invitee_name,
                'invitee_position' => (string) ($this->invitation->invitee_position ?? ''),
                'invitee_institution' => (string) ($this->invitation->invitee_institution ?? ''),
                'event_title' => $event->title,
                'event_date' => $event->event_date->format('d/m/Y'),
                'event_time' => $timeWindow,
                'event_location' => $event->location,
                'invite_code' => $this->invitation->invite_code,
            ],
        );

        $this->renderedSubject = $rendered['subject'] !== ''
            ? $rendered['subject']
            : "[{$appName}] Undangan Kegiatan: {$event->title}";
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
            view: 'mail.event-invitation',
            with: [
                'invitation' => $this->invitation,
                'event' => $this->invitation->event,
                'satker' => $this->invitation->satker,
                'customBody' => $this->renderedBody,
            ],
        );
    }

    /**
     * @return list<Attachment>
     */
    public function attachments(): array
    {
        $disk = Storage::disk(InvitationService::QR_STORAGE_DISK);
        if (! $disk->exists($this->qrPngPath)) {
            return [];
        }

        $contents = $disk->get($this->qrPngPath);
        if (! is_string($contents)) {
            return [];
        }

        return [
            Attachment::fromData(
                fn (): string => $contents,
                "qr-{$this->invitation->invite_code}.png",
            )->withMime('image/png'),
        ];
    }
}
