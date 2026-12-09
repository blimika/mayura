<?php

namespace App\Http\Controllers;

use App\Models\Satker;
use App\Services\VisitService;
use App\Support\QrCodeRenderer;
use Illuminate\Http\JsonResponse;
use Inertia\Inertia;
use Inertia\Response;

class PublicQueueDisplayController extends Controller
{
    public function show(Satker $satker, VisitService $visitService): Response
    {
        abort_unless($satker->is_active, 404);

        $guestbookUrl = route('public.guestbook.create', $satker);

        return Inertia::render('public/display-antrian', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'slug' => $satker->slug,
                'name' => $satker->name,
                'address' => $satker->address,
                'phone' => $satker->phone,
                'email' => $satker->email,
                'logo_url' => $satker->logo_url,
            ],
            'initialQueueStatus' => $visitService->getDailyQueueStatus($satker),
            'guestbookUrl' => $guestbookUrl,
            'guestbookQrDataUri' => QrCodeRenderer::render($guestbookUrl, 'svg', true),
        ]);
    }

    public function status(Satker $satker, VisitService $visitService): JsonResponse
    {
        abort_unless($satker->is_active, 404);

        return response()->json($visitService->getDailyQueueStatus($satker));
    }
}
