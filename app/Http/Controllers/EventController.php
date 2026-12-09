<?php

namespace App\Http\Controllers;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventRequirementStageEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\WaSentStatusEnum;
use App\Http\Requests\Event\CompleteEventRequest;
use App\Http\Requests\Event\EventRequest;
use App\Http\Requests\Event\StoreEventRequirementRequest;
use App\Http\Requests\Event\UploadEventRequirementRequest;
use App\Models\Event;
use App\Models\EventRequirement;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\Unit;
use App\Models\User;
use App\Services\EventService;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EventController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Event::class);

        /** @var User $actor */
        $actor = $request->user();
        $multiSatker = SatkerContext::isMultiSatkerEnabled();
        $isSuperAdmin = $actor->hasRole(RoleEnum::SUPER_ADMIN);
        $activeSatkerId = SatkerContext::currentId();

        $search = trim((string) $request->string('search'));
        $status = $request->string('status')->toString();
        $eventDate = $request->string('event_date')->toString();

        $events = Event::query()
            ->with([
                'satker:id,code,name',
                'unit:id,code,name',
                'creator:id,full_name',
                'requirements',
            ])
            ->withCount([
                'invitations',
                'invitations as attended_count' => fn (Builder $q) => $q->where('checkin_status', CheckinStatusEnum::HADIR->value),
            ])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('event_code', 'like', "%{$search}%")
                        ->orWhere('title', 'like', "%{$search}%")
                        ->orWhere('location', 'like', "%{$search}%");
                });
            })
            ->when(
                in_array($status, EventStatusEnum::values(), true),
                fn (Builder $query) => $query->where('status', $status),
            )
            ->when($eventDate !== '', fn (Builder $query) => $query->whereDate('event_date', $eventDate))
            ->orderByDesc('event_date')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString()
            ->through(function (Event $event): array {
                $requirements = $event->requirements;
                $totalRequirements = $requirements->count();
                $uploadedRequirements = $requirements->filter(fn (EventRequirement $req): bool => $req->isUploaded())->count();
                $postEventPending = $requirements
                    ->filter(fn (EventRequirement $req): bool => $req->stage === EventRequirementStageEnum::POST_EVENT && $req->is_required && ! $req->isUploaded())
                    ->count();

                return [
                    'id' => $event->id,
                    'satker_id' => $event->satker_id,
                    'event_code' => $event->event_code,
                    'title' => $event->title,
                    'description' => $event->description,
                    'event_date' => $event->event_date->format('Y-m-d'),
                    'start_time' => substr($event->start_time, 0, 5),
                    'end_time' => $event->end_time ? substr($event->end_time, 0, 5) : null,
                    'location' => $event->location,
                    'unit_id' => $event->unit_id,
                    'status' => $event->status->value,
                    'invitations_count' => (int) ($event->getAttribute('invitations_count') ?? 0),
                    'attended_count' => (int) ($event->getAttribute('attended_count') ?? 0),
                    'requirements_total' => $totalRequirements,
                    'requirements_uploaded' => $uploadedRequirements,
                    'post_event_pending_count' => $postEventPending,
                    'requirements' => array_values($requirements->map(fn (EventRequirement $req): array => $this->formatRequirement($req))->all()),
                    'satker' => $event->satker ? [
                        'id' => $event->satker->id,
                        'code' => $event->satker->code,
                        'name' => $event->satker->name,
                    ] : null,
                    'unit' => $event->unit ? [
                        'id' => $event->unit->id,
                        'code' => $event->unit->code,
                        'name' => $event->unit->name,
                    ] : null,
                    'creator' => $event->creator ? [
                        'id' => $event->creator->id,
                        'full_name' => $event->creator->full_name,
                    ] : null,
                ];
            });

        $unitsQuery = $multiSatker && $isSuperAdmin && $activeSatkerId === null
            ? Unit::withoutGlobalScope(SatkerScope::class)
            : Unit::query();

        $overview = [
            'totalEvents' => Event::query()->count(),
            'activeEvents' => Event::query()->where('status', EventStatusEnum::ACTIVE->value)->count(),
            'completedEvents' => Event::query()->where('status', EventStatusEnum::COMPLETED->value)->count(),
            'pendingPostEventDocs' => EventRequirement::query()
                ->where('stage', EventRequirementStageEnum::POST_EVENT->value)
                ->where('is_required', true)
                ->whereNull('file_path')
                ->whereHas('event', fn (Builder $q) => $q->where('status', EventStatusEnum::COMPLETED->value))
                ->count(),
        ];

        return Inertia::render('events/index', [
            'events' => $events,
            'overview' => $overview,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'event_date' => $eventDate,
            ],
            'statuses' => array_map(
                fn (EventStatusEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                EventStatusEnum::cases(),
            ),
            'requirementStages' => array_map(
                fn (EventRequirementStageEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                EventRequirementStageEnum::cases(),
            ),
            'satkers' => ($multiSatker && $isSuperAdmin)
                ? Satker::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name'])
                : [],
            'units' => $unitsQuery
                ->where('is_active', true)
                ->orderBy('code')
                ->get(['id', 'satker_id', 'code', 'name']),
            'defaultSatkerId' => $activeSatkerId,
        ]);
    }

    public function store(EventRequest $request, EventService $eventService): RedirectResponse
    {
        $this->authorize('create', Event::class);

        $validated = $request->validated();
        $satker = Satker::query()->findOrFail((int) $validated['satker_id']);

        /** @var User $actor */
        $actor = $request->user();
        $event = $eventService->create($satker, $validated, $actor, $request);

        return to_route('events.show', $event)->with(
            'success',
            "Event {$event->event_code} ({$event->title}) berhasil dibuat.",
        );
    }

    public function show(Request $request, Event $event): Response
    {
        $this->authorize('view', $event);

        $event->load([
            'satker:id,code,slug,name',
            'unit:id,code,name',
            'creator:id,full_name',
            'requirements.uploader:id,full_name',
        ]);

        $search = trim((string) $request->string('search'));
        $checkinFilter = $request->string('checkin_status')->toString();
        $waFilter = $request->string('wa_sent_status')->toString();

        $invitations = Invitation::query()
            ->with('verifier:id,full_name')
            ->where('event_id', $event->id)
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $subQuery) use ($search): void {
                    $subQuery->where('invitee_name', 'like', "%{$search}%")
                        ->orWhere('invitee_institution', 'like', "%{$search}%")
                        ->orWhere('invitee_phone_wa', 'like', "%{$search}%")
                        ->orWhere('invite_code', 'like', "%{$search}%");
                });
            })
            ->when(
                in_array($checkinFilter, CheckinStatusEnum::values(), true),
                fn (Builder $query) => $query->where('checkin_status', $checkinFilter),
            )
            ->when(
                in_array($waFilter, WaSentStatusEnum::values(), true),
                fn (Builder $query) => $query->where('wa_sent_status', $waFilter),
            )
            ->orderByDesc('checkin_status')
            ->orderBy('invitee_name')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (Invitation $item): array => [
                'id' => $item->id,
                'event_id' => $item->event_id,
                'invitee_name' => $item->invitee_name,
                'invitee_institution' => $item->invitee_institution,
                'invitee_phone_wa' => $item->invitee_phone_wa,
                'invite_code' => $item->invite_code,
                'qr_token' => $item->qr_token,
                'wa_sent_status' => $item->wa_sent_status->value,
                'wa_sent_at' => $item->wa_sent_at?->toIso8601String(),
                'checkin_status' => $item->checkin_status->value,
                'checkin_at' => $item->checkin_at?->toIso8601String(),
                'verifier' => $item->verifier ? [
                    'id' => $item->verifier->id,
                    'full_name' => $item->verifier->full_name,
                ] : null,
            ]);

        $summary = [
            'total' => Invitation::query()->where('event_id', $event->id)->count(),
            'hadir' => Invitation::query()->where('event_id', $event->id)->where('checkin_status', CheckinStatusEnum::HADIR->value)->count(),
            'belumHadir' => Invitation::query()->where('event_id', $event->id)->where('checkin_status', CheckinStatusEnum::BELUM_HADIR->value)->count(),
            'waPending' => Invitation::query()->where('event_id', $event->id)->whereIn('wa_sent_status', [WaSentStatusEnum::PENDING->value, WaSentStatusEnum::FAILED->value])->count(),
        ];

        $requirements = array_values(
            $event->requirements
                ->map(fn (EventRequirement $req): array => $this->formatRequirement($req))
                ->all(),
        );

        return Inertia::render('events/show', [
            'event' => [
                'id' => $event->id,
                'satker_id' => $event->satker_id,
                'event_code' => $event->event_code,
                'title' => $event->title,
                'description' => $event->description,
                'event_date' => $event->event_date->format('Y-m-d'),
                'start_time' => substr($event->start_time, 0, 5),
                'end_time' => $event->end_time ? substr($event->end_time, 0, 5) : null,
                'location' => $event->location,
                'unit_id' => $event->unit_id,
                'status' => $event->status->value,
                'requirements_total' => count($requirements),
                'requirements_uploaded' => count(array_filter($requirements, fn (array $item): bool => $item['is_uploaded'])),
                'requirements' => $requirements,
                'satker' => $event->satker ? [
                    'id' => $event->satker->id,
                    'code' => $event->satker->code,
                    'name' => $event->satker->name,
                ] : null,
                'unit' => $event->unit ? [
                    'id' => $event->unit->id,
                    'code' => $event->unit->code,
                    'name' => $event->unit->name,
                ] : null,
                'creator' => $event->creator ? [
                    'id' => $event->creator->id,
                    'full_name' => $event->creator->full_name,
                ] : null,
            ],
            'invitations' => $invitations,
            'summary' => $summary,
            'requirementStages' => array_map(
                fn (EventRequirementStageEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                EventRequirementStageEnum::cases(),
            ),
            'verificationResult' => $request->session()->get('verificationResult'),
            'filters' => [
                'search' => $search,
                'checkin_status' => $checkinFilter,
                'wa_sent_status' => $waFilter,
            ],
        ]);
    }

    public function update(EventRequest $request, Event $event, EventService $eventService): RedirectResponse
    {
        $this->authorize('update', $event);

        /** @var User $actor */
        $actor = $request->user();
        $validated = $request->validated();
        unset($validated['satker_id']);

        $eventService->update($event, $validated, $actor, $request);

        return back()->with('success', "Event {$event->event_code} berhasil diperbarui.");
    }

    public function complete(
        CompleteEventRequest $request,
        Event $event,
        EventService $eventService,
    ): RedirectResponse {
        $this->authorize('update', $event);

        /** @var User $actor */
        $actor = $request->user();

        $uploadedFiles = $request->file('files', []);
        /** @var array<array-key, UploadedFile|null> $filesMap */
        $filesMap = is_array($uploadedFiles) ? $uploadedFiles : [];

        $eventService->complete($event, $filesMap, $actor, $request);

        return back()->with(
            'success',
            "Event {$event->event_code} dinyatakan selesai. Dokumen pasca-kegiatan (seperti Notula) kini dapat dikelola.",
        );
    }

    public function storeRequirement(
        StoreEventRequirementRequest $request,
        Event $event,
        EventService $eventService,
    ): RedirectResponse {
        $this->authorize('update', $event);

        /** @var User $actor */
        $actor = $request->user();
        $file = $request->file('file');

        $requirement = $eventService->addRequirement(
            $event,
            $request->validated(),
            $actor,
            $file instanceof UploadedFile ? $file : null,
            $request,
        );

        return back()->with('success', "Kebutuhan dokumen \"{$requirement->title}\" berhasil ditambahkan.");
    }

    public function uploadRequirement(
        UploadEventRequirementRequest $request,
        Event $event,
        EventRequirement $requirement,
        EventService $eventService,
    ): RedirectResponse {
        $this->authorize('update', $event);
        abort_unless($requirement->event_id === $event->id, 404);

        if (
            $requirement->stage === EventRequirementStageEnum::POST_EVENT
            && $event->status !== EventStatusEnum::COMPLETED
        ) {
            return back()->with(
                'error',
                "Dokumen \"{$requirement->title}\" bertahap Pasca Event. Tandai event sebagai Selesai (COMPLETED) terlebih dahulu untuk mengunggah notula/dokumen pasca-kegiatan.",
            );
        }

        /** @var User $actor */
        $actor = $request->user();
        /** @var UploadedFile $file */
        $file = $request->file('file');
        $notes = $request->validated('notes');

        $eventService->uploadRequirementFile(
            $requirement,
            $file,
            $actor,
            is_string($notes) ? $notes : null,
            $request,
        );

        return back()->with('success', "Dokumen \"{$requirement->title}\" berhasil diunggah.");
    }

    public function downloadRequirement(
        Request $request,
        Event $event,
        EventRequirement $requirement,
    ): StreamedResponse {
        $this->authorize('view', $event);
        abort_unless($requirement->event_id === $event->id && $requirement->isUploaded(), 404);

        $path = (string) $requirement->file_path;
        abort_unless(Storage::disk(EventService::STORAGE_DISK)->exists($path), 404);

        $filename = $requirement->original_filename ?: basename($path);

        return Storage::disk(EventService::STORAGE_DISK)->download($path, $filename);
    }

    public function deleteRequirementFile(
        Request $request,
        Event $event,
        EventRequirement $requirement,
        EventService $eventService,
    ): RedirectResponse {
        $this->authorize('update', $event);
        abort_unless($requirement->event_id === $event->id, 404);

        /** @var User $actor */
        $actor = $request->user();
        $eventService->removeRequirementFile($requirement, $actor, $request);

        return back()->with('success', "File pada dokumen \"{$requirement->title}\" berhasil dihapus.");
    }

    public function destroyRequirement(
        Request $request,
        Event $event,
        EventRequirement $requirement,
        EventService $eventService,
    ): RedirectResponse {
        $this->authorize('update', $event);
        abort_unless($requirement->event_id === $event->id, 404);

        /** @var User $actor */
        $actor = $request->user();
        $title = $requirement->title;
        $eventService->deleteRequirement($requirement, $actor, $request);

        return back()->with('success', "Kebutuhan dokumen \"{$title}\" berhasil dihapus.");
    }

    public function destroy(Request $request, Event $event, EventService $eventService): RedirectResponse
    {
        $this->authorize('delete', $event);

        if ($event->invitations()->where('checkin_status', CheckinStatusEnum::HADIR->value)->exists()) {
            return back()->with('error', 'Event tidak dapat dihapus karena sudah terdapat peserta yang check-in.');
        }

        $deletedId = $event->id;
        $satkerId = $event->satker_id;
        $title = $event->title;

        $eventService->deleteAllRequirementFiles($event);
        $event->delete();

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'events',
            $deletedId,
            $satkerId,
            ['title' => $title],
        );

        return to_route('events.index')->with('success', "Event {$title} berhasil dihapus.");
    }

    public function attendancePdf(Request $request, Event $event): HttpResponse
    {
        $this->authorize('exportPdf', $event);

        $event->load(['satker', 'unit']);

        $invitations = Invitation::query()
            ->with('verifier:id,full_name')
            ->where('event_id', $event->id)
            ->orderBy('checkin_at')
            ->orderBy('invitee_name')
            ->get();

        $attended = $invitations
            ->where('checkin_status', CheckinStatusEnum::HADIR)
            ->values();

        $absent = $invitations
            ->where('checkin_status', CheckinStatusEnum::BELUM_HADIR)
            ->values();

        $pdf = Pdf::loadView('pdf.event-attendance', [
            'event' => $event,
            'satker' => $event->satker,
            'attended' => $attended,
            'absent' => $absent,
            'generatedAt' => now(),
        ])->setPaper('a4', 'portrait');

        $filename = "daftar-hadir-{$event->event_code}.pdf";

        if ($request->boolean('download')) {
            return $pdf->download($filename);
        }

        return $pdf->stream($filename);
    }

    /**
     * @return array{
     *     id: int,
     *     event_id: int,
     *     title: string,
     *     category: string,
     *     stage: string,
     *     stage_label: string,
     *     is_required: bool,
     *     sort_order: int,
     *     is_uploaded: bool,
     *     original_filename: string|null,
     *     mime_type: string|null,
     *     file_size: int|null,
     *     notes: string|null,
     *     uploaded_at: string|null,
     *     uploader: array{id: int, full_name: string}|null,
     *     download_url: string|null
     * }
     */
    private function formatRequirement(EventRequirement $req): array
    {
        $isUploaded = $req->isUploaded();

        return [
            'id' => $req->id,
            'event_id' => $req->event_id,
            'title' => $req->title,
            'category' => $req->category,
            'stage' => $req->stage->value,
            'stage_label' => $req->stage->label(),
            'is_required' => $req->is_required,
            'sort_order' => $req->sort_order,
            'is_uploaded' => $isUploaded,
            'original_filename' => $req->original_filename,
            'mime_type' => $req->mime_type,
            'file_size' => $req->file_size,
            'notes' => $req->notes,
            'uploaded_at' => $req->uploaded_at?->toIso8601String(),
            'uploader' => $req->relationLoaded('uploader') && $req->uploader instanceof User ? [
                'id' => $req->uploader->id,
                'full_name' => $req->uploader->full_name,
            ] : null,
            'download_url' => $isUploaded
                ? route('events.requirements.download', ['event' => $req->event_id, 'requirement' => $req->id])
                : null,
        ];
    }
}
