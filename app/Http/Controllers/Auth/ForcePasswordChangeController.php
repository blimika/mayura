<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\AuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class ForcePasswordChangeController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User || ! $user->must_change_password) {
            return to_route('dashboard');
        }

        return Inertia::render('auth/force-password-change', [
            'username' => $user->username,
            'fullName' => $user->full_name,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', Password::defaults(), 'confirmed', 'different:current_password'],
        ], [
            'current_password.required' => 'Kata sandi sementara wajib diisi.',
            'current_password.current_password' => 'Kata sandi sementara tidak sesuai.',
            'password.required' => 'Kata sandi baru wajib diisi.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
            'password.different' => 'Kata sandi baru harus berbeda dari kata sandi sementara.',
        ]);

        $user->forceFill([
            'password' => $validated['password'],
            'must_change_password' => false,
        ])->save();

        AuditLogger::record(
            $request,
            $user,
            'FORCE_CHANGE_PASSWORD',
            'users',
            $user->id,
            $user->satker_id,
            ['username' => $user->username],
        );

        return to_route('dashboard')
            ->with('success', 'Kata sandi baru berhasil disimpan. Akun Anda kini siap digunakan.');
    }
}
