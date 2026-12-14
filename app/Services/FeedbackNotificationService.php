<?php

namespace App\Services;

use App\Enums\CheckinStatusEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\FeedbackReminderMail;
use App\Models\Event;
use App\Models\Feedback;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\ServiceRequest;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

class FeedbackNotificationService
{
    public function __construct(
        private readonly WhatsAppService $whatsAppService,
        private readonly MessageTemplateService $messageTemplateService,
        private readonly WorkingDayService $workingDayService,
    ) {}

    /**
     * Send thank-you & SKM survey notification (WhatsApp and/or Email) for a completed Visit.
     *
     * @return array{wa_log: WaNotificationLog|null, email_sent: bool, recipient_email: string|null, skipped: bool}
     */
    public function sendForVisit(Visit $visit, bool $throwOnIneligible = false): array
    {
        if ($visit->status !== VisitStatusEnum::SELESAI) {
            if ($throwOnIneligible) {
                throw ValidationException::withMessages([
                    'visit' => ['Pengingat survei kepuasan hanya dapat dikirim untuk kunjungan yang telah SELESAI.'],
                ]);
            }

            return $this->skippedResult();
        }

        $hasFeedback = Feedback::withoutGlobalScope(SatkerScope::class)
            ->where(function (Builder $query) use ($visit): void {
                $query->where('visit_id', $visit->id);
                if ($visit->linked_request_id !== null) {
                    $query->orWhere('request_id', $visit->linked_request_id);
                }
            })
            ->exists();

        if ($hasFeedback) {
            if ($throwOnIneligible) {
                throw ValidationException::withMessages([
                    'visit' => ['Pengunjung sudah mengisi survei kepuasan untuk kunjungan ini.'],
                ]);
            }

            return $this->skippedResult();
        }

        $visit->loadMissing(['satker', 'visitor', 'serviceType']);
        $satker = $visit->satker;
        $visitor = $visit->visitor;
        $hasPhone = $visitor instanceof Visitor && trim($visitor->phone_wa) !== '';
        $hasEmail = $visitor instanceof Visitor && filled($visitor->email);

        if (! $satker instanceof Satker || ! $visitor instanceof Visitor || (! $hasPhone && ! $hasEmail)) {
            if ($throwOnIneligible) {
                throw ValidationException::withMessages([
                    'visit' => ['Nomor WhatsApp maupun email pengunjung tidak tersedia untuk mengirim pengingat survei.'],
                ]);
            }

            return $this->skippedResult();
        }

        if (! $throwOnIneligible && ! $this->workingDayService->isWithinServiceHours($satker)) {
            return $this->skippedResult();
        }

        $surveyUrl = route('public.feedback.create', [
            'satker' => $satker->slug,
            'visit' => $visit->visit_code,
        ]);

        $serviceName = $visit->serviceType->name ?? $visit->visit_category->label();

        $result = $this->dispatchChannels(
            satker: $satker,
            visitor: $visitor,
            target: $visit,
            referenceCode: $visit->visit_code,
            serviceName: $serviceName,
            surveyUrl: $surveyUrl,
        );

        $waDelivered = $result['wa_log'] instanceof WaNotificationLog
            && $result['wa_log']->status !== WaLogStatusEnum::FAILED;

        if ($waDelivered || $result['email_sent']) {
            $visit->update([
                'feedback_reminded_at' => now(),
            ]);
        }

        return $result;
    }

    /**
     * Send thank-you & SKM survey notification (WhatsApp and/or Email) for a completed ServiceRequest.
     *
     * @return array{wa_log: WaNotificationLog|null, email_sent: bool, recipient_email: string|null, skipped: bool}
     */
    public function sendForServiceRequest(ServiceRequest $serviceRequest, bool $throwOnIneligible = false): array
    {
        if ($serviceRequest->current_status !== RequestStatusEnum::SELESAI) {
            if ($throwOnIneligible) {
                throw ValidationException::withMessages([
                    'service_request' => ['Notifikasi survei kepuasan hanya dapat dikirim untuk permintaan layanan yang telah SELESAI.'],
                ]);
            }

            return $this->skippedResult();
        }

        $hasFeedback = Feedback::withoutGlobalScope(SatkerScope::class)
            ->where('request_id', $serviceRequest->id)
            ->exists();

        if ($hasFeedback) {
            if ($throwOnIneligible) {
                throw ValidationException::withMessages([
                    'service_request' => ['Pemohon sudah mengisi survei kepuasan untuk tiket layanan ini.'],
                ]);
            }

            return $this->skippedResult();
        }

        $serviceRequest->loadMissing(['satker', 'visitor', 'serviceType']);
        $satker = $serviceRequest->satker;
        $visitor = $serviceRequest->visitor;
        $hasPhone = $visitor instanceof Visitor && trim($visitor->phone_wa) !== '';
        $hasEmail = $visitor instanceof Visitor && filled($visitor->email);

        if (! $satker instanceof Satker || ! $visitor instanceof Visitor || (! $hasPhone && ! $hasEmail)) {
            if ($throwOnIneligible) {
                throw ValidationException::withMessages([
                    'service_request' => ['Nomor WhatsApp maupun email pemohon tidak tersedia untuk mengirim notifikasi survei.'],
                ]);
            }

            return $this->skippedResult();
        }

        if (! $throwOnIneligible && ! $this->workingDayService->isWithinServiceHours($satker)) {
            return $this->skippedResult();
        }

        $surveyUrl = route('public.feedback.create', [
            'satker' => $satker->slug,
            'ticket' => $serviceRequest->ticket_number,
        ]);

        $serviceName = $serviceRequest->serviceType->name ?? $serviceRequest->subject;

        $result = $this->dispatchChannels(
            satker: $satker,
            visitor: $visitor,
            target: $serviceRequest,
            referenceCode: $serviceRequest->ticket_number,
            serviceName: $serviceName,
            surveyUrl: $surveyUrl,
        );

        $waDelivered = $result['wa_log'] instanceof WaNotificationLog
            && $result['wa_log']->status !== WaLogStatusEnum::FAILED;

        if ($waDelivered || $result['email_sent']) {
            $serviceRequest->update([
                'feedback_reminded_at' => now(),
            ]);
        }

        return $result;
    }

