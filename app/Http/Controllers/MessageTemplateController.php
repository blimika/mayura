<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Models\MessageTemplate;
use App\Models\Satker;
use App\Models\Scopes\SatkerScope;
use App\Models\User;
use App\Services\MessageTemplateService;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MessageTemplateController extends Controller
{
    public function index(Request $request, MessageTemplateService $templateService): Response
    {
        $this->authorizeAdmin($request);

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        return Inertia::render('message-templates/index', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'name' => $satker->name,
                'app_name' => filled($satker->app_name) ? $satker->app_name : (string) config('app.name', 'MAYURA'),
                'address' => $satker->address,
                'phone' => $satker->phone,
            ],
            'templates' => $templateService->listForSatker($satker),
        ]);
    }

    public function update(
        Request $request,
        string $channel,
        string $templateKey,
        MessageTemplateService $templateService,
    ): RedirectResponse {
        $actor = $this->authorizeAdmin($request);

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);
        abort_unless($templateService->hasTemplate($channel, $templateKey), 404);

        $isEmail = $channel === MessageTemplateService::CHANNEL_EMAIL;

        $validated = $request->validate([
            'subject' => $isEmail ? ['required', 'string', 'max:255'] : ['nullable', 'string', 'max:255'],
            'body' => ['required', 'string', 'min:10', 'max:4000'],
        ], [
            'subject.required' => 'Subjek email wajib diisi.',
            'subject.max' => 'Subjek email maksimal 255 karakter.',
            'body.required' => 'Isi pesan wajib diisi.',
            'body.min' => 'Isi pesan terlalu pendek (minimal 10 karakter).',
            'body.max' => 'Isi pesan maksimal 4000 karakter.',
        ]);

        $subject = $isEmail ? trim((string) $validated['subject']) : null;
        $body = trim((string) $validated['body']);

        $existing = MessageTemplate::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('channel', $channel)
            ->where('template_key', $templateKey)
            ->first();

        $before = $existing ? [
            'subject' => $existing->subject,
            'body' => $existing->body,
        ] : null;

        $record = MessageTemplate::withoutGlobalScope(SatkerScope::class)->updateOrCreate(
            [
                'satker_id' => $satker->id,
                'channel' => $channel,
                'template_key' => $templateKey,
            ],
            [
                'subject' => $subject,
                'body' => $body,
                'updated_by' => $actor->id,
            ],
        );

        AuditLogger::record(
            $request,
            $actor,
            'UPDATE_MESSAGE_TEMPLATE',
            'message_templates',
            $record->id,
            $satker->id,
            [
                'channel' => $channel,
                'template_key' => $templateKey,
                'before' => $before,
                'after' => [
                    'subject' => $record->subject,
                    'body' => $record->body,
                ],
            ],
        );

        $channelLabel = $isEmail ? 'Email' : 'WhatsApp';

        return to_route('message-templates.index')
            ->with('success', "Template pesan {$channelLabel} ({$templateKey}) berhasil disimpan.");
    }

    public function reset(
        Request $request,
        string $channel,
        string $templateKey,
        MessageTemplateService $templateService,
    ): RedirectResponse {
        $actor = $this->authorizeAdmin($request);

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);
        abort_unless($templateService->hasTemplate($channel, $templateKey), 404);

        $existing = MessageTemplate::withoutGlobalScope(SatkerScope::class)
            ->where('satker_id', $satker->id)
            ->where('channel', $channel)
            ->where('template_key', $templateKey)
            ->first();

        if ($existing instanceof MessageTemplate) {
            $deletedId = $existing->id;
            $existing->delete();

            AuditLogger::record(
                $request,
                $actor,
                'RESET_MESSAGE_TEMPLATE',
                'message_templates',
                $deletedId,
                $satker->id,
                [
                    'channel' => $channel,
                    'template_key' => $templateKey,
                ],
            );
        }

        $channelLabel = $channel === MessageTemplateService::CHANNEL_EMAIL ? 'Email' : 'WhatsApp';

        return to_route('message-templates.index')
            ->with('success', "Template pesan {$channelLabel} ({$templateKey}) dikembalikan ke format default.");
    }

    private function authorizeAdmin(Request $request): User
    {
        $actor = $request->user();
        abort_unless(
            $actor instanceof User && $actor->hasAnyRole([RoleEnum::SUPER_ADMIN->value, RoleEnum::ADMIN->value]),
            403,
        );

        return $actor;
    }

    private function resolveEditableSatker(): ?Satker
    {
        return SatkerContext::current() ?? SatkerContext::primarySatker();
    }
}
