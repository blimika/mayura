<?php

namespace App\Http\Controllers;

use App\Enums\CheckinStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Exports\InvitationsTemplateExport;
use App\Http\Requests\Event\ImportInvitationsRequest;
use App\Http\Requests\Event\StoreInvitationRequest;
use App\Imports\InvitationsImport;
use App\Models\Event;
use App\Models\EventRequirement;
use App\Models\Invitation;
use App\Models\Scopes\SatkerScope;
use App\Models\User;
use App\Services\EventService;
use App\Services\InvitationService;
use App\Support\AuditLogger;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class InvitationController extends Controller
{
    public function store(
        StoreInvitationRequest $request,
        Event $event,
        InvitationService $invitationService,
    ): RedirectResponse {
        $this->authorize('manageParticipants', $event);

        $invitation = $invitationService->addParticipant(
            $event,
            $request->validated(),
            $request->user(),
            $request,
        );

        return back()->with(
            'success',
            "Peserta {$invitation->invitee_name} ditambahkan (Kode: {$invitation->invite_code}).",
        );
    }

    public function downloadTemplate(): BinaryFileResponse
    {
        $this->authorize('create', Invitation::class);

        return Excel::download(
            new InvitationsTemplateExport,
            'template-impor-undangan.xlsx',
        );
    }

    public function import(
        ImportInvitationsRequest $request,
        Event $event,
        InvitationService $invitationService,
    ): RedirectResponse {
        $this->authorize('manageParticipants', $event);

        $import = new InvitationsImport;
        Excel::import($import, $request->file('file'));

        $rows = $import->rows();
        if ($rows === []) {
            return back()->with(
                'error',
                'Tidak ada baris valid yang ditemukan. Pastikan kolom invitee_name, invitee_institution, dan invitee_phone_wa terisi.',
            );
        }

        /** @var User $actor */
        $actor = $request->user();
        $result = $invitationService->importParticipants($event, $rows, $actor, $request);

        $quotaNote = $result['quota_reached'] ? ' (batas kuota peserta event tercapai).' : '.';

        return back()->with(
            'success',
            "Impor selesai: {$result['imported']} peserta ditambahkan, {$result['skipped']} baris dilewati/duplikat{$quotaNote}",
        );
    }

    public function qr(
        Request $request,
        Invitation $invitation,
        InvitationService $invitationService,
    ): HttpResponse {
        $this->authorize('view', $invitation);

        $format = strtolower($request->string('format', 'svg')->toString());
        $isPng = $format === 'png';
        $content = $invitationService->renderQrCode($invitation, $isPng ? 'png' : 'svg');
        $mimeType = $isPng ? 'image/png' : 'image/svg+xml';
        $extension = $isPng ? 'png' : 'svg';

        $headers = ['Content-Type' => $mimeType];
        if ($request->boolean('download')) {
            $headers['Content-Disposition'] = "attachment; filename=\"qr-{$invitation->invite_code}.{$extension}\"";
        }

        return response($content, 200, $headers);
    }

    public function publicQrPng(
        string $token,
        InvitationService $invitationService,
    ): HttpResponse {
        $invitation = Invitation::withoutGlobalScope(SatkerScope::class)
            ->where('qr_token', $token)
            ->firstOrFail();

        $content = $invitationService->renderQrCode($invitation, 'png');

        return response($content, 200, [
            'Content-Type' => 'image/png',
            'Content-Disposition' => "inline; filename=\"qr-{$invitation->invite_code}.png\"",
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }

    public function publicOfficialDocument(
        string $token,
        InvitationService $invitationService,
    ): StreamedResponse {
        $invitation = Invitation::withoutGlobalScope(SatkerScope::class)
            ->with(['event.requirements'])
            ->where('qr_token', $token)
            ->firstOrFail();

        $requirement = $invitationService->resolveOfficialInvitationRequirement($invitation->event);
        abort_unless($requirement instanceof EventRequirement && $requirement->hasUploadedFile(), 404);

        $disk = Storage::disk(EventService::STORAGE_DISK);
        $path = (string) $requirement->file_path;
        abort_unless($disk->exists($path), 404);

        $filename = $requirement->original_filename ?: basename($path);
        $headers = [
            'Content-Disposition' => "inline; filename=\"{$filename}\"",
            'Cache-Control' => 'public, max-age=3600',
        ];
        if (filled($requirement->mime_type)) {
            $headers['Content-Type'] = (string) $requirement->mime_type;
        }

        return $disk->response($path, $filename, $headers);
    }

    public function queueWa(
        Request $request,
        Invitation $invitation,
        InvitationService $invitationService,
    ): RedirectResponse {
        $this->authorize('sendWa', $invitation);

        $log = $invitationService->queueWhatsApp($invitation, $request->user(), $request);

        if ($log->status === WaLogStatusEnum::FAILED) {
            return back()->with(
                'error',
                "Pengiriman undangan WhatsApp untuk {$invitation->invitee_name} ({$invitation->invite_code}) gagal. Periksa konfigurasi WA Gateway.",
            );
        }

        $invitation->refresh();
        $channelNote = $invitation->email_sent_at !== null ? 'WhatsApp (QR PNG) & Email' : 'WhatsApp (QR PNG)';

        return back()->with(
            'success',
            "Undangan {$channelNote} untuk {$invitation->invitee_name} ({$invitation->invite_code}) berhasil dikirim.",
        );
    }

    public function storeSignature(
        Request $request,
        Invitation $invitation,
        InvitationService $invitationService,
    ): RedirectResponse {
        $this->authorize('verify', Invitation::class);

        $validated = $request->validate([
            'signature_data' => ['required', 'string'],
        ], [
            'signature_data.required' => 'Tanda tangan peserta wajib diisi terlebih dahulu.',
        ]);

        $invitationService->saveSignature(
            $invitation,
            (string) $validated['signature_data'],
            $request->user(),
            $request,
        );

        return back()->with(
            'success',
            "Tanda tangan peserta {$invitation->invitee_name} ({$invitation->invite_code}) berhasil disimpan.",
        );
    }

    public function showSignature(Invitation $invitation): HttpResponse
    {
        $this->authorize('view', $invitation);
        abort_unless($invitation->hasSignature(), 404);

        $disk = Storage::disk(InvitationService::QR_STORAGE_DISK);
        $path = (string) $invitation->signature_path;
        abort_unless($disk->exists($path), 404);

        return response((string) $disk->get($path), 200, [
            'Content-Type' => 'image/png',
            'Content-Disposition' => "inline; filename=\"ttd-{$invitation->invite_code}.png\"",
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }

    public function queueAllWa(
        Request $request,
        Event $event,
        InvitationService $invitationService,
    ): RedirectResponse {
        $this->authorize('manageParticipants', $event);

        /** @var User $actor */
        $actor = $request->user();
        $queuedCount = $invitationService->queueAllWhatsApp($event, $actor, $request);

        return back()->with(
            'success',
            "{$queuedCount} undangan WhatsApp berhasil diantrekan.",
        );
    }

    public function destroy(Request $request, Invitation $invitation): RedirectResponse
    {
        $this->authorize('delete', $invitation);

        $deletedId = $invitation->id;
        $satkerId = $invitation->satker_id;
        $name = $invitation->invitee_name;
        $inviteCode = $invitation->invite_code;
        $wasCheckedIn = $invitation->checkin_status === CheckinStatusEnum::HADIR;
        $signaturePath = $invitation->hasSignature() ? (string) $invitation->signature_path : null;
        $publicFilesToDelete = [];
        $deletedVisitsCount = 0;

        DB::transaction(function () use ($invitation, &$publicFilesToDelete, &$deletedVisitsCount): void {
            $linkedVisits = $invitation->visits()->whereNull('linked_request_id')->get();
            $deletedVisitsCount = $linkedVisits->count();

            foreach ($linkedVisits as $visit) {
                foreach ([$visit->photo_url, $visit->attachment_url] as $publicUrl) {
                    if (is_string($publicUrl) && str_starts_with($publicUrl, '/storage/')) {
                        $relativePath = substr($publicUrl, strlen('/storage/'));
                        if ($relativePath !== '') {
                            $publicFilesToDelete[] = $relativePath;
                        }
                    }
                }
                $visit->delete();
            }

            $invitation->delete();
        });

        if ($signaturePath !== null) {
            Storage::disk(InvitationService::QR_STORAGE_DISK)->delete($signaturePath);
        }

        foreach ($publicFilesToDelete as $relativePath) {
            Storage::disk('public')->delete($relativePath);
        }

        AuditLogger::record(
            $request,
            $request->user(),
            'DELETE',
            'invitations',
            $deletedId,
            $satkerId,
            [
                'invitee_name' => $name,
                'invite_code' => $inviteCode,
                'was_checked_in' => $wasCheckedIn,
                'deleted_visits_count' => $deletedVisitsCount,
            ],
        );

        return back()->with('success', "Peserta {$name} berhasil dihapus dari daftar undangan.");
    }
}
