<?php

namespace App\Http\Controllers;

use App\Enums\EventInvitationModeEnum;
use App\Enums\EventStatusEnum;
use App\Http\Requests\Event\PublicConfirmInvitationRequest;
use App\Models\Event;
use App\Models\EventInstitutionQuota;
use App\Models\Scopes\SatkerScope;
use App\Services\InvitationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PublicEventConfirmationController extends Controller
{
    public function show(Request $request, string $eventCode): Response
    {
        $event = Event::withoutGlobalScope(SatkerScope::class)
            ->with([
                'satker:id,code,slug,name,app_name,address,phone',
                'unit:id,code,name',
                'institutionQuotas' => fn ($q) => $q->withCount('invitations')->orderBy('institution_name'),
            ])
            ->withCount('invitations')
            ->where('event_code', $eventCode)
            ->firstOrFail();

        $totalInvited = (int) ($event->getAttribute('invitations_count') ?? 0);
        $maxParticipants = $event->max_participants;
        $remainingSlots = $maxParticipants !== null ? max(0, $maxParticipants - $totalInvited) : null;
        $isQuotaFull = $maxParticipants !== null && $totalInvited >= $maxParticipants;
        $isOpen = $event->status === EventStatusEnum::ACTIVE
            && $event->invitation_mode === EventInvitationModeEnum::CONFIRMATION
            && ! $isQuotaFull;

        return Inertia::render('public/event-confirmation', [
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
                'event_date_label' => $event->event_date->translatedFormat('l, d F Y'),
                'start_time' => substr($event->start_time, 0, 5),
                'end_time' => $event->end_time ? substr($event->end_time, 0, 5) : null,
                'location' => $event->location,
                'unit_name' => $event->unit?->name,
                'status' => $event->status->value,
                'invitation_mode' => $event->invitation_mode->value,
                'lock_institutions' => $event->lock_institutions,
                'max_participants' => $maxParticipants,
                'total_confirmed' => $totalInvited,
                'remaining_slots' => $remainingSlots,
                'is_quota_full' => $isQuotaFull,
                'is_open' => $isOpen,
                'institution_quotas' => $event->institutionQuotas
                    ->map(fn (EventInstitutionQuota $q): array => [
                        'id' => $q->id,
                        'institution_name' => $q->institution_name,
                        'quota' => $q->quota,
                        'used' => (int) ($q->getAttribute('invitations_count') ?? 0),
                        'remaining' => max(0, $q->quota - (int) ($q->getAttribute('invitations_count') ?? 0)),
                    ])
                    ->values()
                    ->all(),
            ],
            'confirmedTicket' => $request->session()->get('confirmedTicket'),
            'confirmedTickets' => $request->session()->get('confirmedTickets', []),
        ]);
    }

    public function store(
        PublicConfirmInvitationRequest $request,
        string $eventCode,
        InvitationService $invitationService,
    ): RedirectResponse {
        $event = Event::withoutGlobalScope(SatkerScope::class)
            ->with('satker')
            ->where('event_code', $eventCode)
            ->firstOrFail();

        $invitations = $invitationService->confirmPublicParticipants(
            $event,
            $request->validated(),
            $request,
        );

        $tickets = [];
        foreach ($invitations as $invitation) {
            // Automatically dispatch WA (+ Email if provided) with individual QR Code PNG attachment
            $invitationService->queueWhatsApp($invitation, null, $request);
            $invitation->refresh();

            $tickets[] = [
                'invite_code' => $invitation->invite_code,
                'invitee_name' => $invitation->invitee_name,
                'invitee_gender' => $invitation->invitee_gender,
                'invitee_institution' => $invitation->invitee_institution,
                'invitee_position' => $invitation->invitee_position,
                'invitee_phone_wa' => $invitation->invitee_phone_wa,
                'invitee_email' => $invitation->invitee_email,
                'qr_png_url' => route('public.invitations.qr-png', ['token' => $invitation->qr_token]),
                'email_sent' => $invitation->email_sent_at !== null,
            ];
        }

        $count = count($tickets);
        $successMessage = $count > 1
            ? "Konfirmasi kehadiran {$count} peserta berhasil! Masing-masing peserta mendapatkan Kode & QR Code undangan tersendiri."
            : 'Konfirmasi kehadiran berhasil! Simpan QR Code atau Kode Undangan Anda untuk check-in.';

        return to_route('public.event-confirmation.show', ['eventCode' => $event->event_code])
            ->with('success', $successMessage)
            ->with('confirmedTicket', $tickets[0] ?? null)
            ->with('confirmedTickets', $tickets);
    }
}
