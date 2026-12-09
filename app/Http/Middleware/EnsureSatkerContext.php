<?php

namespace App\Http\Middleware;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use App\Support\SatkerContext;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Fortify\Fortify;
use Symfony\Component\HttpFoundation\Response;

class EnsureSatkerContext
{
    /**
     * Ensure the authenticated user has a valid active Satker context.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User) {
            return $next($request);
        }

        if (! $user->is_active) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return redirect()->route('login')->withErrors([
                Fortify::username() => 'Akun Anda berstatus nonaktif. Hubungi administrator.',
            ]);
        }

        if (! SatkerContext::isMultiSatkerEnabled()) {
            $primarySatker = SatkerContext::primarySatker();

            if (! $primarySatker instanceof Satker) {
                abort(403, 'Satuan Kerja aktif tidak tersedia atau sedang dinonaktifkan.');
            }

            if ($user->hasRole(RoleEnum::SUPER_ADMIN)) {
                SatkerContext::clear();

                return $next($request);
            }

            if ($user->satker_id === null) {
                abort(403, 'Akun Anda belum terhubung ke Satuan Kerja (Satker).');
            }

            if ($user->satker_id !== $primarySatker->id) {
                abort(403, 'Satuan Kerja akun Anda tidak aktif dalam mode satu satker.');
            }

            return $next($request);
        }

        if ($user->hasRole(RoleEnum::SUPER_ADMIN)) {
            $sessionSatkerId = SatkerContext::sessionId();

            if ($sessionSatkerId !== null && ! Satker::query()->whereKey($sessionSatkerId)->exists()) {
                SatkerContext::clear();
            }

            return $next($request);
        }

        if ($user->satker_id === null) {
            abort(403, 'Akun Anda belum terhubung ke Satuan Kerja (Satker).');
        }

        $satkerIsActive = Satker::query()
            ->whereKey($user->satker_id)
            ->where('is_active', true)
            ->exists();

        if (! $satkerIsActive) {
            abort(403, 'Satuan Kerja Anda sedang dinonaktifkan.');
        }

        return $next($request);
    }
}
