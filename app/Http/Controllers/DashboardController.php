<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\AnalyticsService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, AnalyticsService $analyticsService): Response
    {
        /** @var User $user */
        $user = $request->user();

        return Inertia::render('dashboard', $analyticsService->buildDashboardData($user));
    }
}
