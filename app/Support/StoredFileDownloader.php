<?php

namespace App\Support;

use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class StoredFileDownloader
{
    /**
     * Stream/download a file stored via `/storage/...` path on the `public` disk or redirect external URLs.
     */
    public static function download(?string $fileUrl, ?string $downloadName = null): StreamedResponse|RedirectResponse
    {
        if (! is_string($fileUrl) || trim($fileUrl) === '') {
            abort(404, 'File tidak ditemukan.');
        }

        if (str_starts_with($fileUrl, '/storage/')) {
            $relativePath = substr($fileUrl, strlen('/storage/'));
            $disk = Storage::disk('public');

            if (! $disk->exists($relativePath)) {
                abort(404, 'Berkas tidak tersedia di penyimpanan.');
            }

            $filename = $downloadName ?: basename($relativePath);

            return $disk->download($relativePath, $filename);
        }

        return redirect()->away($fileUrl);
    }
}
