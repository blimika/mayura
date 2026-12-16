<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\EventRequirementStageEnum;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property int $event_id
 * @property string $title
 * @property string $category
 * @property EventRequirementStageEnum $stage
 * @property bool $is_required
 * @property int $sort_order
 * @property string|null $file_path
 * @property string|null $original_filename
 * @property string|null $mime_type
 * @property int|null $file_size
 * @property string|null $external_url
 * @property string|null $notes
 * @property int|null $uploaded_by
 * @property Carbon|null $uploaded_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'event_id',
    'title',
    'category',
    'stage',
    'is_required',
    'sort_order',
    'file_path',
    'original_filename',
    'mime_type',
    'file_size',
    'external_url',
    'notes',
    'uploaded_by',
    'uploaded_at',
])]
class EventRequirement extends Model
{
    use BelongsToSatker;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'stage' => EventRequirementStageEnum::class,
            'is_required' => 'boolean',
            'sort_order' => 'integer',
            'file_size' => 'integer',
            'uploaded_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    /**
     * @return HasMany<EventRequirementFile, $this>
     */
    public function files(): HasMany
    {
        return $this->hasMany(EventRequirementFile::class, 'event_requirement_id')
            ->orderBy('id');
    }

    public function isDocumentation(): bool
    {
        $category = strtoupper(trim($this->category));
        $title = strtolower(trim($this->title));

        return $category === 'DOKUMENTASI'
            || str_contains($title, 'dokumentasi')
            || str_contains($title, 'foto');
    }

    public function isMaterial(): bool
    {
        $category = strtoupper(trim($this->category));
        $title = strtolower(trim($this->title));

        return $category === 'MATERI'
            || str_contains($title, 'materi')
            || str_contains($title, 'paparan');
    }

    public function supportsMultiFilesAndLink(): bool
    {
        return $this->isDocumentation() || $this->isMaterial();
    }

    public function isOfficialInvitation(): bool
    {
        $category = strtoupper(trim($this->category));
        $title = strtolower(trim($this->title));

        return $category === 'UNDANGAN_RESMI'
            || str_contains($title, 'undangan resmi');
    }

    public function hasUploadedFile(): bool
    {
        return $this->file_path !== null && trim($this->file_path) !== '';
    }

    public function isUploaded(): bool
    {
        if ($this->file_path !== null && trim($this->file_path) !== '') {
            return true;
        }

        if ($this->external_url !== null && trim($this->external_url) !== '') {
            return true;
        }

        if ($this->relationLoaded('files')) {
            return $this->files->isNotEmpty();
        }

        return $this->files()->exists();
    }
}
