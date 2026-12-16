<?php

namespace App\Services;

use App\Enums\EventInvitationModeEnum;
use App\Enums\EventRequirementStageEnum;
use App\Enums\EventStatusEnum;
use App\Models\Event;
use App\Models\EventInstitutionQuota;
use App\Models\EventRequirement;
use App\Models\EventRequirementFile;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\User;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class EventService
{
    public const string STORAGE_DISK = 'local';

    public function __construct(
        private readonly FeedbackNotificationService $feedbackNotificationService,
    ) {}

    /**
     * Create a new Satker event with automatic EVT-{code}-{YYYY}-{001} code
     * and optional dynamic document/kelengkapan requirements.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(Satker $satker, array $data, User $actor, ?Request $request = null): Event
    {
        return SatkerContext::forSatker($satker->id, function () use ($satker, $data, $actor, $request): Event {
            return DB::transaction(function () use ($satker, $data, $actor, $request): Event {
                $year = Carbon::parse((string) $data['event_date'])->format('Y');

                $event = Event::query()->create([
                    'satker_id' => $satker->id,
                    'event_code' => $this->generateEventCode($satker, $year),
                    'title' => trim((string) $data['title']),
                    'description' => isset($data['description']) && trim((string) $data['description']) !== ''
                        ? trim((string) $data['description'])
                        : null,
                    'event_date' => $data['event_date'],
                    'start_time' => $data['start_time'],
                    'end_time' => $data['end_time'] ?? null,
                    'location' => trim((string) $data['location']),
                    'unit_id' => $data['unit_id'] ?? null,
                    'max_participants' => $data['max_participants'] ?? null,
                    'invitation_mode' => $data['invitation_mode'] ?? EventInvitationModeEnum::DIRECT->value,
                    'lock_institutions' => (bool) ($data['lock_institutions'] ?? true),
                    'requires_signature' => (bool) ($data['requires_signature'] ?? true),
                    'attendance_pdf_columns' => $data['attendance_pdf_columns'] ?? null,
                    'status' => $data['status'] ?? EventStatusEnum::ACTIVE->value,
                    'created_by' => $actor->id,
                    'list_maker_id' => $data['list_maker_id'] ?? $actor->id,
                    'attendance_pdf_place' => isset($data['attendance_pdf_place']) && trim((string) $data['attendance_pdf_place']) !== ''
                        ? trim((string) $data['attendance_pdf_place'])
                        : null,
                    'attendance_pdf_date' => $data['attendance_pdf_date'] ?? null,
                ]);

                if (array_key_exists('requirements', $data) && is_array($data['requirements'])) {
                    $this->syncRequirements($event, $data['requirements'], $actor, $request);
                }

                if (array_key_exists('institution_quotas', $data) && is_array($data['institution_quotas'])) {
                    $this->syncInstitutionQuotas($event, $data['institution_quotas']);
                }

                AuditLogger::record(
                    $request,
                    $actor,
                    'CREATE',
                    'events',
                    $event->id,
                    $satker->id,
                    $event->only(['event_code', 'title', 'event_date', 'status']),
                );

                return $event;
            });
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Event $event, array $data, User $actor, ?Request $request = null): Event
    {
        $hasRequirements = array_key_exists('requirements', $data);
        $requirementsPayload = $hasRequirements && is_array($data['requirements']) ? $data['requirements'] : null;
        unset($data['requirements']);

        $hasQuotas = array_key_exists('institution_quotas', $data);
        $quotasPayload = $hasQuotas && is_array($data['institution_quotas']) ? $data['institution_quotas'] : null;
        unset($data['institution_quotas']);

        $before = $event->only([
            'title',
            'description',
            'event_date',
            'start_time',
            'end_time',
            'location',
            'unit_id',
            'max_participants',
            'invitation_mode',
            'lock_institutions',
            'requires_signature',
            'status',
            'list_maker_id',
            'attendance_pdf_place',
            'attendance_pdf_date',
        ]);

        return DB::transaction(function () use ($event, $data, $before, $requirementsPayload, $quotasPayload, $actor, $request): Event {
            $event->update($data);

            if ($requirementsPayload !== null) {
                $this->syncRequirements($event, $requirementsPayload, $actor, $request);
            }

            if ($quotasPayload !== null) {
                $this->syncInstitutionQuotas($event, $quotasPayload);
            }

            if ($before['status'] !== EventStatusEnum::COMPLETED && $event->status === EventStatusEnum::COMPLETED) {
                $this->feedbackNotificationService->sendForCompletedEvent($event);
            }

            AuditLogger::record(
                $request,
                $actor,
                'UPDATE',
                'events',
                $event->id,
                $event->satker_id,
                ['before' => $before, 'after' => $event->only(array_keys($before))],
            );

            return $event->refresh();
        });
    }

    /**
     * Mark an event as COMPLETED and optionally upload post-event requirement files/links (e.g. Notula, Dokumentasi Foto).
     *
     * @param  array<array-key, UploadedFile|null>  $filesByRequirementId
     * @param  array<array-key, array<int, UploadedFile>|UploadedFile|null>  $multiFilesByRequirementId
     * @param  array<array-key, string|null>  $linksByRequirementId
     */
    public function complete(
        Event $event,
        array $filesByRequirementId,
        User $actor,
        ?Request $request = null,
        array $multiFilesByRequirementId = [],
        array $linksByRequirementId = [],
    ): Event {
        return DB::transaction(function () use (
            $event,
            $filesByRequirementId,
            $multiFilesByRequirementId,
            $linksByRequirementId,
            $actor,
            $request,
        ): Event {
            $previousStatus = $event->status->value;
            $event->update([
                'status' => EventStatusEnum::COMPLETED,
            ]);

            $candidateIds = array_unique(array_filter(
                array_merge(
                    array_keys($filesByRequirementId),
                    array_keys($multiFilesByRequirementId),
                    array_keys($linksByRequirementId),
                ),
                fn (mixed $id): bool => is_numeric($id),
            ));

            $uploadedTitles = [];
            foreach ($candidateIds as $requirementId) {
                $requirement = EventRequirement::withoutGlobalScope(SatkerScope::class)
                    ->where('event_id', $event->id)
                    ->where('id', (int) $requirementId)
                    ->first();

                if (! $requirement instanceof EventRequirement) {
                    continue;
                }

                $files = [];
                $singleFile = $filesByRequirementId[$requirementId] ?? null;
                if ($singleFile instanceof UploadedFile) {
                    $files[] = $singleFile;
                }

                $rawMulti = $multiFilesByRequirementId[$requirementId] ?? null;
                if (is_array($rawMulti)) {
                    foreach ($rawMulti as $item) {
                        if ($item instanceof UploadedFile) {
                            $files[] = $item;
                        }
                    }
                } elseif ($rawMulti instanceof UploadedFile) {
                    $files[] = $rawMulti;
                }

                $rawLink = $linksByRequirementId[$requirementId] ?? null;
                $cleanLink = is_string($rawLink) && trim($rawLink) !== '' ? trim($rawLink) : null;

                if ($files === [] && $cleanLink === null) {
                    continue;
                }

                $this->uploadRequirementContent(
                    $requirement,
                    $files,
                    $cleanLink,
                    $cleanLink !== null,
                    $actor,
                    null,
                    $request,
                    false,
                );
                $uploadedTitles[] = $requirement->title;
            }

            if ($previousStatus !== EventStatusEnum::COMPLETED->value) {
                $this->feedbackNotificationService->sendForCompletedEvent($event);
            }

            AuditLogger::record(
                $request,
                $actor,
                'COMPLETE_EVENT',
                'events',
                $event->id,
                $event->satker_id,
                [
                    'previous_status' => $previousStatus,
                    'new_status' => EventStatusEnum::COMPLETED->value,
                    'uploaded_documents' => $uploadedTitles,
                ],
            );

            return $event->refresh();
        });
    }

    /**
     * Add a single dynamic requirement item to an existing event.
     *
     * @param  array<string, mixed>  $data
     * @param  array<int, UploadedFile>  $files
     */
    public function addRequirement(
        Event $event,
        array $data,
        User $actor,
        ?UploadedFile $file = null,
        ?Request $request = null,
        array $files = [],
    ): EventRequirement {
        return DB::transaction(function () use ($event, $data, $actor, $file, $request, $files): EventRequirement {
            $nextSort = (int) EventRequirement::withoutGlobalScope(SatkerScope::class)
                ->where('event_id', $event->id)
                ->max('sort_order') + 1;

            $requirement = EventRequirement::query()->create([
                'satker_id' => $event->satker_id,
                'event_id' => $event->id,
                'title' => trim((string) $data['title']),
                'category' => strtoupper(trim((string) ($data['category'] ?? 'CUSTOM'))),
                'stage' => (string) ($data['stage'] ?? EventRequirementStageEnum::PRE_EVENT->value),
                'is_required' => (bool) ($data['is_required'] ?? true),
                'sort_order' => $nextSort,
                'notes' => isset($data['notes']) && trim((string) $data['notes']) !== '' ? trim((string) $data['notes']) : null,
            ]);

            $allFiles = array_values(array_filter(
                array_merge($file instanceof UploadedFile ? [$file] : [], $files),
                fn (mixed $item): bool => $item instanceof UploadedFile,
            ));
            $externalUrl = isset($data['external_url']) && is_string($data['external_url']) && trim($data['external_url']) !== ''
                ? trim($data['external_url'])
                : null;

            if ($allFiles !== [] || $externalUrl !== null) {
                $this->uploadRequirementContent(
                    $requirement,
                    $allFiles,
                    $externalUrl,
                    $externalUrl !== null,
                    $actor,
                    $requirement->notes,
                    $request,
                    false,
                );
            }

            AuditLogger::record(
                $request,
                $actor,
                'ADD_EVENT_REQUIREMENT',
                'event_requirements',
                $requirement->id,
                $event->satker_id,
                [
                    'event_id' => $event->id,
                    'title' => $requirement->title,
                    'stage' => $requirement->stage->value,
                    'has_file' => $requirement->isUploaded(),
                ],
            );

            return $requirement->refresh();
        });
    }

    /**
     * Upload one or more files and/or save an external link for an event requirement.
     *
     * @param  array<int, UploadedFile>  $files
     */
    public function uploadRequirementContent(
        EventRequirement $requirement,
        array $files,
        ?string $externalUrl,
        bool $hasExternalUrlInput,
        User $actor,
        ?string $notes = null,
        ?Request $request = null,
        bool $recordAudit = true,
    ): EventRequirement {
        $validFiles = array_values(array_filter(
            $files,
            fn (mixed $item): bool => $item instanceof UploadedFile,
        ));
        $cleanUrl = $externalUrl !== null && trim($externalUrl) !== '' ? trim($externalUrl) : null;
        $cleanNotes = $notes !== null ? (trim($notes) !== '' ? trim($notes) : null) : $requirement->notes;

        $useMultiFiles = $requirement->supportsMultiFilesAndLink()
            || count($validFiles) > 1
            || $requirement->files()->exists();

        $storedFilenames = [];

        if ($useMultiFiles) {
            foreach ($validFiles as $file) {
                $stored = $this->storePhysicalRequirementFile($requirement, $file);
                EventRequirementFile::query()->create([
                    'satker_id' => $requirement->satker_id,
                    'event_requirement_id' => $requirement->id,
                    'file_path' => $stored['path'],
                    'original_filename' => $stored['original_filename'],
                    'mime_type' => $stored['mime_type'],
                    'file_size' => $stored['file_size'],
                    'uploaded_by' => $actor->id,
                    'uploaded_at' => now(),
                ]);
                $storedFilenames[] = $stored['original_filename'];
            }

            $updates = [
                'notes' => $cleanNotes,
            ];

            if ($hasExternalUrlInput) {
                $updates['external_url'] = $cleanUrl;
            }

            if ($validFiles !== [] || ($hasExternalUrlInput && $cleanUrl !== null)) {
                $updates['uploaded_by'] = $actor->id;
                $updates['uploaded_at'] = now();
            }

            $requirement->update($updates);
        } else {
            $oldPath = $requirement->file_path;
            $updates = [
                'notes' => $cleanNotes,
            ];

            if ($hasExternalUrlInput) {
                $updates['external_url'] = $cleanUrl;
            }

            if (count($validFiles) === 1) {
                $stored = $this->storePhysicalRequirementFile($requirement, $validFiles[0]);
                $updates['file_path'] = $stored['path'];
                $updates['original_filename'] = $stored['original_filename'];
                $updates['mime_type'] = $stored['mime_type'];
                $updates['file_size'] = $stored['file_size'];
                $updates['uploaded_by'] = $actor->id;
                $updates['uploaded_at'] = now();
                $storedFilenames[] = $stored['original_filename'];

                $requirement->update($updates);

                if ($oldPath !== null && $oldPath !== '' && $oldPath !== $stored['path']) {
                    Storage::disk(self::STORAGE_DISK)->delete($oldPath);
                }
            } else {
                if ($hasExternalUrlInput && $cleanUrl !== null) {
                    $updates['uploaded_by'] = $actor->id;
                    $updates['uploaded_at'] = now();
                }

                $requirement->update($updates);
            }
        }

        $requirement->refresh();

        if (! $requirement->isUploaded()) {
            $requirement->update([
                'uploaded_by' => null,
                'uploaded_at' => null,
            ]);
        }

        if ($recordAudit) {
            AuditLogger::record(
                $request,
                $actor,
                'UPLOAD_EVENT_DOCUMENT',
                'event_requirements',
                $requirement->id,
                $requirement->satker_id,
                [
                    'event_id' => $requirement->event_id,
                    'title' => $requirement->title,
                    'filenames' => $storedFilenames,
                    'external_url' => $requirement->external_url,
                ],
            );
        }

        return $requirement->refresh();
    }

    public function uploadRequirementFile(
        EventRequirement $requirement,
        UploadedFile $file,
        User $actor,
        ?string $notes = null,
        ?Request $request = null,
        bool $recordAudit = true,
    ): EventRequirement {
        return $this->uploadRequirementContent(
            $requirement,
            [$file],
            null,
            false,
            $actor,
            $notes,
            $request,
            $recordAudit,
        );
    }

    public function removeRequirementFileItem(
        EventRequirement $requirement,
        EventRequirementFile $fileItem,
        User $actor,
        ?Request $request = null,
    ): EventRequirement {
        $oldPath = $fileItem->file_path;
        $oldFilename = $fileItem->original_filename;

        $fileItem->delete();

        if ($oldPath !== '') {
            Storage::disk(self::STORAGE_DISK)->delete($oldPath);
        }

        $requirement->refresh();
        if (! $requirement->isUploaded()) {
            $requirement->update([
                'uploaded_by' => null,
                'uploaded_at' => null,
            ]);
        }

        AuditLogger::record(
            $request,
            $actor,
            'DELETE_EVENT_DOCUMENT',
            'event_requirements',
            $requirement->id,
            $requirement->satker_id,
            [
                'event_id' => $requirement->event_id,
                'title' => $requirement->title,
                'removed_filename' => $oldFilename,
            ],
        );

        return $requirement->refresh();
    }

    public function removeRequirementFile(
        EventRequirement $requirement,
        User $actor,
        ?Request $request = null,
    ): EventRequirement {
        $oldPath = $requirement->file_path;
        $oldFilename = $requirement->original_filename;
        $childPaths = $requirement->files()->pluck('file_path')->all();

        $requirement->files()->delete();

        $requirement->update([
            'file_path' => null,
            'original_filename' => null,
            'mime_type' => null,
            'file_size' => null,
            'external_url' => null,
            'uploaded_by' => null,
            'uploaded_at' => null,
        ]);

        $pathsToDelete = array_values(array_filter(
            array_merge($oldPath !== null && $oldPath !== '' ? [$oldPath] : [], $childPaths),
            fn (mixed $p): bool => is_string($p) && $p !== '',
        ));

        if ($pathsToDelete !== []) {
            Storage::disk(self::STORAGE_DISK)->delete($pathsToDelete);
        }

        AuditLogger::record(
            $request,
            $actor,
            'DELETE_EVENT_DOCUMENT',
            'event_requirements',
            $requirement->id,
            $requirement->satker_id,
            [
                'event_id' => $requirement->event_id,
                'title' => $requirement->title,
                'removed_filename' => $oldFilename,
                'removed_files_count' => count($pathsToDelete),
            ],
        );

        return $requirement->refresh();
    }

    public function deleteRequirement(
        EventRequirement $requirement,
        User $actor,
        ?Request $request = null,
    ): void {
        $oldPath = $requirement->file_path;
        $childPaths = $requirement->files()->pluck('file_path')->all();
        $requirementId = $requirement->id;
        $satkerId = $requirement->satker_id;
        $eventId = $requirement->event_id;
        $title = $requirement->title;

        $requirement->delete();

        $pathsToDelete = array_values(array_filter(
            array_merge($oldPath !== null && $oldPath !== '' ? [$oldPath] : [], $childPaths),
            fn (mixed $p): bool => is_string($p) && $p !== '',
        ));

        if ($pathsToDelete !== []) {
            Storage::disk(self::STORAGE_DISK)->delete($pathsToDelete);
        }

        AuditLogger::record(
            $request,
            $actor,
            'DELETE_EVENT_REQUIREMENT',
            'event_requirements',
            $requirementId,
            $satkerId,
            [
                'event_id' => $eventId,
                'title' => $title,
            ],
        );
    }

    /**
     * Clean up all stored requirement files before deleting an event.
     */
    public function deleteAllRequirementFiles(Event $event): void
    {
        $requirementIds = EventRequirement::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $event->id)
            ->pluck('id');

        $singlePaths = EventRequirement::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $event->id)
            ->whereNotNull('file_path')
            ->pluck('file_path')
            ->all();

        $childPaths = $requirementIds->isNotEmpty()
            ? EventRequirementFile::withoutGlobalScope(SatkerScope::class)
                ->whereIn('event_requirement_id', $requirementIds)
                ->pluck('file_path')
                ->all()
            : [];

        $paths = array_values(array_filter(
            array_merge($singlePaths, $childPaths),
            fn (mixed $p): bool => is_string($p) && $p !== '',
        ));

        if ($paths !== []) {
            Storage::disk(self::STORAGE_DISK)->delete($paths);
        }
    }

    /**
     * Store a single uploaded file physically on disk and return metadata.
     *
     * @return array{path: string, original_filename: string, mime_type: string|null, file_size: int|null}
     */
    private function storePhysicalRequirementFile(EventRequirement $requirement, UploadedFile $file): array
    {
        $extension = Str::lower($file->getClientOriginalExtension() ?: ($file->guessExtension() ?? 'bin'));
        $directory = sprintf('event-documents/%d/%d', $requirement->satker_id, $requirement->event_id);
        $storedName = Str::uuid()->toString().'.'.$extension;
        $storedPath = $file->storeAs($directory, $storedName, self::STORAGE_DISK);

        if (! is_string($storedPath) || $storedPath === '') {
            throw new \RuntimeException('Gagal menyimpan file dokumen kegiatan.');
        }

        return [
            'path' => $storedPath,
            'original_filename' => mb_substr($file->getClientOriginalName(), 0, 255),
            'mime_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize() ?: null,
        ];
    }

    /**
     * Sync dynamic requirements array on event create/update.
     *
     * @param  array<array-key, mixed>  $items
     */
    private function syncRequirements(Event $event, array $items, User $actor, ?Request $request = null): void
    {
        $existing = EventRequirement::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $event->id)
            ->get()
            ->keyBy('id');

        $retainedIds = [];
        $sortOrder = 0;

        foreach ($items as $index => $rawItem) {
            if (! is_array($rawItem)) {
                continue;
            }

            $title = trim((string) ($rawItem['title'] ?? ''));
            if ($title === '') {
                continue;
            }

            $itemId = isset($rawItem['id']) && is_numeric($rawItem['id']) ? (int) $rawItem['id'] : null;
            $category = strtoupper(trim((string) ($rawItem['category'] ?? 'CUSTOM'))) ?: 'CUSTOM';
            $stage = (string) ($rawItem['stage'] ?? EventRequirementStageEnum::PRE_EVENT->value);
            $isRequired = (bool) ($rawItem['is_required'] ?? true);
            $notes = isset($rawItem['notes']) && trim((string) $rawItem['notes']) !== '' ? trim((string) $rawItem['notes']) : null;

            $uploadedFile = $rawItem['file'] ?? null;
            if (! $uploadedFile instanceof UploadedFile && $request instanceof Request) {
                $candidate = $request->file("requirements.{$index}.file");
                if ($candidate instanceof UploadedFile) {
                    $uploadedFile = $candidate;
                }
            }

            $multiFiles = [];
            $rawMulti = $rawItem['files'] ?? ($request instanceof Request ? $request->file("requirements.{$index}.files") : null);
            if (is_array($rawMulti)) {
                foreach ($rawMulti as $itemFile) {
                    if ($itemFile instanceof UploadedFile) {
                        $multiFiles[] = $itemFile;
                    }
                }
            }
            if ($uploadedFile instanceof UploadedFile) {
                array_unshift($multiFiles, $uploadedFile);
            }

            $externalUrl = isset($rawItem['external_url']) && is_string($rawItem['external_url']) && trim($rawItem['external_url']) !== ''
                ? trim($rawItem['external_url'])
                : null;
            $hasExternalUrl = array_key_exists('external_url', $rawItem);

            if ($itemId !== null && $existing->has($itemId)) {
                /** @var EventRequirement $record */
                $record = $existing->get($itemId);
                $record->update([
                    'title' => $title,
                    'category' => $category,
                    'stage' => $stage,
                    'is_required' => $isRequired,
                    'sort_order' => $sortOrder,
                    'notes' => $notes,
                ]);
            } else {
                $record = EventRequirement::query()->create([
                    'satker_id' => $event->satker_id,
                    'event_id' => $event->id,
                    'title' => $title,
                    'category' => $category,
                    'stage' => $stage,
                    'is_required' => $isRequired,
                    'sort_order' => $sortOrder,
                    'notes' => $notes,
                ]);
            }

            if ($multiFiles !== [] || ($hasExternalUrl && $externalUrl !== null)) {
                $this->uploadRequirementContent(
                    $record,
                    $multiFiles,
                    $externalUrl,
                    $hasExternalUrl,
                    $actor,
                    $notes,
                    $request,
                    false,
                );
            }

            $retainedIds[] = $record->id;
            $sortOrder++;
        }

        foreach ($existing as $existingRecord) {
            if (! in_array($existingRecord->id, $retainedIds, true)) {
                $oldPath = $existingRecord->file_path;
                $childPaths = $existingRecord->files()->pluck('file_path')->all();
                $existingRecord->delete();
                $pathsToDelete = array_values(array_filter(
                    array_merge($oldPath !== null && $oldPath !== '' ? [$oldPath] : [], $childPaths),
                    fn (mixed $p): bool => is_string($p) && $p !== '',
                ));
                if ($pathsToDelete !== []) {
                    Storage::disk(self::STORAGE_DISK)->delete($pathsToDelete);
                }
            }
        }
    }

    /**
     * Sync institution quotas array on event create/update.
     *
     * @param  array<array-key, mixed>  $items
     */
    public function syncInstitutionQuotas(Event $event, array $items): void
    {
        $existing = EventInstitutionQuota::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $event->id)
            ->get()
            ->keyBy('id');

        $retainedIds = [];
        $seenNames = [];

        foreach ($items as $rawItem) {
            if (! is_array($rawItem)) {
                continue;
            }

            $name = trim((string) ($rawItem['institution_name'] ?? ''));
            if ($name === '') {
                continue;
            }

            $lowerName = mb_strtolower($name);
            if (isset($seenNames[$lowerName])) {
                continue;
            }
            $seenNames[$lowerName] = true;

            $quota = max(1, (int) ($rawItem['quota'] ?? 1));
            $itemId = isset($rawItem['id']) && is_numeric($rawItem['id']) ? (int) $rawItem['id'] : null;

            if ($itemId !== null && $existing->has($itemId)) {
                /** @var EventInstitutionQuota $record */
                $record = $existing->get($itemId);
                $record->update([
                    'institution_name' => mb_substr($name, 0, 255),
                    'quota' => $quota,
                ]);
                $retainedIds[] = $record->id;
            } else {
                $byName = EventInstitutionQuota::withoutGlobalScope(SatkerScope::class)
                    ->where('event_id', $event->id)
                    ->where('institution_name', mb_substr($name, 0, 255))
                    ->first();

                if ($byName instanceof EventInstitutionQuota) {
                    $byName->update(['quota' => $quota]);
                    $retainedIds[] = $byName->id;
                } else {
                    $created = EventInstitutionQuota::query()->create([
                        'satker_id' => $event->satker_id,
                        'event_id' => $event->id,
                        'institution_name' => mb_substr($name, 0, 255),
                        'quota' => $quota,
                    ]);
                    $retainedIds[] = $created->id;
                }
            }
        }

        foreach ($existing as $existingQuota) {
            if (! in_array($existingQuota->id, $retainedIds, true)) {
                $existingQuota->delete();
            }
        }
    }

    private function generateEventCode(Satker $satker, string $year): string
    {
        $prefix = sprintf('EVT-%s-%s-', $satker->code, $year);

        $latestCode = Event::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('event_code', 'like', $prefix.'%')
            ->lockForUpdate()
            ->orderByDesc('event_code')
            ->value('event_code');

        $nextNumber = 1;
        if (is_string($latestCode) && str_starts_with($latestCode, $prefix)) {
            $suffix = substr($latestCode, strlen($prefix));
            if (is_numeric($suffix)) {
                $nextNumber = (int) $suffix + 1;
            }
        }

        return $prefix.str_pad((string) $nextNumber, 3, '0', STR_PAD_LEFT);
    }
}
