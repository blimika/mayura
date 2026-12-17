<?php

namespace App\Http\Controllers;

use App\Enums\EventStatusEnum;
use App\Enums\VisitCategoryEnum;
use App\Models\Event;
use App\Models\Feedback;
use App\Models\Invitation;
use App\Models\Visit;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class InvitationVisitController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $this->authorize('viewAny', Event::class);

        $search = trim((string) $request->string('search'));
        $eventId = $request->string('event_id')->toString();
        $feedbackStatus = $request->string('feedback_status')->toString();
        $dateFrom = $request->string('date_from')->toString();
        $dateTo = $request->string('date_to')->toString();

        $visits = Visit::query()
            ->where('visit_category', VisitCategoryEnum::UNDANGAN->value)
            ->with([
                'satker:id,code,name',
                'visitor:id,full_name,phone_wa,email,institution_type,institution_name',
                'invitation:id,event_id,invite_code,invitee_name,invitee_institution,invitee_position,invitee_phone_wa,checkin_at,signed_at',
                'invitation.event:id,event_code,title,event_date,start_time,location,status',
                'targetUnit:id,code,name',
                'handler:id,full_name',
                'feedbacks' => fn ($query) => $query
                    ->select(['id', 'visit_id', 'rating', 'staff_rating', 'facility_rating', 'comment', 'created_at'])
                    ->latest('id'),
            ])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('visit_code', 'like', "%{$search}%")
                        ->orWhere('purpose_detail', 'like', "%{$search}%")
                        ->orWhereHas('visitor', function (Builder $visitorQuery) use ($search): void {
                            $visitorQuery->where('full_name', 'like', "%{$search}%")
                                ->orWhere('phone_wa', 'like', "%{$search}%")
                                ->orWhere('institution_name', 'like', "%{$search}%");
                        })
                        ->orWhereHas('invitation', function (Builder $invQuery) use ($search): void {
                            $invQuery->where('invite_code', 'like', "%{$search}%")
                                ->orWhere('invitee_name', 'like', "%{$search}%")
                                ->orWhere('invitee_institution', 'like', "%{$search}%")
                                ->orWhereHas('event', function (Builder $eventQuery) use ($search): void {
                                    $eventQuery->where('title', 'like', "%{$search}%")
                                        ->orWhere('event_code', 'like', "%{$search}%");
                                });
                        });
                });
            })
            ->when(
                $eventId !== '' && ctype_digit($eventId),
                fn (Builder $query) => $query->whereHas(
                    'invitation',
                    fn (Builder $invQuery) => $invQuery->where('event_id', (int) $eventId),
                ),
            )
            ->when(
                $feedbackStatus === 'SUBMITTED',
                fn (Builder $query) => $query->whereHas('feedbacks'),
            )
            ->when(
                $feedbackStatus === 'PENDING_COMPLETED',
                fn (Builder $query) => $query
                    ->whereDoesntHave('feedbacks')
                    ->whereHas(
                        'invitation.event',
                        fn (Builder $eventQuery) => $eventQuery->where('status', EventStatusEnum::COMPLETED->value),
                    ),
            )
            ->when($dateFrom !== '', fn (Builder $query) => $query->whereDate('checkin_at', '>=', $dateFrom))
            ->when($dateTo !== '', fn (Builder $query) => $query->whereDate('checkin_at', '<=', $dateTo))
            ->orderByDesc('checkin_at')
            ->paginate(15)
            ->withQueryString()
            ->through(function (Visit $visit): array {
                $invitation = $visit->invitation;
                $event = $invitation?->event;
                /** @var Feedback|null $latestFeedback */
                $latestFeedback = $visit->feedbacks->first();

                return [
                    'id' => $visit->id,
                    'satker_id' => $visit->satker_id,
                    'visit_code' => $visit->visit_code,
                    'purpose_detail' => $visit->purpose_detail,
                    'status' => $visit->status->value,
                    'checkin_at' => $visit->checkin_at->toIso8601String(),
                    'feedback_reminded_at' => $visit->feedback_reminded_at?->toIso8601String(),
                    'has_feedback' => $latestFeedback instanceof Feedback,
                    'feedback' => $latestFeedback instanceof Feedback ? [
                        'id' => $latestFeedback->id,
                        'rating' => $latestFeedback->rating,
                        'staff_rating' => $latestFeedback->staff_rating,
                        'facility_rating' => $latestFeedback->facility_rating,
                        'comment' => $latestFeedback->comment,
                        'created_at' => $latestFeedback->created_at?->toIso8601String(),
                    ] : null,
                    'satker' => $visit->satker ? [
                        'id' => $visit->satker->id,
                        'code' => $visit->satker->code,
                        'name' => $visit->satker->name,
                    ] : null,
                    'visitor' => $visit->visitor ? [
                        'id' => $visit->visitor->id,
                        'full_name' => $visit->visitor->full_name,
                        'phone_wa' => $visit->visitor->phone_wa,
                        'email' => $visit->visitor->email,
                        'institution_type' => $visit->visitor->institution_type->value,
                        'institution_name' => $visit->visitor->institution_name,
                    ] : null,
                    'invitation' => $invitation ? [
                        'id' => $invitation->id,
                        'event_id' => $invitation->event_id,
                        'invite_code' => $invitation->invite_code,
                        'invitee_name' => $invitation->invitee_name,
                        'invitee_institution' => $invitation->invitee_institution,
                        'invitee_position' => $invitation->invitee_position,
                        'invitee_phone_wa' => $invitation->invitee_phone_wa,
                        'has_signature' => $invitation->signed_at !== null,
                    ] : null,
                    'event' => $event ? [
                        'id' => $event->id,
                        'event_code' => $event->event_code,
                        'title' => $event->title,
                        'event_date' => $event->event_date->format('Y-m-d'),
                        'location' => $event->location,
                        'status' => $event->status->value,
                        'status_label' => $event->status->label(),
                    ] : null,
                    'target_unit' => $visit->targetUnit ? [
                        'id' => $visit->targetUnit->id,
                        'code' => $visit->targetUnit->code,
                        'name' => $visit->targetUnit->name,
                    ] : null,
                    'handler' => $visit->handler ? [
                        'id' => $visit->handler->id,
                        'full_name' => $visit->handler->full_name,
                    ] : null,
                ];
            });

        $stats = [
            'total' => Visit::query()
                ->where('visit_category', VisitCategoryEnum::UNDANGAN->value)
                ->count(),
            'todayTotal' => Visit::query()
                ->where('visit_category', VisitCategoryEnum::UNDANGAN->value)
                ->whereDate('checkin_at', today())
                ->count(),
            'thisMonth' => Visit::query()
                ->where('visit_category', VisitCategoryEnum::UNDANGAN->value)
                ->whereBetween('checkin_at', [now()->startOfMonth(), now()->endOfMonth()])
                ->count(),
            'eventsCount' => Invitation::query()
                ->whereIn(
                    'id',
                    Visit::query()
                        ->where('visit_category', VisitCategoryEnum::UNDANGAN->value)
                        ->whereNotNull('invitation_id')
                        ->select('invitation_id'),
                )
                ->distinct('event_id')
                ->count('event_id'),
            'feedbackSubmitted' => Visit::query()
                ->where('visit_category', VisitCategoryEnum::UNDANGAN->value)
                ->whereHas('feedbacks')
                ->count(),
            'feedbackPending' => Visit::query()
                ->where('visit_category', VisitCategoryEnum::UNDANGAN->value)
                ->whereDoesntHave('feedbacks')
                ->whereHas(
                    'invitation.event',
                    fn (Builder $eventQuery) => $eventQuery->where('status', EventStatusEnum::COMPLETED->value),
                )
                ->count(),
        ];

        $events = Event::query()
            ->orderByDesc('event_date')
            ->orderByDesc('id')
            ->get(['id', 'event_code', 'title', 'event_date', 'status'])
            ->map(fn (Event $event): array => [
                'id' => $event->id,
                'event_code' => $event->event_code,
                'title' => $event->title,
                'event_date' => $event->event_date->format('Y-m-d'),
                'status' => $event->status->value,
                'status_label' => $event->status->label(),
            ])
            ->values()
            ->all();

        return Inertia::render('events/invitation-visits', [
            'visits' => $visits,
            'stats' => $stats,
            'events' => $events,
            'filters' => [
                'search' => $search,
                'event_id' => ctype_digit($eventId) ? $eventId : '',
                'feedback_status' => in_array($feedbackStatus, ['SUBMITTED', 'PENDING_COMPLETED'], true) ? $feedbackStatus : '',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
            ],
        ]);
    }
}
