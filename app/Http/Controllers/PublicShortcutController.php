<?php

namespace App\Http\Controllers;

use App\Models\Satker;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class PublicShortcutController extends Controller
{
    public function guestbook(Request $request): RedirectResponse
    {
        return $this->redirectToPrimary($request, 'public.guestbook.create');
    }

    public function requests(Request $request): RedirectResponse
    {
        return $this->redirectToPrimary($request, 'public.requests.create');
    }

    public function tracking(Request $request): RedirectResponse
    {
        return $this->redirectToPrimary($request, 'public.tracking.index');
    }

    public function feedback(Request $request): RedirectResponse
    {
        return $this->redirectToPrimary($request, 'public.feedback.create');
    }

    public function queueDisplay(Request $request): RedirectResponse
    {
        return $this->redirectToPrimary($request, 'public.queue-display.show');
    }

    public function about(Request $request): RedirectResponse
    {
        return $this->redirectToPrimary($request, 'public.about.show');
    }

    private function redirectToPrimary(Request $request, string $routeName): RedirectResponse
    {
        abort_if(SatkerContext::isMultiSatkerEnabled(), 404);

        $primarySatker = SatkerContext::primarySatker();
        abort_unless($primarySatker instanceof Satker, 404);

        return to_route($routeName, [
            'satker' => $primarySatker->slug,
            ...$request->query(),
        ]);
    }
}
