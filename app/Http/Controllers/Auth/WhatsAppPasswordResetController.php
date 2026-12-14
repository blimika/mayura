<?php

namespace App\Http\Controllers\Auth;

use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Http\Controllers\Controller;
use App\Models\Satker;
use App\Models\User;
use App\Rules\WhatsAppNumber;
use App\Services\MessageTemplateService;
use App\Services\WhatsAppService;
use App\Support\AuditLogger;
use App\Support\PhoneNormalizer;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class WhatsAppPasswordResetController extends Controller
{
    private const string SAFE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

    public function store(
        Request $request,
        WhatsAppService $whatsAppService,
        MessageTemplateService $messageTemplateService,
    ): RedirectResponse {
        $validated = $request->validate([
            'username' => ['required', 'string', 'max:80'],
            'phone_wa' => ['required', 'string', 'min:8', 'max:25', new WhatsAppNumber],
        ], [
            'username.required' => 'Username pegawai wajib diisi.',
            'phone_wa.required' => 'Nomor WhatsApp terdaftar wajib diisi.',
        ]);

        $username = Str::lower(trim((string) $validated['username']));
        $normalizedPhone = PhoneNormalizer::normalize((string) $validated['phone_wa']);
        $phoneCandidates = PhoneNormalizer::lookupCandidates($normalizedPhone !== '' ? $normalizedPhone : trim((string) $validated['phone_wa']));

        $user = User::query()
            ->with('satker')
            ->whereRaw('LOWER(username) = ?', [$username])
            ->whereIn('phone_wa', $phoneCandidates)
            ->first();

        if (! $user instanceof User) {
            throw ValidationException::withMessages([
                'username' => ['Username dan nomor WhatsApp tidak cocok atau tidak terdaftar.'],
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'username' => ['Akun Anda berstatus nonaktif. Silakan hubungi administrator.'],
            ]);
        }

        $satker = $user->satker ?? SatkerContext::primarySatker() ?? Satker::query()->first();

        if (! $satker instanceof Satker) {
            throw ValidationException::withMessages([
                'phone_wa' => ['Konfigurasi satker tidak ditemukan untuk mengirim pesan WhatsApp.'],
            ]);
        }

        $temporaryPassword = $this->generateTemporaryPassword();

        $appName = filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA');
        $messageBody = $messageTemplateService->renderWhatsApp(
            $satker,
            WaTemplateTypeEnum::RESET_PASSWORD,
            [
                'app_name' => $appName,
                'satker_code' => $satker->code,
                'satker_name' => $satker->name,
                'full_name' => $user->full_name,
                'username' => $user->username,
                'temporary_password' => $temporaryPassword,
                'login_url' => route('login'),
            ],
        );

        $waLog = $whatsAppService->dispatch(
            $satker,
            $user->phone_wa,
            WaTemplateTypeEnum::RESET_PASSWORD,
            $messageBody,
        );

        if ($waLog->status === WaLogStatusEnum::FAILED) {
            throw ValidationException::withMessages([
                'phone_wa' => ['Gagal mengirim kata sandi sementara ke WhatsApp Gateway. Silakan coba lagi atau hubungi Admin.'],
            ]);
        }

        $user->forceFill([
            'password' => $temporaryPassword,
            'must_change_password' => true,
        ])->save();

        AuditLogger::record(
            $request,
            $user,
            'RESET_PASSWORD_WA',
            'users',
            $user->id,
            $satker->id,
            [
                'username' => $user->username,
                'wa_log_id' => $waLog->id,
                'recipient_phone' => $waLog->recipient_phone,
                'wa_status' => $waLog->status->value,
            ],
        );

        $maskedPhone = $this->maskPhone($user->phone_wa);

        return to_route('login')->with(
            'status',
            "Kata sandi sementara telah dikirim ke WhatsApp Anda ({$maskedPhone}). Silakan login dan segera ganti dengan kata sandi baru.",
        );
    }

    private function generateTemporaryPassword(): string
    {
        $alphabetLength = strlen(self::SAFE_ALPHABET);
        $suffix = '';

        for ($i = 0; $i < 6; $i++) {
            $suffix .= self::SAFE_ALPHABET[random_int(0, $alphabetLength - 1)];
        }

        return 'MYR-'.$suffix;
    }

    private function maskPhone(string $phone): string
    {
        $clean = trim($phone);
        $len = strlen($clean);

        if ($len <= 6) {
            return $clean;
        }

        return substr($clean, 0, 4).str_repeat('*', max(3, $len - 7)).substr($clean, -3);
    }
}
