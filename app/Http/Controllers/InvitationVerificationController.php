<?php

namespace App\Http\Controllers;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventStatusEnum;
use App\Http\Requests\Event\VerifyInvitationRequest;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\User;
use App\Services\InvitationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InvitationVerificationController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('verify', Invitation::class);

        $activeEvents = Event::query()
            ->where('status', EventStatusEnum::ACTIVE->value)
            ->withCount([
                'invitations',
                'invitations as attended_count' => fn ($q) => $q->where('checkin_status', CheckinStatusEnum::HADIR->value),
            ])
            ->orderBy('event_date')
            ->limit(10)
            ->get()
            ->map(fn (Event $event): array => [
                'id' => $event->id,
                'event_code' => $event->event_code,
                'title' => $event->title,
                'event_date' => $event->event_date->format('Y-m-d'),
                'location' => $event->location,
                'invitations_count' => (int) ($event->getAttribute('invitations_count') ?? 0),
                'attended_count' => (int) ($event->getAttribute('attended_count') ?? 0),
            ]);

        $recentCheckIns = Invitation::query()
            ->with(['event:id,event_code,title', 'verifier:id,full_name'])
            ->where('checkin_status', CheckinStatusEnum::HADIR->value)
            ->orderByDesc('checkin_at')
            ->limit(10)
            ->get()
            ->map(fn (Invitation $item): array => [
                'id' => $item->id,
                'invitee_name' => $item->invitee_name,
                'invitee_institution' => $item->invitee_institution,
                'invite_code' => $item->invite_code,
                'checkin_at' => $item->checkin_at?->toIso8601String(),
                'verifier_name' => $item->verifier?->full_name,
                'event' => $item->event ? [
                    'event_code' => $item->event->event_code,
                    'title' => $item->event->title,
                ] : null,
            ]);

        return Inertia::render('invitations/verify', [
            'activeEvents' => $activeEvents,
            'recentCheckIns' => $recentCheckIns,
            'verificationResult' => $request->session()->get('verificationResult'),
        ]);
    }

    public function store(
        VerifyInvitationRequest $request,
        InvitationService $invitationService,
    ): RedirectResponse|JsonResponse {
        $this->authorize('verify', Invitation::class);

        /** @var User $actor */
        $actor = $request->user();

        $result = $invitationService->verifyCheckIn(
            (string) $request->validated('code'),
            $actor,
            (bool) $request->validated('confirm_different_date', false),
            $request,
        );

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json($result, (int) $result['http_status']);
        }

        return back()->with('verificationResult', $result);
    }

    public function verifyForEvent(
        VerifyInvitationRequest $request,
        Event $event,
        InvitationService $invitationService,
    ): RedirectResponse|JsonResponse {
        $this->authorize('verify', Invitation::class);
        $this->authorize('view', $event);

        /** @var User $actor */
        $actor = $request->user();

        $result = $invitationService->verifyCheckIn(
            (string) $request->validated('code'),
            $actor,
            (bool) $request->validated('confirm_different_date', false),
            $request,
            $event,
            (bool) $request->validated('force_checkin', false),
        );

        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json($result, (int) $result['http_status']);
        }

        return back()->with('verificationResult', $result);
    }
}
