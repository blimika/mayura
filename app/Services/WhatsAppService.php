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
use Illuminate\Http\Client\Response as HttpClientResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

class WhatsAppService
{
    public const string ATTACHMENT_DISK = 'local';

    /**
     * Create a WA log record and dispatch using the configured WA_DRIVER (log|webhook).
     */
    public function dispatch(
        Satker|int $satker,
        string $recipientPhone,
        WaTemplateTypeEnum $templateType,
        string $messageBody,
        ?string $fileUrl = null,
        ?string $filePath = null,
    ): WaNotificationLog {
        $satkerId = $satker instanceof Satker ? $satker->id : $satker;
        $normalized = PhoneNormalizer::normalize($recipientPhone);
        $finalPhone = mb_substr($normalized !== '' ? $normalized : trim($recipientPhone), 0, 20);
        $cleanFileUrl = $fileUrl !== null && trim($fileUrl) !== '' ? trim($fileUrl) : null;
        $cleanFilePath = $filePath !== null && trim($filePath) !== '' ? trim($filePath) : null;

        return SatkerContext::forSatker($satkerId, function () use ($satkerId, $finalPhone, $templateType, $messageBody, $cleanFileUrl, $cleanFilePath): WaNotificationLog {
            $log = WaNotificationLog::query()->create([
                'satker_id' => $satkerId,
                'recipient_phone' => $finalPhone,
                'template_type' => $templateType,
                'message_body' => $messageBody,
                'file_url' => $cleanFileUrl,
                'file_path' => $cleanFilePath,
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
     * @return array{success: bool, http_status: int|null, message: string, phone: string, type: string}
     */
    public function sendTestMessage(
        Satker $satker,
        string $recipientPhone,
        string $messageBody,
        ?string $overrideUrl = null,
        ?string $overrideApiKey = null,
        string $type = 'text',
        ?string $fileUrl = null,
        ?UploadedFile $uploadedFile = null,
    ): array {
        $resolvedType = strtolower(trim($type)) === 'file' ? 'file' : 'text';
        $cleanFileUrl = $fileUrl !== null && trim($fileUrl) !== '' ? trim($fileUrl) : null;
        $internationalNumber = PhoneNormalizer::toInternational($recipientPhone);
        $finalNumber = mb_substr($internationalNumber !== '' ? $internationalNumber : trim($recipientPhone), 0, 20);

        if ($internationalNumber === '' || ! PhoneNormalizer::isValid($recipientPhone)) {
            return [
                'success' => false,
                'http_status' => null,
                'message' => 'Nomor WhatsApp tujuan tidak valid. Gunakan format Indonesia (08... / +62...) atau nomor internasional dengan kode negara (contoh: +60..., +65..., +81..., +1...).',
                'phone' => $finalNumber,
                'type' => $resolvedType,
            ];
        }

        $url = trim((string) ($overrideUrl ?? ''));
        if ($url === '') {
            $url = trim((string) ($satker->wa_gateway_url ?? ''));
        }
        if ($url === '') {
            $url = trim((string) config('services.whatsapp.webhook_url', ''));
        }

        $apiKey = trim((string) ($overrideApiKey ?? ''));
        if ($apiKey === '') {
            $apiKey = trim((string) ($satker->wa_gateway_api_key ?? ''));
        }
        if ($apiKey === '') {
            $apiKey = trim((string) config('services.whatsapp.webhook_token', ''));
        }

        if ($url === '') {
            return [
                'success' => false,
                'http_status' => null,
                'message' => 'URL WhatsApp Gateway belum diisi. Masukkan URL WA Gateway terlebih dahulu.',
                'phone' => $finalNumber,
                'type' => $resolvedType,
            ];
        }

        if ($resolvedType === 'file' && ! ($uploadedFile instanceof UploadedFile) && $cleanFileUrl === null) {
            return [
                'success' => false,
                'http_status' => null,
                'message' => 'Unggah file fisik atau isi URL berkas untuk pengiriman pesan bertipe file.',
                'phone' => $finalNumber,
                'type' => $resolvedType,
            ];
        }

        $timeout = max(2, (int) config('services.whatsapp.timeout', 10));

        try {
            if ($resolvedType === 'file' && $uploadedFile instanceof UploadedFile) {
                $response = $this->sendGatewayMultipartRequest(
                    $url,
                    $apiKey,
                    $timeout,
                    $finalNumber,
                    $messageBody,
                    (string) $uploadedFile->get(),
                    $uploadedFile->getClientOriginalName() ?: 'attachment',
                    $uploadedFile->getMimeType() ?: 'application/octet-stream',
                );
            } else {
                $payload = $this->buildPayload(
                    $finalNumber,
                    $messageBody,
                    $resolvedType === 'file' ? $cleanFileUrl : null,
                );
                $response = $this->sendGatewayRequest($url, $apiKey, $timeout, $payload);
            }

            if ($this->isGatewayResponseSuccessful($response)) {
                $typeLabel = $resolvedType === 'file' ? 'berkas' : 'teks';

                return [
                    'success' => true,
                    'http_status' => $response->status(),
                    'message' => "Pesan test ({$typeLabel}) berhasil dikirim ke {$finalNumber} (HTTP {$response->status()}).",
                    'phone' => $finalNumber,
                    'type' => $resolvedType,
                ];
            }

            $detail = $this->extractGatewayErrorDetail($response);

            return [
                'success' => false,
                'http_status' => $response->status(),
                'message' => "Gateway mengembalikan HTTP {$response->status()}: {$detail}",
                'phone' => $finalNumber,
                'type' => $resolvedType,
            ];
        } catch (Throwable $exception) {
            return [
                'success' => false,
                'http_status' => null,
                'message' => 'Gagal menghubungi WhatsApp Gateway: '.mb_substr($exception->getMessage(), 0, 220),
                'phone' => $finalNumber,
                'type' => $resolvedType,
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
            $satkerKey = trim((string) ($satker->wa_gateway_api_key ?? ''));

            return [
                'driver' => 'webhook',
                'webhook_url' => trim((string) $satker->wa_gateway_url),
                'webhook_token' => $satkerKey !== '' ? $satkerKey : trim((string) config('services.whatsapp.webhook_token', '')),
                'timeout' => $timeout,
            ];
        }

        return [
            'driver' => strtolower((string) config('services.whatsapp.driver', 'log')),
            'webhook_url' => trim((string) config('services.whatsapp.webhook_url', '')),
            'webhook_token' => trim((string) config('services.whatsapp.webhook_token', '')),
            'timeout' => $timeout,
        ];
    }

    /**
     * Build the standardized JSON payload for the WhatsApp Gateway API.
     *
     * @return array{number: string, type: 'text'|'file', message: string, url?: string}
     */
    public function buildPayload(string $recipientPhone, string $messageBody, ?string $fileUrl = null): array
    {
        $internationalNumber = PhoneNormalizer::toInternational($recipientPhone);
        $number = $internationalNumber !== '' ? $internationalNumber : trim($recipientPhone);
        $cleanFileUrl = $fileUrl !== null && trim($fileUrl) !== '' ? trim($fileUrl) : null;

        if ($cleanFileUrl !== null) {
            return [
                'number' => $number,
                'type' => 'file',
                'url' => $cleanFileUrl,
                'message' => $messageBody,
            ];
        }

        return [
            'number' => $number,
            'type' => 'text',
            'message' => $messageBody,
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
            'number' => PhoneNormalizer::toInternational($log->recipient_phone),
            'type' => (filled($log->file_path) || filled($log->file_url)) ? 'file' : 'text',
            'url' => $log->file_url,
            'file_path' => $log->file_path,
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
            $internationalNumber = PhoneNormalizer::toInternational($log->recipient_phone);
            $number = $internationalNumber !== '' ? $internationalNumber : trim($log->recipient_phone);

            if (filled($log->file_path)) {
                $attachment = $this->readLocalAttachment((string) $log->file_path);

                if ($attachment === null) {
                    Log::warning('[MAYURA WhatsApp][webhook] File lampiran di storage tidak ditemukan.', [
                        'wa_log_id' => $log->id,
                        'file_path' => $log->file_path,
                    ]);

                    $log->update([
                        'status' => WaLogStatusEnum::FAILED,
                        'sent_at' => null,
                    ]);

                    return;
                }

                $response = $this->sendGatewayMultipartRequest(
                    $webhookUrl,
                    $token,
                    $timeout,
                    $number,
                    $log->message_body,
                    $attachment['contents'],
                    $attachment['filename'],
                    $attachment['mime_type'],
                );
                $type = 'file';
            } else {
                $payload = $this->buildPayload($log->recipient_phone, $log->message_body, $log->file_url);
                $response = $this->sendGatewayRequest($webhookUrl, $token, $timeout, $payload);
                $number = $payload['number'];
                $type = $payload['type'];
            }

            if ($this->isGatewayResponseSuccessful($response)) {
                $log->update([
                    'status' => WaLogStatusEnum::SENT,
                    'sent_at' => now(),
                ]);

                return;
            }

            Log::warning('[MAYURA WhatsApp][webhook] Gateway mengembalikan respons gagal.', [
                'wa_log_id' => $log->id,
                'url' => $webhookUrl,
                'number' => $number,
                'type' => $type,
                'http_status' => $response->status(),
                'body' => mb_substr($response->body(), 0, 500),
            ]);
        } catch (Throwable $exception) {
            Log::error('[MAYURA WhatsApp][webhook] Gagal menghubungi gateway.', [
                'wa_log_id' => $log->id,
                'url' => $webhookUrl,
                'error' => $exception->getMessage(),
            ]);
        }

        $log->update([
            'status' => WaLogStatusEnum::FAILED,
            'sent_at' => null,
        ]);
    }

    /**
     * @param  array{number: string, type: 'text'|'file', message: string, url?: string}  $payload
     */
    private function sendGatewayRequest(
        string $url,
        string $apiKey,
        int $timeout,
        array $payload,
    ): HttpClientResponse {
        $request = Http::timeout($timeout)
            ->acceptJson()
            ->asJson();

        if ($apiKey !== '') {
            $request = $request->withHeaders([
                'X-API-KEY' => $apiKey,
            ]);
        }

        return $request->post($url, $payload);
    }

    private function sendGatewayMultipartRequest(
        string $url,
        string $apiKey,
        int $timeout,
        string $number,
        string $messageBody,
        string $fileContents,
        string $filename,
        string $mimeType,
    ): HttpClientResponse {
        $request = Http::timeout($timeout)
            ->acceptJson();

        if ($apiKey !== '') {
            $request = $request->withHeaders([
                'X-API-KEY' => $apiKey,
            ]);
        }

        return $request
            ->attach('file', $fileContents, $filename, ['Content-Type' => $mimeType])
            ->post($url, [
                'number' => $number,
                'type' => 'file',
                'message' => $messageBody,
            ]);
    }

    /**
     * Read a stored attachment file from the local storage disk.
     *
     * @return array{contents: string, filename: string, mime_type: string}|null
     */
    private function readLocalAttachment(string $filePath): ?array
    {
        $disk = Storage::disk(self::ATTACHMENT_DISK);

        if (! $disk->exists($filePath)) {
            return null;
        }

        $contents = $disk->get($filePath);
        if (! is_string($contents)) {
            return null;
        }

        $filename = basename($filePath);
        $detectedMime = $disk->mimeType($filePath);
        $mimeType = is_string($detectedMime) && $detectedMime !== ''
            ? $detectedMime
            : match (strtolower(pathinfo($filename, PATHINFO_EXTENSION))) {
                'png' => 'image/png',
                'jpg', 'jpeg' => 'image/jpeg',
                'webp' => 'image/webp',
                'pdf' => 'application/pdf',
                default => 'application/octet-stream',
            };

        return [
            'contents' => $contents,
            'filename' => $filename,
            'mime_type' => $mimeType,
        ];
    }

    private function isGatewayResponseSuccessful(HttpClientResponse $response): bool
    {
        if (! $response->successful()) {
            return false;
        }

        $json = $response->json();
        if (! is_array($json)) {
            return true;
        }

        if (array_key_exists('success', $json) && $json['success'] === false) {
            return false;
        }

        if (array_key_exists('ok', $json) && $json['ok'] === false) {
            return false;
        }

        if (array_key_exists('status', $json)) {
            $status = $json['status'];
            if ($status === false) {
                return false;
            }
            if (is_string($status) && in_array(strtolower(trim($status)), ['error', 'failed', 'fail'], true)) {
                return false;
            }
        }

        return true;
    }

    private function extractGatewayErrorDetail(HttpClientResponse $response): string
    {
        $json = $response->json();
        if (is_array($json)) {
            foreach (['message', 'error', 'detail'] as $key) {
                if (isset($json[$key]) && is_string($json[$key]) && trim($json[$key]) !== '') {
                    return mb_substr(trim($json[$key]), 0, 220);
                }
            }
        }

        $body = trim($response->body());

        return mb_substr($body !== '' ? $body : 'Gagal mengirim pesan', 0, 220);
    }
}
