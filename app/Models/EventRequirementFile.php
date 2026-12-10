<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property int $event_requirement_id
 * @property string $file_path
 * @property string $original_filename
 * @property string|null $mime_type
 * @property int|null $file_size
 * @property int|null $uploaded_by
 * @property Carbon|null $uploaded_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'event_requirement_id',
    'file_path',
    'original_filename',
    'mime_type',
    'file_size',
    'uploaded_by',
    'uploaded_at',
])]
class EventRequirementFile extends Model
{
    use BelongsToSatker;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
            'uploaded_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<EventRequirement, $this>
     */
    public function requirement(): BelongsTo
    {
        return $this->belongsTo(EventRequirement::class, 'event_requirement_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function isImage(): bool
    {
        if (is_string($this->mime_type) && str_starts_with(strtolower($this->mime_type), 'image/')) {
            return true;
        }

        $ext = strtolower(pathinfo($this->original_filename, PATHINFO_EXTENSION));

        return in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true);
    }
}
