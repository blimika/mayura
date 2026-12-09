<?php

namespace App\Support;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Session;

final class SatkerContext
{
    public const string SESSION_KEY = 'active_satker_id';

    private static ?int $overrideSatkerId = null;

    public static function overrideId(): ?int
    {
        return self::$overrideSatkerId;
    }

    /**
     * Execute a callback within an explicit Satker context (e.g., public slug routes).
     *
     * @template TReturn
     *
     * @param  Closure(): TReturn  $callback
     * @return TReturn
     */
    public static function forSatker(int $satkerId, Closure $callback): mixed
    {
        $previous = self::$overrideSatkerId;
        self::$overrideSatkerId = $satkerId;

        try {
            return $callback();
        } finally {
            self::$overrideSatkerId = $previous;
        }
    }

    public static function isMultiSatkerEnabled(): bool
    {
        return (bool) config('mayura.multi_satker', false);
    }

    public static function primarySatker(): ?Satker
    {
        $configuredCode = trim((string) config('mayura.default_satker_code', ''));

        if ($configuredCode !== '') {
            $configured = Satker::query()
                ->where('code', $configuredCode)
                ->first();

            if ($configured instanceof Satker) {
                return $configured->is_active ? $configured : null;
            }
        }

        return Satker::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->first();
    }

    public static function primarySatkerId(): ?int
    {
        return self::primarySatker()?->id;
    }

    public static function isPublicSatkerAllowed(?Satker $satker): bool
    {
        if (! $satker instanceof Satker || ! $satker->is_active) {
            return false;
        }

        if (self::isMultiSatkerEnabled()) {
            return true;
        }

        $primaryId = self::primarySatkerId();

        return $primaryId !== null && $satker->id === $primaryId;
    }

    public static function sessionId(): ?int
    {
        $sessionId = Session::get(self::SESSION_KEY);

        return is_numeric($sessionId) ? (int) $sessionId : null;
    }

    public static function currentId(): ?int
    {
        if (self::$overrideSatkerId !== null) {
            return self::$overrideSatkerId;
        }

        if (! self::isMultiSatkerEnabled()) {
            return self::primarySatkerId();
        }

        $user = Auth::user();

        if (! $user instanceof User) {
            return null;
        }

        if ($user->hasRole(RoleEnum::SUPER_ADMIN)) {
            return self::sessionId();
        }

        return $user->satker_id;
    }

    public static function current(): ?Satker
    {
        $id = self::currentId();

        if ($id === null) {
            return null;
        }

        return Satker::query()->find($id);
    }

    public static function set(?int $satkerId): void
    {
        if ($satkerId === null) {
            Session::forget(self::SESSION_KEY);

            return;
        }

        Session::put(self::SESSION_KEY, $satkerId);
    }

    public static function clear(): void
    {
        Session::forget(self::SESSION_KEY);
    }
}
