<?php

namespace App\Http\Middleware;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use App\Support\SatkerContext;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $multiSatker = SatkerContext::isMultiSatkerEnabled();
        $isSuperAdmin = $user instanceof User && $user->hasRole(RoleEnum::SUPER_ADMIN);
        $activeSatker = $user instanceof User ? SatkerContext::current() : null;
        $brandingSatker = $activeSatker ?? SatkerContext::primarySatker();
        $appName = $brandingSatker instanceof Satker && filled($brandingSatker->app_name)
            ? $brandingSatker->app_name
            : (string) config('mayura.name', config('app.name', 'MAYURA'));

        if ($user instanceof User) {
            $user->loadMissing(['roles', 'satker', 'unit']);
        }

        $logoPath = ltrim((string) config('mayura.logo_path', 'images/mayura-logo.png'), '/');
        $logoUrl = $logoPath !== '' && is_file(public_path($logoPath))
            ? '/'.$logoPath
            : null;

        return [
            ...parent::share($request),
            'name' => $appName,
            'mayura' => [
                'name' => $appName,
                'acronym' => (string) config('mayura.acronym', 'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel'),
                'slogan' => (string) config('mayura.slogan', 'Satu Pintu untuk Semua Layanan dan Kunjungan'),
                'logo_path' => $logoPath,
                'logo_url' => $logoUrl,
                'brand_colors' => config('mayura.brand_colors', []),
                'philosophy' => config('mayura.philosophy', []),
            ],
            'auth' => [
                'user' => $user instanceof User ? [
                    'id' => $user->id,
                    'satker_id' => $user->satker_id,
                    'unit_id' => $user->unit_id,
                    'nip' => $user->nip,
                    'username' => $user->username,
                    'full_name' => $user->full_name,
                    'name' => $user->full_name,
                    'email' => $user->email,
                    'phone_wa' => $user->phone_wa,
                    'is_active' => $user->is_active,
                    'email_verified_at' => $user->email_verified_at,
                    'two_factor_enabled' => $user->two_factor_confirmed_at !== null,
                    'created_at' => $user->created_at,
                    'updated_at' => $user->updated_at,
                    'roles' => $user->getRoleNames()->values()->all(),
                    'permissions' => $user->getAllPermissions()->pluck('name')->values()->all(),
                    'satker' => $user->satker ? [
                        'id' => $user->satker->id,
                        'code' => $user->satker->code,
                        'slug' => $user->satker->slug,
                        'name' => $user->satker->name,
                        'is_active' => $user->satker->is_active,
                    ] : null,
                    'unit' => $user->unit ? [
                        'id' => $user->unit->id,
                        'code' => $user->unit->code,
                        'name' => $user->unit->name,
                        'is_pst' => $user->unit->is_pst,
                    ] : null,
                ] : null,
            ],
            'satkerContext' => [
                'multiSatker' => $multiSatker,
                'isSuperAdmin' => $isSuperAdmin,
                'activeSatker' => $activeSatker ? [
                    'id' => $activeSatker->id,
                    'code' => $activeSatker->code,
                    'slug' => $activeSatker->slug,
                    'name' => $activeSatker->name,
                    'is_active' => $activeSatker->is_active,
                ] : null,
                'availableSatkers' => ($multiSatker && $isSuperAdmin)
                    ? Satker::query()
                        ->orderBy('code')
                        ->get(['id', 'code', 'slug', 'name', 'is_active'])
                        ->map(fn (Satker $satker): array => [
                            'id' => $satker->id,
                            'code' => $satker->code,
                            'slug' => $satker->slug,
                            'name' => $satker->name,
                            'is_active' => $satker->is_active,
                        ])
                        ->values()
                        ->all()
                    : [],
            ],
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
