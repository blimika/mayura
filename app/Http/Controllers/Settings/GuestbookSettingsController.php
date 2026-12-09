<?php

namespace App\Http\Controllers\Settings;

use App\Enums\RoleEnum;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\GuestbookSettingsRequest;
use App\Models\Satker;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GuestbookSettingsController extends Controller
{
    public function edit(Request $request): Response
    {
        $actor = $request->user();
        abort_unless(
            $actor instanceof User && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            403,
        );

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        return Inertia::render('settings/guestbook', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'slug' => $satker->slug,
                'name' => $satker->name,
                'guestbook_photo_enabled' => $satker->guestbook_photo_enabled,
            ],
        ]);
    }

    public function update(GuestbookSettingsRequest $request): RedirectResponse
    {
        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        $before = $satker->guestbook_photo_enabled;
        $enabled = (bool) $request->validated('guestbook_photo_enabled');

        $satker->update([
            'guestbook_photo_enabled' => $enabled,
        ]);

        AuditLogger::record(
            $request,
            $request->user(),
            'UPDATE_GUESTBOOK_SETTINGS',
            'satkers',
            $satker->id,
            $satker->id,
            [
                'before' => ['guestbook_photo_enabled' => $before],
                'after' => ['guestbook_photo_enabled' => $enabled],
            ],
        );

        $statusText = $enabled ? 'diaktifkan' : 'dinonaktifkan';

        return to_route('guestbook-settings.edit')
            ->with('success', "Pengaturan foto kamera buku tamu berhasil {$statusText}.");
    }

    private function resolveEditableSatker(): ?Satker
    {
        return SatkerContext::current() ?? SatkerContext::primarySatker();
    }
}
