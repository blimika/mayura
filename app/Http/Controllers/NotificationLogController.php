<?php

namespace App\Http\Controllers;

use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\User;
use App\Models\WaNotificationLog;
use App\Services\WhatsAppService;
use App\Support\SatkerContext;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class NotificationLogController extends Controller
{
    public function index(Request $request, WhatsAppService $whatsAppService): Response
    {
        $this->authorize('viewAny', WaNotificationLog::class);

        /** @var User $actor */
        $actor = $request->user();

        $search = trim((string) $request->string('search'));
        $templateType = $request->string('template_type')->toString();
        $status = $request->string('status')->toString();

        $logs = WaNotificationLog::query()
            ->with('satker:id,code,name')
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $sub) use ($search): void {
                    $sub->where('recipient_phone', 'like', "%{$search}%")
                        ->orWhere('message_body', 'like', "%{$search}%");
                });
            })
            ->when(
                in_array($templateType, WaTemplateTypeEnum::values(), true),
                fn (Builder $query) => $query->where('template_type', $templateType),
            )
            ->when(
                in_array($status, WaLogStatusEnum::values(), true),
                fn (Builder $query) => $query->where('status', $status),
            )
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(20)
            ->withQueryString()
            ->through(fn (WaNotificationLog $log): array => [
                'id' => $log->id,
                'satker_id' => $log->satker_id,
                'recipient_phone' => $log->recipient_phone,
                'template_type' => $log->template_type->value,
                'template_type_label' => $log->template_type->label(),
                'message_body' => $log->message_body,
                'status' => $log->status->value,
                'status_label' => $log->status->label(),
                'sent_at' => $log->sent_at?->toIso8601String(),
                'created_at' => $log->created_at?->toIso8601String(),
                'can_retry' => $log->status !== WaLogStatusEnum::SENT && $actor->can('retry', $log),
                'satker' => $log->satker ? [
                    'id' => $log->satker->id,
                    'code' => $log->satker->code,
                    'name' => $log->satker->name,
                ] : null,
            ]);

        $stats = [
            'total' => WaNotificationLog::query()->count(),
            'sent' => WaNotificationLog::query()->where('status', WaLogStatusEnum::SENT->value)->count(),
            'failed' => WaNotificationLog::query()->where('status', WaLogStatusEnum::FAILED->value)->count(),
            'queued' => WaNotificationLog::query()->where('status', WaLogStatusEnum::QUEUED->value)->count(),
        ];

        $activeSatker = SatkerContext::current() ?? SatkerContext::primarySatker();
        $gateway = $whatsAppService->resolveGatewayConfig($activeSatker);

        return Inertia::render('notifications/index', [
            'logs' => $logs,
            'stats' => $stats,
            'driver' => $gateway['driver'],
            'webhookConfigured' => $gateway['webhook_url'] !== '',
            'filters' => [
                'search' => $search,
                'template_type' => $templateType,
                'status' => $status,
            ],
            'templateTypes' => array_map(
                fn (WaTemplateTypeEnum $type): array => [
                    'value' => $type->value,
                    'label' => $type->label(),
                ],
                WaTemplateTypeEnum::cases(),
            ),
            'statuses' => array_map(
                fn (WaLogStatusEnum $item): array => [
                    'value' => $item->value,
                    'label' => $item->label(),
                ],
                WaLogStatusEnum::cases(),
            ),
        ]);
    }

    public function retry(
        Request $request,
        WaNotificationLog $waNotificationLog,
        WhatsAppService $whatsAppService,
    ): RedirectResponse {
        $this->authorize('retry', $waNotificationLog);

        $updated = $whatsAppService->retry($waNotificationLog, $request->user(), $request);

        if ($updated->status === WaLogStatusEnum::SENT) {
            return back()->with('success', "Pesan WhatsApp ke {$updated->recipient_phone} berhasil dikirim ulang.");
        }

        return back()->with('error', "Pengiriman ulang ke {$updated->recipient_phone} gagal. Periksa konfigurasi WA gateway.");
    }
}
