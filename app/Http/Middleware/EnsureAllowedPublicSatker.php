<?php

namespace App\Http\Middleware;

use App\Models\Satker;
use App\Support\SatkerContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAllowedPublicSatker
{
    /**
     * Restrict public slug routes to active satkers, and solely the primary satker in single-satker mode.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $satker = $request->route('satker');

        abort_unless(
            $satker instanceof Satker && SatkerContext::isPublicSatkerAllowed($satker),
            404,
        );

        return $next($request);
    }
}
