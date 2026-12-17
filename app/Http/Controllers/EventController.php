<?php

namespace App\Http\Controllers;

use App\Concerns\ValidatesVisitHandler;
use App\Enums\CheckinStatusEnum;
use App\Enums\EventInvitationModeEnum;
use App\Enums\EventRequirementStageEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\WaSentStatusEnum;
use App\Http\Requests\Event\CompleteEventRequest;
use App\Http\Requests\Event\EventRequest;
use App\Http\Requests\Event\StoreEventRequirementRequest;
use App\Http\Requests\Event\UploadEventRequirementRequest;
use App\Models\Event;
use App\Models\EventInstitutionQuota;
use App\Models\EventRequirement;
use App\Models\EventRequirementFile;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\Unit;
use App\Models\User;
use App\Services\EventService;
use App\Services\InvitationService;
use App\Support\AuditLogger;
use App\Support\PdfFooterStamper;
use App\Support\SatkerContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class EventController extends Controller
{
    use ValidatesVisitHandler;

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
                'listMaker:id,full_name,nip',
                'requirements.files',
                'institutionQuotas' => fn ($q) => $q->withCount('invitations')->orderBy('institution_name'),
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
                    'max_participants' => $event->max_participants,
                    'invitation_mode' => $event->invitation_mode->value,
                    'lock_institutions' => $event->lock_institutions,
                    'requires_signature' => $event->requires_signature,
                    'attendance_pdf_columns' => $event->resolvedAttendancePdfColumns(),
                    'institution_quotas' => $event->institutionQuotas->map(fn (EventInstitutionQuota $q): array => [
                        'id' => $q->id,
                        'institution_name' => $q->institution_name,
                        'quota' => $q->quota,
                        'used' => (int) ($q->getAttribute('invitations_count') ?? 0),
                    ])->values()->all(),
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
                    'list_maker_id' => $event->list_maker_id,
                    'list_maker' => $event->listMaker ? [
                        'id' => $event->listMaker->id,
                        'full_name' => $event->listMaker->full_name,
                        'nip' => $event->listMaker->nip,
                    ] : null,
                    'attendance_pdf_place' => $event->attendance_pdf_place,
                    'attendance_pdf_date' => $event->attendance_pdf_date?->format('Y-m-d'),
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
                ->whereNull('external_url')
                ->whereDoesntHave('files')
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
            'invitationModes' => array_map(
                fn (EventInvitationModeEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                EventInvitationModeEnum::cases(),
            ),
            'satkers' => ($multiSatker && $isSuperAdmin)
                ? Satker::query()->where('is_active', true)->orderBy('code')->get(['id', 'code', 'name'])
                : [],
            'units' => $unitsQuery
                ->where('is_active', true)
                ->orderBy('code')
                ->get(['id', 'satker_id', 'code', 'name']),
            'operators' => $this->availableOperators($isSuperAdmin, $activeSatkerId, $multiSatker),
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
            'listMaker:id,full_name,nip',
            'requirements.uploader:id,full_name',
            'requirements.files',
            'institutionQuotas' => fn ($q) => $q->withCount('invitations')->orderBy('institution_name'),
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
                        ->orWhere('invitee_position', 'like', "%{$search}%")
                        ->orWhere('invitee_phone_wa', 'like', "%{$search}%")
                        ->orWhere('invitee_email', 'like', "%{$search}%")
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
                'event_institution_quota_id' => $item->event_institution_quota_id,
                'invitee_name' => $item->invitee_name,
                'invitee_gender' => $item->invitee_gender,
                'invitee_institution' => $item->invitee_institution,
                'invitee_position' => $item->invitee_position,
                'invitee_phone_wa' => $item->invitee_phone_wa,
                'invitee_email' => $item->invitee_email,
                'invite_code' => $item->invite_code,
                'qr_token' => $item->qr_token,
                'wa_sent_status' => $item->wa_sent_status->value,
                'wa_sent_at' => $item->wa_sent_at?->toIso8601String(),
                'email_sent_at' => $item->email_sent_at?->toIso8601String(),
                'confirmed_at' => $item->confirmed_at?->toIso8601String(),
                'checkin_status' => $item->checkin_status->value,
                'checkin_at' => $item->checkin_at?->toIso8601String(),
                'has_signature' => $item->hasSignature(),
                'signed_at' => $item->signed_at?->toIso8601String(),
                'signature_url' => $item->hasSignature()
                    ? route('invitations.signature.show', $item->id)
                    : null,
                'verifier' => $item->verifier ? [
                    'id' => $item->verifier->id,
                    'full_name' => $item->verifier->full_name,
                ] : null,
            ]);

        $totalInvitations = Invitation::query()->where('event_id', $event->id)->count();
        $summary = [
            'total' => $totalInvitations,
            'hadir' => Invitation::query()->where('event_id', $event->id)->where('checkin_status', CheckinStatusEnum::HADIR->value)->count(),
            'belumHadir' => Invitation::query()->where('event_id', $event->id)->where('checkin_status', CheckinStatusEnum::BELUM_HADIR->value)->count(),
            'signed' => Invitation::query()->where('event_id', $event->id)->whereNotNull('signature_path')->count(),
            'waPending' => Invitation::query()->where('event_id', $event->id)->whereIn('wa_sent_status', [WaSentStatusEnum::PENDING->value, WaSentStatusEnum::FAILED->value])->count(),
            'maxParticipants' => $event->max_participants,
            'isQuotaFull' => $event->max_participants !== null && $totalInvitations >= $event->max_participants,
        ];

        $requirements = array_values(
            $event->requirements
                ->map(fn (EventRequirement $req): array => $this->formatRequirement($req))
                ->all(),
        );

        $institutionQuotas = $event->institutionQuotas
            ->map(fn (EventInstitutionQuota $q): array => [
                'id' => $q->id,
                'institution_name' => $q->institution_name,
                'quota' => $q->quota,
                'used' => (int) ($q->getAttribute('invitations_count') ?? 0),
                'remaining' => max(0, $q->quota - (int) ($q->getAttribute('invitations_count') ?? 0)),
            ])
            ->values()
            ->all();

        $pdfColumnOptions = [];
        foreach (Event::ATTENDANCE_PDF_COLUMN_LABELS as $key => $label) {
            $pdfColumnOptions[] = [
                'key' => $key,
                'label' => $label,
            ];
        }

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
                'max_participants' => $event->max_participants,
                'invitation_mode' => $event->invitation_mode->value,
                'invitation_mode_label' => $event->invitation_mode->label(),
                'lock_institutions' => $event->lock_institutions,
                'requires_signature' => $event->requires_signature,
                'attendance_pdf_columns' => $event->resolvedAttendancePdfColumns(),
                'confirmation_url' => route('public.event-confirmation.show', ['eventCode' => $event->event_code]),
                'self_checkin_url' => route('public.event-checkin.show', ['eventCode' => $event->event_code]),
                'self_checkin_qr_url' => route('public.event-checkin.qr', ['eventCode' => $event->event_code]),
                'institution_quotas' => $institutionQuotas,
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
                'list_maker_id' => $event->list_maker_id,
                'list_maker' => $event->listMaker ? [
                    'id' => $event->listMaker->id,
                    'full_name' => $event->listMaker->full_name,
                    'nip' => $event->listMaker->nip,
                ] : null,
                'has_list_maker_signature' => $event->hasListMakerSignature(),
                'list_maker_signature_url' => $event->hasListMakerSignature()
                    ? route('events.list-maker-signature.show', $event->id).'?v='.($event->updated_at?->timestamp ?? 1)
                    : null,
                'attendance_pdf_place' => $event->attendance_pdf_place,
                'attendance_pdf_date' => $event->attendance_pdf_date?->format('Y-m-d'),
            ],
            'invitations' => $invitations,
            'summary' => $summary,
            'pdfColumnOptions' => $pdfColumnOptions,
            'operators' => $this->availableOperators(
                (bool) $request->user()?->hasRole(RoleEnum::SUPER_ADMIN),
                $event->satker_id,
                SatkerContext::isMultiSatkerEnabled(),
            ),
            'statuses' => array_map(
                fn (EventStatusEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                EventStatusEnum::cases(),
            ),
            'units' => Unit::withoutGlobalScope(SatkerScope::class)
                ->where('satker_id', $event->satker_id)
                ->where('is_active', true)
                ->orderBy('code')
                ->get(['id', 'satker_id', 'code', 'name']),
            'requirementStages' => array_map(
                fn (EventRequirementStageEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                EventRequirementStageEnum::cases(),
            ),
            'invitationModes' => array_map(
                fn (EventInvitationModeEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                EventInvitationModeEnum::cases(),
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

        $uploadedMultiFiles = $request->file('multi_files', []);
        /** @var array<array-key, array<int, UploadedFile>|UploadedFile|null> $multiFilesMap */
        $multiFilesMap = is_array($uploadedMultiFiles) ? $uploadedMultiFiles : [];

        $rawLinks = $request->validated('links', []);
        /** @var array<array-key, string|null> $linksMap */
        $linksMap = is_array($rawLinks) ? $rawLinks : [];

        $eventService->complete($event, $filesMap, $actor, $request, $multiFilesMap, $linksMap);

        return back()->with(
            'success',
            "Event {$event->event_code} dinyatakan selesai. Dokumen pasca-kegiatan (seperti Notula & Dokumentasi) kini dapat dikelola.",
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
        $rawFiles = $request->file('files', []);
        $files = is_array($rawFiles)
            ? array_values(array_filter($rawFiles, fn (mixed $item): bool => $item instanceof UploadedFile))
            : [];

        $requirement = $eventService->addRequirement(
            $event,
            $request->validated(),
            $actor,
            $file instanceof UploadedFile ? $file : null,
            $request,
            $files,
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
        $singleFile = $request->file('file');
        $rawMultiFiles = $request->file('files', []);
        $files = [];
        if ($singleFile instanceof UploadedFile) {
            $files[] = $singleFile;
        }
        if (is_array($rawMultiFiles)) {
            foreach ($rawMultiFiles as $item) {
                if ($item instanceof UploadedFile) {
                    $files[] = $item;
                }
            }
        }

        $notes = $request->validated('notes');
        $externalUrl = $request->validated('external_url');

        $eventService->uploadRequirementContent(
            $requirement,
            $files,
            is_string($externalUrl) ? $externalUrl : null,
            $request->has('external_url'),
            $actor,
            is_string($notes) ? $notes : null,
            $request,
        );

        return back()->with('success', "Dokumen \"{$requirement->title}\" berhasil disimpan.");
    }

    public function downloadRequirement(
        Request $request,
        Event $event,
        EventRequirement $requirement,
    ): StreamedResponse {
        $this->authorize('view', $event);
        abort_unless($requirement->event_id === $event->id && $requirement->file_path !== null && trim($requirement->file_path) !== '', 404);

        $path = (string) $requirement->file_path;
        abort_unless(Storage::disk(EventService::STORAGE_DISK)->exists($path), 404);

        $filename = $requirement->original_filename ?: basename($path);

        return Storage::disk(EventService::STORAGE_DISK)->download($path, $filename);
    }

    public function downloadRequirementFile(
        Request $request,
        Event $event,
        EventRequirement $requirement,
        EventRequirementFile $requirementFile,
    ): StreamedResponse {
        $this->authorize('view', $event);
        abort_unless(
            $requirement->event_id === $event->id
            && $requirementFile->event_requirement_id === $requirement->id,
            404,
        );

        $path = $requirementFile->file_path;
        abort_unless(Storage::disk(EventService::STORAGE_DISK)->exists($path), 404);

        $filename = $requirementFile->original_filename ?: basename($path);

        if ($request->boolean('inline')) {
            return Storage::disk(EventService::STORAGE_DISK)->response($path, $filename, [
                'Content-Disposition' => "inline; filename=\"{$filename}\"",
            ]);
        }

        return Storage::disk(EventService::STORAGE_DISK)->download($path, $filename);
    }

    public function destroyRequirementFileItem(
        Request $request,
        Event $event,
        EventRequirement $requirement,
        EventRequirementFile $requirementFile,
        EventService $eventService,
    ): RedirectResponse {
        $this->authorize('update', $event);
        abort_unless(
            $requirement->event_id === $event->id
            && $requirementFile->event_requirement_id === $requirement->id,
            404,
        );

        /** @var User $actor */
        $actor = $request->user();
        $removedName = $requirementFile->original_filename;
        $eventService->removeRequirementFileItem($requirement, $requirementFile, $actor, $request);

        return back()->with('success', "File \"{$removedName}\" berhasil dihapus dari \"{$requirement->title}\".");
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

        $event->load(['satker', 'unit', 'listMaker:id,full_name,nip', 'creator:id,full_name,nip']);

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

        $selectedColumns = $event->resolvedAttendancePdfColumns();
        $columnLabels = Event::ATTENDANCE_PDF_COLUMN_LABELS;

        $signatureDataUris = [];
        $disk = Storage::disk(InvitationService::QR_STORAGE_DISK);
        foreach ($attended as $item) {
            if ($item->hasSignature() && $disk->exists((string) $item->signature_path)) {
                $binary = $disk->get((string) $item->signature_path);
                if (is_string($binary) && $binary !== '') {
                    $signatureDataUris[$item->id] = 'data:image/png;base64,'.base64_encode($binary);
                }
            }
        }

        $paperOrientation = count($selectedColumns) >= 6 ? 'landscape' : 'portrait';

        $listMaker = $event->listMaker ?? $request->user() ?? $event->creator;

        $listMakerSignatureDataUri = null;
        if ($event->hasListMakerSignature() && $disk->exists((string) $event->list_maker_signature_path)) {
            $binary = $disk->get((string) $event->list_maker_signature_path);
            if (is_string($binary) && $binary !== '') {
                $ext = strtolower(pathinfo((string) $event->list_maker_signature_path, PATHINFO_EXTENSION));
                $mime = match ($ext) {
                    'jpg', 'jpeg' => 'image/jpeg',
                    'webp' => 'image/webp',
                    default => 'image/png',
                };
                $listMakerSignatureDataUri = "data:{$mime};base64,".base64_encode($binary);
            }
        }

        $pdf = Pdf::loadView('pdf.event-attendance', [
            'event' => $event,
            'satker' => $event->satker,
            'attended' => $attended,
            'absent' => $absent,
            'selectedColumns' => $selectedColumns,
            'columnLabels' => $columnLabels,
            'signatureDataUris' => $signatureDataUris,
            'listMaker' => $listMaker,
            'listMakerSignatureDataUri' => $listMakerSignatureDataUri,
            'generatedAt' => now(),
        ])->setPaper('a4', $paperOrientation);

        PdfFooterStamper::stampPageNumbers($pdf);

        $filename = "daftar-hadir-{$event->event_code}.pdf";

        if ($request->boolean('download')) {
            return $pdf->download($filename);
        }

        return $pdf->stream($filename);
    }

    public function storeInstitutionQuota(Request $request, Event $event): RedirectResponse
    {
        $this->authorize('update', $event);

        $validated = $request->validate([
            'institution_name' => ['required', 'string', 'max:255'],
            'quota' => ['required', 'integer', 'min:1', 'max:10000'],
        ], [
            'institution_name.required' => 'Nama instansi wajib diisi.',
            'quota.min' => 'Kuota instansi minimal 1 orang.',
        ]);

        $name = trim((string) $validated['institution_name']);
        $quota = (int) $validated['quota'];

        $existing = EventInstitutionQuota::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $event->id)
            ->whereRaw('LOWER(institution_name) = ?', [mb_strtolower($name)])
            ->first();

        if ($existing instanceof EventInstitutionQuota) {
            $existing->update([
                'institution_name' => $name,
                'quota' => $quota,
            ]);
            $message = "Kuota instansi \"{$name}\" diperbarui menjadi {$quota} orang.";
        } else {
            EventInstitutionQuota::query()->create([
                'satker_id' => $event->satker_id,
                'event_id' => $event->id,
                'institution_name' => $name,
                'quota' => $quota,
            ]);
            $message = "Instansi \"{$name}\" (kuota {$quota} orang) berhasil ditambahkan.";
        }

        return back()->with('success', $message);
    }

    public function destroyInstitutionQuota(Event $event, EventInstitutionQuota $quota): RedirectResponse
    {
        $this->authorize('update', $event);
        abort_unless($quota->event_id === $event->id, 404);

        $name = $quota->institution_name;
        $quota->delete();

        return back()->with('success', "Kuota instansi \"{$name}\" berhasil dihapus.");
    }

    public function toggleInstitutionLock(Request $request, Event $event): RedirectResponse
    {
        $this->authorize('update', $event);

        $nextState = $request->has('lock_institutions')
            ? $request->boolean('lock_institutions')
            : ! $event->lock_institutions;

        $event->update(['lock_institutions' => $nextState]);

        AuditLogger::record(
            $request,
            $request->user(),
            'TOGGLE_INSTITUTION_LOCK',
            'events',
            $event->id,
            $event->satker_id,
            ['lock_institutions' => $nextState],
        );

        return back()->with(
            'success',
            $nextState
                ? 'Daftar instansi dikunci — peserta konfirmasi hanya dapat memilih instansi yang terdaftar.'
                : 'Daftar instansi dibuka — peserta dari instansi di luar daftar kini juga dapat mengonfirmasi kehadiran.',
        );
    }

    public function updateAttendancePdfColumns(Request $request, Event $event): RedirectResponse
    {
        $this->authorize('update', $event);

        $validated = $request->validate([
            'columns' => ['nullable', 'array'],
            'columns.*' => ['string', Rule::in(array_keys(Event::ATTENDANCE_PDF_COLUMN_LABELS))],
            'list_maker_id' => $this->visitHandlerRules($event->satker_id),
            'attendance_pdf_place' => ['nullable', 'string', 'max:120'],
            'attendance_pdf_date' => ['nullable', 'date'],
        ]);

        $columns = array_values(array_unique($validated['columns'] ?? []));
        $updatePayload = ['attendance_pdf_columns' => $columns];

        if ($request->has('list_maker_id')) {
            $updatePayload['list_maker_id'] = isset($validated['list_maker_id']) && is_numeric($validated['list_maker_id'])
                ? (int) $validated['list_maker_id']
                : null;
        }

        if ($request->has('attendance_pdf_place')) {
            $place = is_string($validated['attendance_pdf_place'] ?? null)
                ? trim($validated['attendance_pdf_place'])
                : '';
            $updatePayload['attendance_pdf_place'] = $place !== '' ? $place : null;
        }

        if ($request->has('attendance_pdf_date')) {
            $updatePayload['attendance_pdf_date'] = ! empty($validated['attendance_pdf_date'])
                ? $validated['attendance_pdf_date']
                : null;
        }

        $event->update($updatePayload);

        AuditLogger::record(
            $request,
            $request->user(),
            'UPDATE_PDF_COLUMNS',
            'events',
            $event->id,
            $event->satker_id,
            $updatePayload,
        );

        return back()->with('success', 'Pengaturan cetak PDF Daftar Hadir berhasil disimpan.');
    }

    public function showListMakerSignature(Event $event): HttpResponse
    {
        $this->authorize('view', $event);
        abort_unless($event->hasListMakerSignature(), 404);

        $disk = Storage::disk(InvitationService::QR_STORAGE_DISK);
        $path = (string) $event->list_maker_signature_path;
        abort_unless($disk->exists($path), 404);

        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        $mime = match ($ext) {
            'jpg', 'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            default => 'image/png',
        };

        return response((string) $disk->get($path), 200, [
            'Content-Type' => $mime,
            'Content-Disposition' => "inline; filename=\"ttd-pembuat-daftar-{$event->event_code}.{$ext}\"",
            'Cache-Control' => 'private, no-cache, must-revalidate',
        ]);
    }

    public function storeListMakerSignature(Request $request, Event $event): RedirectResponse
    {
        $this->authorize('update', $event);

        $validated = $request->validate([
            'signature_data' => ['nullable', 'string', 'required_without:signature_file'],
            'signature_file' => ['nullable', 'file', 'image', 'mimes:png,jpg,jpeg,webp', 'max:2048', 'required_without:signature_data'],
        ], [
            'signature_data.required_without' => 'Mohon bubuhkan atau unggah gambar tanda tangan pembuat daftar terlebih dahulu.',
            'signature_file.required_without' => 'Mohon bubuhkan atau unggah gambar tanda tangan pembuat daftar terlebih dahulu.',
            'signature_file.image' => 'File tanda tangan harus berupa gambar (PNG, JPG, atau WEBP).',
            'signature_file.mimes' => 'Format file tanda tangan yang didukung: PNG, JPG, JPEG, atau WEBP.',
            'signature_file.max' => 'Ukuran file tanda tangan maksimal 2 MB.',
        ]);

        $disk = Storage::disk(InvitationService::QR_STORAGE_DISK);
        $previousPath = $event->list_maker_signature_path;

        if ($request->hasFile('signature_file')) {
            /** @var UploadedFile $file */
            $file = $request->file('signature_file');
            $ext = strtolower($file->extension() ?: 'png');
            if (! in_array($ext, ['png', 'jpg', 'jpeg', 'webp'], true)) {
                $ext = 'png';
            }

            $path = "events/list-maker-signatures/event-{$event->id}.{$ext}";
            $binary = (string) file_get_contents($file->getRealPath());
            $disk->put($path, $binary);
        } else {
            $trimmed = trim((string) ($validated['signature_data'] ?? ''));
            if (! preg_match('/^data:image\/png;base64,([A-Za-z0-9+\/=\r\n]+)$/', $trimmed, $matches)) {
                throw ValidationException::withMessages([
                    'signature_data' => ['Format tanda tangan harus berupa gambar PNG yang valid.'],
                ]);
            }

            $binary = base64_decode($matches[1], true);
            if (! is_string($binary) || strlen($binary) < 64 || ! str_starts_with($binary, "\x89PNG")) {
                throw ValidationException::withMessages([
                    'signature_data' => ['Data tanda tangan PNG tidak valid atau kosong.'],
                ]);
            }

            if (strlen($binary) > 2 * 1024 * 1024) {
                throw ValidationException::withMessages([
                    'signature_data' => ['Ukuran file tanda tangan melebihi batas maksimal 2 MB.'],
                ]);
            }

            $path = "events/list-maker-signatures/event-{$event->id}.png";
            $disk->put($path, $binary);
        }

        if (is_string($previousPath) && $previousPath !== '' && $previousPath !== $path && $disk->exists($previousPath)) {
            $disk->delete($previousPath);
        }

        $event->forceFill([
            'list_maker_signature_path' => $path,
        ])->save();
        $event->touch();

        AuditLogger::record(
            $request,
            $request->user(),
            'UPDATE_LIST_MAKER_SIGNATURE',
            'events',
            $event->id,
            $event->satker_id,
            [
                'event_code' => $event->event_code,
                'source' => $request->hasFile('signature_file') ? 'upload' : 'canvas',
            ],
        );

        return back()->with('success', 'Tanda tangan Pembuat Daftar berhasil disimpan.');
    }

    public function destroyListMakerSignature(Request $request, Event $event): RedirectResponse
    {
        $this->authorize('update', $event);

        $disk = Storage::disk(InvitationService::QR_STORAGE_DISK);
        $previousPath = $event->list_maker_signature_path;

        if (is_string($previousPath) && $previousPath !== '' && $disk->exists($previousPath)) {
            $disk->delete($previousPath);
        }

        $event->forceFill([
            'list_maker_signature_path' => null,
        ])->save();

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE_LIST_MAKER_SIGNATURE',
            'events',
            $event->id,
            $event->satker_id,
            [
                'event_code' => $event->event_code,
            ],
        );

        return back()->with('success', 'Tanda tangan Pembuat Daftar berhasil dikosongkan.');
    }

    /**
     * Active operators/admins selectable as "Pembuat Daftar" for an event.
     *
     * @return Collection<int, User>
     */
    private function availableOperators(bool $isSuperAdmin, ?int $satkerId, bool $multiSatker): Collection
    {
        return User::query()
            ->where('is_active', true)
            ->whereHas('roles', function (Builder $roleQuery) use ($isSuperAdmin): void {
                $allowedRoles = [RoleEnum::OPERATOR->value, RoleEnum::ADMIN->value];
                if ($isSuperAdmin) {
                    $allowedRoles[] = RoleEnum::SUPER_ADMIN->value;
                }
                $roleQuery->whereIn('name', $allowedRoles);
            })
            ->when(
                $satkerId !== null,
                function (Builder $query) use ($satkerId, $isSuperAdmin): void {
                    $query->where(function (Builder $sub) use ($satkerId, $isSuperAdmin): void {
                        $sub->where('satker_id', $satkerId);
                        if ($isSuperAdmin) {
                            $sub->orWhereHas('roles', fn (Builder $rq) => $rq->where('name', RoleEnum::SUPER_ADMIN->value));
                        }
                    });
                },
                function (Builder $query) use ($multiSatker, $isSuperAdmin): void {
                    if (! ($multiSatker && $isSuperAdmin)) {
                        $query->whereRaw('1 = 0');
                    }
                },
            )
            ->orderBy('full_name')
            ->get(['id', 'satker_id', 'full_name', 'nip']);
    }

    /**
     * @return array{
     *     id: int,
     *     event_id: int,
     *     title: string,
     *     category: string,
     *     is_documentation: bool,
     *     is_material: bool,
     *     stage: string,
     *     stage_label: string,
     *     is_required: bool,
     *     sort_order: int,
     *     is_uploaded: bool,
     *     original_filename: string|null,
     *     mime_type: string|null,
     *     file_size: int|null,
     *     external_url: string|null,
     *     notes: string|null,
     *     uploaded_at: string|null,
     *     uploader: array{id: int, full_name: string}|null,
     *     download_url: string|null,
     *     files: list<array{
     *         id: int,
     *         original_filename: string,
     *         mime_type: string|null,
     *         file_size: int|null,
     *         is_image: bool,
     *         preview_url: string,
     *         download_url: string,
     *         uploaded_at: string|null
     *     }>
     * }
     */
    private function formatRequirement(EventRequirement $req): array
    {
        $isUploaded = $req->isUploaded();
        $hasSingleFile = $req->file_path !== null && trim($req->file_path) !== '';
        $childFiles = $req->relationLoaded('files') ? $req->files : $req->files()->get();

        return [
            'id' => $req->id,
            'event_id' => $req->event_id,
            'title' => $req->title,
            'category' => $req->category,
            'is_documentation' => $req->isDocumentation(),
            'is_material' => $req->isMaterial(),
            'stage' => $req->stage->value,
            'stage_label' => $req->stage->label(),
            'is_required' => $req->is_required,
            'sort_order' => $req->sort_order,
            'is_uploaded' => $isUploaded,
            'original_filename' => $req->original_filename,
            'mime_type' => $req->mime_type,
            'file_size' => $req->file_size,
            'external_url' => $req->external_url,
            'notes' => $req->notes,
            'uploaded_at' => $req->uploaded_at?->toIso8601String(),
            'uploader' => $req->relationLoaded('uploader') && $req->uploader instanceof User ? [
                'id' => $req->uploader->id,
                'full_name' => $req->uploader->full_name,
            ] : null,
            'download_url' => $hasSingleFile
                ? route('events.requirements.download', ['event' => $req->event_id, 'requirement' => $req->id])
                : null,
            'files' => array_values($childFiles->map(fn (EventRequirementFile $file): array => [
                'id' => $file->id,
                'original_filename' => $file->original_filename,
                'mime_type' => $file->mime_type,
                'file_size' => $file->file_size,
                'is_image' => $file->isImage(),
                'preview_url' => route('events.requirements.files.download', [
                    'event' => $req->event_id,
                    'requirement' => $req->id,
                    'requirementFile' => $file->id,
                    'inline' => 1,
                ]),
                'download_url' => route('events.requirements.files.download', [
                    'event' => $req->event_id,
                    'requirement' => $req->id,
                    'requirementFile' => $file->id,
                ]),
                'uploaded_at' => $file->uploaded_at?->toIso8601String(),
            ])->all()),
        ];
    }
}
