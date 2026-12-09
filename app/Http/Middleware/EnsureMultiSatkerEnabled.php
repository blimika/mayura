<?php

namespace App\Http\Middleware;

use App\Support\SatkerContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMultiSatkerEnabled
{
    /**
     * Block access to multi-satker management endpoints when single-satker mode is active.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(SatkerContext::isMultiSatkerEnabled(), 404);

        return $next($request);
    }
}
