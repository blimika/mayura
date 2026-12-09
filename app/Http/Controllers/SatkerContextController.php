<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class SatkerContextController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User || ! $user->hasRole(RoleEnum::SUPER_ADMIN)) {
            abort(403, 'Hanya Super Admin yang dapat mengganti konteks satker.');
        }

        $validated = $request->validate([
            'satker_id' => ['nullable', 'integer', 'exists:satkers,id'],
        ]);

        $satkerId = isset($validated['satker_id']) ? (int) $validated['satker_id'] : null;

        SatkerContext::set($satkerId);

        $message = 'Konteks satker diubah ke Semua Satker (Global).';

        if ($satkerId !== null) {
            $satker = Satker::query()->find($satkerId);
            if ($satker instanceof Satker) {
                $message = "Konteks satker aktif: {$satker->name} ({$satker->code}).";
            }
        }

        return back()->with('success', $message);
    }
}
