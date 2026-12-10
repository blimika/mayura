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
 * @property string $channel
 * @property string $template_key
 * @property string|null $subject
 * @property string $body
 * @property int|null $updated_by
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'channel',
    'template_key',
    'subject',
    'body',
    'updated_by',
])]
class MessageTemplate extends Model
{
    use BelongsToSatker;

    /**
     * @return BelongsTo<User, $this>
     */
    public function editor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