    /**
     * Send thank-you & SKM survey notifications to all attended invitees when an Event is marked COMPLETED.
     */
    public function sendForCompletedEvent(Event $event): int
    {
        $visits = Visit::withoutGlobalScope(SatkerScope::class)
            ->with(['satker', 'visitor', 'serviceType'])
            ->where('satker_id', $event->satker_id)
            ->where('status', VisitStatusEnum::SELESAI->value)
            ->whereNull('feedback_reminded_at')
            ->whereHas('invitation', function (Builder $query) use ($event): void {
                $query->where('event_id', $event->id)
                    ->where('checkin_status', CheckinStatusEnum::HADIR->value);
            })
            ->whereDoesntHave('feedbacks')
            ->get();

        $notifiedCount = 0;

        foreach ($visits as $visit) {
            $result = $this->sendForVisit($visit, throwOnIneligible: false);
            $waDelivered = $result['wa_log'] instanceof WaNotificationLog
                && $result['wa_log']->status !== WaLogStatusEnum::FAILED;

            if ($waDelivered || $result['email_sent']) {
                $notifiedCount++;
            }
        }

        return $notifiedCount;
    }

    /**
     * @return array{wa_log: WaNotificationLog|null, email_sent: bool, recipient_email: string|null, skipped: bool}
     */
    private function dispatchChannels(
        Satker $satker,
        Visitor $visitor,
        Visit|ServiceRequest $target,
        string $referenceCode,
        string $serviceName,
        string $surveyUrl,
    ): array {
        $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');
        $hasPhone = trim($visitor->phone_wa) !== '';
        $hasEmail = filled($visitor->email);

        $log = null;
        if ($hasPhone) {
            $messageBody = $this->messageTemplateService->renderWhatsApp(
                $satker,
                WaTemplateTypeEnum::PENGINGAT_SURVEI,
                [
                    'app_name' => $appName,
                    'satker_code' => $satker->code,
                    'satker_name' => $satker->name,
                    'visitor_name' => $visitor->full_name,
                    'visit_code' => $referenceCode,
                    'reference_code' => $referenceCode,
                    'service_name' => $serviceName,
                    'survey_url' => $surveyUrl,
                ],
            );

            $log = $this->whatsAppService->dispatch(
                $satker,
                $visitor->phone_wa,
                WaTemplateTypeEnum::PENGINGAT_SURVEI,
                $messageBody,
            );
        }

        $emailSent = false;
        $recipientEmail = $hasEmail ? (string) $visitor->email : null;
        if ($recipientEmail !== null) {
            try {
                Mail::to($recipientEmail)->send(new FeedbackReminderMail($target, $surveyUrl));
                $emailSent = true;
            } catch (Throwable $exception) {
                Log::warning('[MAYURA Mail] Gagal mengirim email notifikasi terima kasih & survei SKM.', [
                    'target_type' => $target instanceof Visit ? 'visit' : 'service_request',
                    'target_id' => $target->id,
                    'reference_code' => $referenceCode,
                    'email' => $recipientEmail,
                    'error' => $exception->getMessage(),
                ]);
            }
        }

        return [
            'wa_log' => $log,
            'email_sent' => $emailSent,
            'recipient_email' => $recipientEmail,
            'skipped' => false,
        ];
    }

    /**
     * @return array{wa_log: null, email_sent: false, recipient_email: null, skipped: true}
     */
    private function skippedResult(): array
    {
        return [
            'wa_log' => null,
            'email_sent' => false,
            'recipient_email' => null,
            'skipped' => true,
        ];
    }
}
