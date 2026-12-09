<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\EventRequirementStageEnum;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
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

    public function isUploaded(): bool
    {
        return $this->file_path !== null && trim($this->file_path) !== '';
    }
}
