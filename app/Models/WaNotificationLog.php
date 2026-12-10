<?php

namespace App\Models;

use App\Concerns\BelongsToSatker;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use Database\Factories\WaNotificationLogFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $satker_id
 * @property string $recipient_phone
 * @property WaTemplateTypeEnum $template_type
 * @property string $message_body
 * @property string|null $file_url
 * @property string|null $file_path
 * @property WaLogStatusEnum $status
 * @property Carbon|null $sent_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'satker_id',
    'recipient_phone',
    'template_type',
    'message_body',
    'file_url',
    'file_path',
    'status',
    'sent_at',
])]
class WaNotificationLog extends Model
{
    use BelongsToSatker;

    /** @use HasFactory<WaNotificationLogFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'template_type' => WaTemplateTypeEnum::class,
            'status' => WaLogStatusEnum::class,
            'sent_at' => 'datetime',
        ];
    }
}
