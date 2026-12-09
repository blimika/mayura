<?php

namespace App\Services;

use App\Enums\EventRequirementStageEnum;
use App\Enums\EventStatusEnum;
use App\Models\Event;
use App\Models\EventRequirement;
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
                    'status' => $data['status'] ?? EventStatusEnum::ACTIVE->value,
                    'created_by' => $actor->id,
                ]);

                if (array_key_exists('requirements', $data) && is_array($data['requirements'])) {
                    $this->syncRequirements($event, $data['requirements'], $actor, $request);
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

        $before = $event->only(['title', 'description', 'event_date', 'start_time', 'end_time', 'location', 'unit_id', 'status']);

        return DB::transaction(function () use ($event, $data, $before, $requirementsPayload, $actor, $request): Event {
            $event->update($data);

            if ($requirementsPayload !== null) {
                $this->syncRequirements($event, $requirementsPayload, $actor, $request);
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
     * Mark an event as COMPLETED and optionally upload post-event requirement files (e.g. Notula Kegiatan).
     *
     * @param  array<array-key, UploadedFile|null>  $filesByRequirementId
     */
    public function complete(
        Event $event,
        array $filesByRequirementId,
        User $actor,
        ?Request $request = null,
    ): Event {
        return DB::transaction(function () use ($event, $filesByRequirementId, $actor, $request): Event {
            $previousStatus = $event->status->value;
            $event->update([
                'status' => EventStatusEnum::COMPLETED,
            ]);

            $uploadedTitles = [];
            foreach ($filesByRequirementId as $requirementId => $file) {
                if (! $file instanceof UploadedFile || ! is_numeric($requirementId)) {
                    continue;
                }

                $requirement = EventRequirement::withoutGlobalScope(SatkerScope::class)
                    ->where('event_id', $event->id)
                    ->where('id', (int) $requirementId)
                    ->first();

                if ($requirement instanceof EventRequirement) {
                    $this->uploadRequirementFile($requirement, $file, $actor, null, $request, false);
                    $uploadedTitles[] = $requirement->title;
                }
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
     */
    public function addRequirement(
        Event $event,
        array $data,
        User $actor,
        ?UploadedFile $file = null,
        ?Request $request = null,
    ): EventRequirement {
        return DB::transaction(function () use ($event, $data, $actor, $file, $request): EventRequirement {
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

            if ($file instanceof UploadedFile) {
                $this->uploadRequirementFile($requirement, $file, $actor, $requirement->notes, $request, false);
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

    public function uploadRequirementFile(
        EventRequirement $requirement,
        UploadedFile $file,
        User $actor,
        ?string $notes = null,
        ?Request $request = null,
        bool $recordAudit = true,
    ): EventRequirement {
        $oldPath = $requirement->file_path;

        $extension = Str::lower($file->getClientOriginalExtension() ?: ($file->guessExtension() ?? 'bin'));
        $directory = sprintf('event-documents/%d/%d', $requirement->satker_id, $requirement->event_id);
        $storedName = Str::uuid()->toString().'.'.$extension;
        $storedPath = $file->storeAs($directory, $storedName, self::STORAGE_DISK);

        if (! is_string($storedPath) || $storedPath === '') {
            throw new \RuntimeException('Gagal menyimpan file dokumen kegiatan.');
        }

        $requirement->update([
            'file_path' => $storedPath,
            'original_filename' => mb_substr($file->getClientOriginalName(), 0, 255),
            'mime_type' => $file->getClientMimeType(),
            'file_size' => $file->getSize() ?: null,
            'notes' => $notes !== null ? (trim($notes) !== '' ? trim($notes) : null) : $requirement->notes,
            'uploaded_by' => $actor->id,
            'uploaded_at' => now(),
        ]);

        if ($oldPath !== null && $oldPath !== '' && $oldPath !== $storedPath) {
            Storage::disk(self::STORAGE_DISK)->delete($oldPath);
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
                    'filename' => $requirement->original_filename,
                ],
            );
        }

        return $requirement->refresh();
    }

    public function removeRequirementFile(
        EventRequirement $requirement,
        User $actor,
        ?Request $request = null,
    ): EventRequirement {
        $oldPath = $requirement->file_path;
        $oldFilename = $requirement->original_filename;

        $requirement->update([
            'file_path' => null,
            'original_filename' => null,
            'mime_type' => null,
            'file_size' => null,
            'uploaded_by' => null,
            'uploaded_at' => null,
        ]);

        if ($oldPath !== null && $oldPath !== '') {
            Storage::disk(self::STORAGE_DISK)->delete($oldPath);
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

    public function deleteRequirement(
        EventRequirement $requirement,
        User $actor,
        ?Request $request = null,
    ): void {
        $oldPath = $requirement->file_path;
        $requirementId = $requirement->id;
        $satkerId = $requirement->satker_id;
        $eventId = $requirement->event_id;
        $title = $requirement->title;

        $requirement->delete();

        if ($oldPath !== null && $oldPath !== '') {
            Storage::disk(self::STORAGE_DISK)->delete($oldPath);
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
        $paths = EventRequirement::withoutGlobalScope(SatkerScope::class)
            ->where('event_id', $event->id)
            ->whereNotNull('file_path')
            ->pluck('file_path')
            ->filter(fn (mixed $p): bool => is_string($p) && $p !== '')
            ->all();

        if ($paths !== []) {
            Storage::disk(self::STORAGE_DISK)->delete($paths);
        }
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

            if ($uploadedFile instanceof UploadedFile) {
                $this->uploadRequirementFile($record, $uploadedFile, $actor, $notes, $request, false);
            }

            $retainedIds[] = $record->id;
            $sortOrder++;
        }

        foreach ($existing as $existingRecord) {
            if (! in_array($existingRecord->id, $retainedIds, true)) {
                $oldPath = $existingRecord->file_path;
                $existingRecord->delete();
                if ($oldPath !== null && $oldPath !== '') {
                    Storage::disk(self::STORAGE_DISK)->delete($oldPath);
                }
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
