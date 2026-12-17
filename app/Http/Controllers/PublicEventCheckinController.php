<?php

namespace App\Http\Controllers;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventStatusEnum;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Scopes\SatkerScope;
use App\Services\InvitationService;
use App\Support\QrCodeRenderer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class PublicEventCheckinController extends Controller
{
    public function show(Request $request, string $eventCode): Response
    {
        $event = Event::withoutGlobalScope(SatkerScope::class)
            ->with([
                'satker:id,code,slug,name,app_name,address,phone',
                'unit:id,code,name',
            ])
            ->withCount([
                'invitations',
                'invitations as attended_count' => fn (Builder $q) => $q->where('checkin_status', CheckinStatusEnum::HADIR->value),
            ])
            ->where('event_code', $eventCode)
            ->firstOrFail();

        $isOpen = $event->status === EventStatusEnum::ACTIVE;

        return Inertia::render('public/event-checkin', [
            'satker' => [
                'id' => $event->satker->id,
                'code' => $event->satker->code,
                'slug' => $event->satker->slug,
                'name' => $event->satker->name,
                'app_name' => filled($event->satker->app_name) ? $event->satker->app_name : (string) config('app.name', 'MAYURA'),
                'address' => $event->satker->address,
                'phone' => $event->satker->phone,
            ],
            'event' => [
                'id' => $event->id,
                'event_code' => $event->event_code,
                'title' => $event->title,
                'description' => $event->description,
                'event_date' => $event->event_date->format('Y-m-d'),
                'event_date_label' => $event->event_date->toImmutable()->locale('id')->translatedFormat('l, d F Y'),
                'start_time' => substr($event->start_time, 0, 5),
                'end_time' => $event->end_time ? substr($event->end_time, 0, 5) : null,
                'location' => $event->location,
                'unit_name' => $event->unit?->name,
                'status' => $event->status->value,
                'status_label' => $event->status->label(),
                'requires_signature' => $event->requires_signature,
                'is_open' => $isOpen,
                'total_invitations' => (int) ($event->getAttribute('invitations_count') ?? 0),
                'attended_count' => (int) ($event->getAttribute('attended_count') ?? 0),
            ],
            'checkinResult' => $request->session()->get('checkinResult'),
        ]);
    }

    public function store(
        Request $request,
        string $eventCode,
        InvitationService $invitationService,
    ): RedirectResponse|JsonResponse {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:120'],
        ], [
            'code.required' => 'Kode reservasi / undangan wajib diisi.',
        ]);

        $event = Event::withoutGlobalScope(SatkerScope::class)
            ->with('satker')
            ->where('event_code', $eventCode)
            ->firstOrFail();

        $result = $invitationService->selfCheckIn(
            $event,
            (string) $validated['code'],
            $request,
        );

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json($result, (int) $result['http_status']);
        }

        return to_route('public.event-checkin.show', ['eventCode' => $event->event_code])
            ->with('checkinResult', $result);
    }

    public function storeSignature(
        Request $request,
        string $eventCode,
        InvitationService $invitationService,
    ): RedirectResponse|JsonResponse {
        $validated = $request->validate([
            'token' => ['required', 'string', 'size:40'],
            'signature_data' => ['required', 'string'],
        ], [
            'token.required' => 'Token undangan tidak valid.',
            'signature_data.required' => 'Mohon bubuhkan tanda tangan Anda terlebih dahulu.',
        ]);

        $event = Event::withoutGlobalScope(SatkerScope::class)
            ->where('event_code', $eventCode)
            ->firstOrFail();

        /** @var Invitation|null $invitation */
        $invitation = Invitation::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $event->id)
            ->where('qr_token', (string) $validated['token'])
            ->first();

        if (! $invitation instanceof Invitation) {
            return back()->withErrors([
                'signature_data' => 'Data peserta tidak ditemukan untuk kegiatan ini.',
            ]);
        }

        $updated = $invitationService->saveSignature(
            $invitation,
            (string) $validated['signature_data'],
            null,
            $request,
        );

        $result = [
            'outcome' => 'SIGNED',
            'http_status' => 200,
            'needs_signature' => false,
            'signature_token' => null,
            'signature_data_uri' => (string) $validated['signature_data'],
            'message' => "Tanda tangan atas nama {$updated->invitee_name} ({$updated->invite_code}) berhasil disimpan. Terima kasih telah hadir!",
            'invitation' => [
                'invitee_name' => $updated->invitee_name,
                'invitee_institution' => $updated->invitee_institution,
                'invitee_position' => $updated->invitee_position,
                'invite_code' => $updated->invite_code,
                'checkin_status' => $updated->checkin_status->value,
                'checkin_at' => $updated->checkin_at?->toIso8601String(),
                'has_signature' => $updated->hasSignature(),
                'signed_at' => $updated->signed_at?->toIso8601String(),
                'event' => [
                    'event_code' => $event->event_code,
                    'title' => $event->title,
                    'requires_signature' => $event->requires_signature,
                ],
            ],
        ];

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json($result, 200);
        }

        return to_route('public.event-checkin.show', ['eventCode' => $event->event_code])
            ->with('checkinResult', $result);
    }

    public function qr(Request $request, string $eventCode): HttpResponse
    {
        $event = Event::withoutGlobalScope(SatkerScope::class)
            ->where('event_code', $eventCode)
            ->firstOrFail();

        $format = strtolower($request->string('format', 'svg')->toString()) === 'png' ? 'png' : 'svg';
        $targetUrl = route('public.event-checkin.show', ['eventCode' => $event->event_code]);
        $payload = QrCodeRenderer::render($targetUrl, $format, false);

        $contentType = $format === 'png' ? 'image/png' : 'image/svg+xml';
        $disposition = $request->boolean('download')
            ? "attachment; filename=\"qr-presensi-{$event->event_code}.{$format}\""
            : 'inline';

        return response($payload, 200, [
            'Content-Type' => $contentType,
            'Content-Disposition' => $disposition,
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }
}
