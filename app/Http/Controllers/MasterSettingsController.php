<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Http\Requests\Master\TestWhatsAppGatewayRequest;
use App\Http\Requests\Master\UpdateMasterSettingsRequest;
use App\Models\Satker;
use App\Models\User;
use App\Services\WhatsAppService;
use App\Services\WorkingDayService;
use App\Support\AuditLogger;
use App\Support\PhoneNormalizer;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MasterSettingsController extends Controller
{
    public function edit(Request $request, WhatsAppService $whatsAppService): Response
    {
        $actor = $request->user();
        abort_unless(
            $actor instanceof User && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            403,
        );

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        $gateway = $whatsAppService->resolveGatewayConfig($satker);
        $rawDefaultPhone = trim((string) ($actor->phone_wa ?: $satker->phone ?: ''));
        $defaultTestPhone = PhoneNormalizer::isValid($rawDefaultPhone)
            ? PhoneNormalizer::toInternational($rawDefaultPhone)
            : $rawDefaultPhone;

        return Inertia::render('master-settings/index', [
            'settings' => [
                'satker_id' => $satker->id,
                'code' => $satker->code,
                'slug' => $satker->slug,
                'app_name' => filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA'),
                'name' => $satker->name,
                'address' => $satker->address,
                'email' => $satker->email ?? '',
                'phone' => $satker->phone ?? '',
                'wa_gateway_url' => $satker->wa_gateway_url ?? '',
                'wa_gateway_api_key' => $satker->wa_gateway_api_key ?? '',
                'skd_survey_url' => $satker->skd_survey_url ?? '',
                'bps_website_url' => $satker->bps_website_url ?? '',
                'service_start_time' => filled($satker->service_start_time) ? $satker->service_start_time : WorkingDayService::DEFAULT_SERVICE_START_TIME,
                'service_end_time' => filled($satker->service_end_time) ? $satker->service_end_time : WorkingDayService::DEFAULT_SERVICE_END_TIME,
            ],
            'gatewayStatus' => [
                'driver' => $gateway['driver'],
                'configured' => $gateway['driver'] === 'webhook' && $gateway['webhook_url'] !== '',
                'usingSatkerUrl' => filled($satker->wa_gateway_url),
            ],
            'defaultTestPhone' => $defaultTestPhone,
            'waTestResult' => $request->session()->get('waTestResult'),
        ]);
    }

    public function update(UpdateMasterSettingsRequest $request): RedirectResponse
    {
        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        $validated = $request->validated();

        $before = [
            'app_name' => $satker->app_name,
            'name' => $satker->name,
            'address' => $satker->address,
            'email' => $satker->email,
            'phone' => $satker->phone,
            'wa_gateway_url' => $satker->wa_gateway_url,
            'wa_gateway_api_key_configured' => filled($satker->wa_gateway_api_key),
            'skd_survey_url' => $satker->skd_survey_url,
            'bps_website_url' => $satker->bps_website_url,
            'service_start_time' => $satker->service_start_time,
            'service_end_time' => $satker->service_end_time,
        ];

        $appName = trim((string) $validated['app_name']);
        $name = trim((string) $validated['name']);
        $address = trim((string) $validated['address']);
        $email = isset($validated['email']) && trim((string) $validated['email']) !== ''
            ? trim((string) $validated['email'])
            : null;
        $phone = isset($validated['phone']) && trim((string) $validated['phone']) !== ''
            ? trim((string) $validated['phone'])
            : $satker->phone;
        $waUrl = isset($validated['wa_gateway_url']) && trim((string) $validated['wa_gateway_url']) !== ''
            ? trim((string) $validated['wa_gateway_url'])
            : null;
        $waApiKey = isset($validated['wa_gateway_api_key']) && trim((string) $validated['wa_gateway_api_key']) !== ''
            ? trim((string) $validated['wa_gateway_api_key'])
            : null;
        $skdSurveyUrl = isset($validated['skd_survey_url']) && trim((string) $validated['skd_survey_url']) !== ''
            ? trim((string) $validated['skd_survey_url'])
            : null;
        $bpsWebsiteUrl = isset($validated['bps_website_url']) && trim((string) $validated['bps_website_url']) !== ''
            ? trim((string) $validated['bps_website_url'])
            : null;
        $serviceStartTime = isset($validated['service_start_time']) && trim((string) $validated['service_start_time']) !== ''
            ? trim((string) $validated['service_start_time'])
            : ($satker->service_start_time ?: WorkingDayService::DEFAULT_SERVICE_START_TIME);
        $serviceEndTime = isset($validated['service_end_time']) && trim((string) $validated['service_end_time']) !== ''
            ? trim((string) $validated['service_end_time'])
            : ($satker->service_end_time ?: WorkingDayService::DEFAULT_SERVICE_END_TIME);

        $satker->update([
            'app_name' => $appName,
            'name' => $name,
            'address' => $address,
            'email' => $email,
            'phone' => $phone,
            'wa_gateway_url' => $waUrl,
            'wa_gateway_api_key' => $waApiKey,
            'skd_survey_url' => $skdSurveyUrl,
            'bps_website_url' => $bpsWebsiteUrl,
            'service_start_time' => $serviceStartTime,
            'service_end_time' => $serviceEndTime,
        ]);

        AuditLogger::record(
            $request,
            $request->user(),
            'UPDATE_MASTER_SETTINGS',
            'satkers',
            $satker->id,
            $satker->id,
            [
                'before' => $before,
                'after' => [
                    'app_name' => $satker->app_name,
                    'name' => $satker->name,
                    'address' => $satker->address,
                    'email' => $satker->email,
                    'phone' => $satker->phone,
                    'wa_gateway_url' => $satker->wa_gateway_url,
                    'wa_gateway_api_key_configured' => filled($satker->wa_gateway_api_key),
                    'skd_survey_url' => $satker->skd_survey_url,
                    'bps_website_url' => $satker->bps_website_url,
                    'service_start_time' => $satker->service_start_time,
                    'service_end_time' => $satker->service_end_time,
                ],
            ],
        );

        return to_route('master-settings.edit')
            ->with('success', 'Pengaturan aplikasi, satker, dan WhatsApp Gateway berhasil disimpan.');
    }

    public function testWhatsApp(
        TestWhatsAppGatewayRequest $request,
        WhatsAppService $whatsAppService,
    ): RedirectResponse {
        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        $validated = $request->validated();
        $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');
        $testPhone = trim((string) $validated['test_phone']);
        $testType = isset($validated['test_type']) && $validated['test_type'] === 'file' ? 'file' : 'text';
        $testFileUrl = isset($validated['test_file_url']) && trim((string) $validated['test_file_url']) !== ''
            ? trim((string) $validated['test_file_url'])
            : null;
        $testUploadedFile = $request->file('test_file');
        $customMessage = isset($validated['test_message']) && trim((string) $validated['test_message']) !== ''
            ? trim((string) $validated['test_message'])
            : "[{$appName}] Pesan uji coba koneksi WhatsApp Gateway dari {$satker->name} (BPS {$satker->code}).";

        $overrideUrl = isset($validated['wa_gateway_url']) && trim((string) $validated['wa_gateway_url']) !== ''
            ? trim((string) $validated['wa_gateway_url'])
            : null;
        $overrideApiKey = isset($validated['wa_gateway_api_key']) && trim((string) $validated['wa_gateway_api_key']) !== ''
            ? trim((string) $validated['wa_gateway_api_key'])
            : null;

        $result = $whatsAppService->sendTestMessage(
            $satker,
            $testPhone,
            $customMessage,
            $overrideUrl,
            $overrideApiKey,
            $testType,
            $testFileUrl,
            $testUploadedFile,
        );

        AuditLogger::record(
            $request,
            $request->user(),
            'TEST_WA_GATEWAY',
            'satkers',
            $satker->id,
            $satker->id,
            [
                'recipient_phone' => $result['phone'],
                'type' => $result['type'],
                'success' => $result['success'],
                'http_status' => $result['http_status'],
            ],
        );

        $flashKey = $result['success'] ? 'success' : 'error';

        return to_route('master-settings.edit')
            ->with($flashKey, $result['message'])
            ->with('waTestResult', [
                ...$result,
                'tested_at' => now()->toIso8601String(),
            ]);
    }

    private function resolveEditableSatker(): ?Satker
    {
        return SatkerContext::current() ?? SatkerContext::primarySatker();
    }
}
