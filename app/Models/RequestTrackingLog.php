<?php

namespace App\Models;

use App\Enums\RequestStatusEnum;
use Database\Factories\RequestTrackingLogFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $request_id
 * @property RequestStatusEnum|null $status_from
 * @property RequestStatusEnum $status_to
 * @property string|null $public_note
 * @property string|null $internal_note
 * @property bool $is_visible_to_visitor
 * @property int|null $updated_by
 * @property Carbon|null $created_at
 */
#[Fillable([
    'request_id',
    'status_from',
    'status_to',
    'public_note',
    'internal_note',
    'is_visible_to_visitor',
    'updated_by',
    'created_at',
])]
class RequestTrackingLog extends Model
{
    /** @use HasFactory<RequestTrackingLogFactory> */
    use HasFactory;

    public const null UPDATED_AT = null;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status_from' => RequestStatusEnum::class,
            'status_to' => RequestStatusEnum::class,
            'is_visible_to_visitor' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<ServiceRequest, $this>
     */
    public function serviceRequest(): BelongsTo
    {
        return $this->belongsTo(ServiceRequest::class, 'request_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
