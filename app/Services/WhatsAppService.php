<?php

namespace App\Services;

use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\Satker;
use App\Models\User;
use App\Models\WaNotificationLog;
use App\Support\AuditLogger;
use App\Support\PhoneNormalizer;
use App\Support\SatkerContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Throwable;

class WhatsAppService
{
    /**
     * Create a WA log record and dispatch using the configured WA_DRIVER (log|webhook).
     */
    public function dispatch(
        Satker|int $satker,
        string $recipientPhone,
        WaTemplateTypeEnum $templateType,
        string $messageBody,
    ): WaNotificationLog {
        $satkerId = $satker instanceof Satker ? $satker->id : $satker;
        $normalized = PhoneNormalizer::normalize($recipientPhone);
        $finalPhone = mb_substr($normalized !== '' ? $normalized : trim($recipientPhone), 0, 20);

        return SatkerContext::forSatker($satkerId, function () use ($satkerId, $finalPhone, $templateType, $messageBody): WaNotificationLog {
            $log = WaNotificationLog::query()->create([
                'satker_id' => $satkerId,
                'recipient_phone' => $finalPhone,
                'template_type' => $templateType,
                'message_body' => $messageBody,
                'status' => WaLogStatusEnum::QUEUED,
                'sent_at' => null,
            ]);

            $this->deliver($log);

            return $log->refresh();
        });
    }

    /**
     * Retry a FAILED or QUEUED WhatsApp log delivery and record audit trail.
     */
    public function retry(
        WaNotificationLog $log,
        ?User $actor = null,
        ?Request $request = null,
    ): WaNotificationLog {
        if ($log->status === WaLogStatusEnum::SENT) {
            throw ValidationException::withMessages([
                'wa_notification_log' => ['Pesan WhatsApp ini sudah berstatus terkirim.'],
            ]);
        }

        SatkerContext::forSatker($log->satker_id, function () use ($log): void {
            $this->deliver($log);
        });

        $log->refresh();

        AuditLogger::record(
            $request,
            $actor,
            'RETRY_WA',
            'wa_notification_logs',
            $log->id,
            $log->satker_id,
            [
                'template_type' => $log->template_type->value,
                'recipient_phone' => $log->recipient_phone,
                'status' => $log->status->value,
            ],
        );

        return $log;
    }

    /**
     * Send a test message directly through the WhatsApp gateway URL & API key without creating a normal template log.
     *
     * @return array{success: bool, http_status: int|null, message: string, phone: string}
     */
    public function sendTestMessage(
        Satker $satker,
        string $recipientPhone,
        string $messageBody,
        ?string $overrideUrl = null,
        ?string $overrideApiKey = null,
    ): array {
        $normalized = PhoneNormalizer::normalize($recipientPhone);
        $finalPhone = mb_substr($normalized !== '' ? $normalized : trim($recipientPhone), 0, 20);

        $url = trim((string) ($overrideUrl ?? ''));
        if ($url === '') {
            $url = trim((string) ($satker->wa_gateway_url ?? config('services.whatsapp.webhook_url', '')));
        }

        $apiKey = $overrideApiKey !== null && trim($overrideApiKey) !== ''
            ? trim($overrideApiKey)
            : trim((string) ($satker->wa_gateway_api_key ?? config('services.whatsapp.webhook_token', '')));

        if ($url === '') {
            return [
                'success' => false,
                'http_status' => null,
                'message' => 'URL WhatsApp Gateway belum diisi. Masukkan URL WA Gateway terlebih dahulu.',
                'phone' => $finalPhone,
            ];
        }

        $timeout = max(2, (int) config('services.whatsapp.timeout', 10));

        try {
            $request = Http::timeout($timeout)->asJson();
            if ($apiKey !== '') {
                $request = $request
                    ->withToken($apiKey)
                    ->withHeaders(['X-API-Key' => $apiKey]);
            }

            $response = $request->post($url, [
                'phone' => $finalPhone,
                'message' => $messageBody,
                'token' => $apiKey,
                'api_key' => $apiKey,
                'template_type' => 'TEST',
                'satker_id' => $satker->id,
            ]);

            if ($response->successful()) {
                return [
                    'success' => true,
                    'http_status' => $response->status(),
                    'message' => "Pesan test berhasil dikirim ke {$finalPhone} (HTTP {$response->status()}).",
                    'phone' => $finalPhone,
                ];
            }

            return [
                'success' => false,
                'http_status' => $response->status(),
                'message' => "Gateway mengembalikan HTTP {$response->status()}: ".mb_substr(trim($response->body()) ?: 'Gagal mengirim pesan', 0, 220),
                'phone' => $finalPhone,
            ];
        } catch (Throwable $exception) {
            return [
                'success' => false,
                'http_status' => null,
                'message' => 'Gagal menghubungi WhatsApp Gateway: '.mb_substr($exception->getMessage(), 0, 220),
                'phone' => $finalPhone,
            ];
        }
    }

    /**
     * Resolve effective gateway configuration for a satker (DB satker settings take priority over .env config).
     *
     * @return array{driver: string, webhook_url: string, webhook_token: string, timeout: int}
     */
    public function resolveGatewayConfig(?Satker $satker = null): array
    {
        $timeout = max(2, (int) config('services.whatsapp.timeout', 10));

        if ($satker instanceof Satker && trim((string) ($satker->wa_gateway_url ?? '')) !== '') {
            return [
                'driver' => 'webhook',
                'webhook_url' => trim((string) $satker->wa_gateway_url),
                'webhook_token' => trim((string) ($satker->wa_gateway_api_key ?? '')),
                'timeout' => $timeout,
            ];
        }

        return [
            'driver' => strtolower((string) config('services.whatsapp.driver', 'log')),
            'webhook_url' => trim((string) config('services.whatsapp.webhook_url', '')),
            'webhook_token' => (string) config('services.whatsapp.webhook_token', ''),
            'timeout' => $timeout,
        ];
    }

    private function deliver(WaNotificationLog $log): void
    {
        $satker = Satker::query()->find($log->satker_id);
        $gateway = $this->resolveGatewayConfig($satker);

        if ($gateway['driver'] === 'webhook') {
            $this->deliverViaWebhook(
                $log,
                $gateway['webhook_url'],
                $gateway['webhook_token'],
                $gateway['timeout'],
            );

            return;
        }

        $this->deliverViaLog($log);
    }

    private function deliverViaLog(WaNotificationLog $log): void
    {
        Log::info('[MAYURA WhatsApp][log]', [
            'wa_log_id' => $log->id,
            'satker_id' => $log->satker_id,
            'template_type' => $log->template_type->value,
            'phone' => $log->recipient_phone,
            'message' => $log->message_body,
        ]);

        $log->update([
            'status' => WaLogStatusEnum::SENT,
            'sent_at' => now(),
        ]);
    }

    private function deliverViaWebhook(
        WaNotificationLog $log,
        string $webhookUrl,
        string $token,
        int $timeout,
    ): void {
        if ($webhookUrl === '') {
            Log::warning('[MAYURA WhatsApp][webhook] WA_WEBHOOK_URL belum dikonfigurasi.', [
                'wa_log_id' => $log->id,
                'phone' => $log->recipient_phone,
            ]);

            $log->update([
                'status' => WaLogStatusEnum::FAILED,
                'sent_at' => null,
            ]);

            return;
        }

        try {
            $request = Http::timeout($timeout)->asJson();
            if ($token !== '') {
                $request = $request
                    ->withToken($token)
                    ->withHeaders(['X-API-Key' => $token]);
            }

            $response = $request->post($webhookUrl, [
                'phone' => $log->recipient_phone,
                'message' => $log->message_body,
                'token' => $token,
                'api_key' => $token,
                'template_type' => $log->template_type->value,
                'satker_id' => $log->satker_id,
            ]);

            if ($response->successful()) {
                $log->update([
                    'status' => WaLogStatusEnum::SENT,
                    'sent_at' => now(),
                ]);

                return;
            }

            Log::warning('[MAYURA WhatsApp][webhook] Gateway mengembalikan respons gagal.', [
                'wa_log_id' => $log->id,
                'http_status' => $response->status(),
                'body' => mb_substr($response->body(), 0, 500),
            ]);
        } catch (Throwable $exception) {
            Log::error('[MAYURA WhatsApp][webhook] Gagal menghubungi gateway.', [
                'wa_log_id' => $log->id,
                'error' => $exception->getMessage(),
            ]);
        }

        $log->update([
            'status' => WaLogStatusEnum::FAILED,
            'sent_at' => null,
        ]);
    }
}
