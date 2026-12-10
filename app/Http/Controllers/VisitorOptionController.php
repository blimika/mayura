<?php

namespace App\Http\Controllers;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use App\Services\VisitorOptionService;
use App\Support\AuditLogger;
use App\Support\SatkerContext;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class VisitorOptionController extends Controller
{
    public function index(Request $request, VisitorOptionService $optionService): Response
    {
        $this->authorizeAdmin($request);

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        return Inertia::render('profile-options/index', [
            'satker' => [
                'id' => $satker->id,
                'code' => $satker->code,
                'name' => $satker->name,
            ],
            'occupations' => $optionService->occupationsFor($satker),
            'educations' => $optionService->educationsFor($satker),
            'defaultOccupations' => $optionService->defaultOccupations(),
            'defaultEducations' => $optionService->defaultEducations(),
            'isCustomOccupations' => is_array($satker->occupation_options) && count($satker->occupation_options) > 0,
            'isCustomEducations' => is_array($satker->education_options) && count($satker->education_options) > 0,
        ]);
    }

    public function update(Request $request, VisitorOptionService $optionService): RedirectResponse
    {
        $actor = $this->authorizeAdmin($request);

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);

        $validated = $request->validate([
            'occupations' => ['required', 'array', 'min:1', 'max:50'],
            'occupations.*' => ['required', 'string', 'min:2', 'max:80'],
            'educations' => ['required', 'array', 'min:1', 'max:50'],
            'educations.*' => ['required', 'string', 'min:2', 'max:80'],
        ], [
            'occupations.required' => 'Daftar pilihan pekerjaan minimal berisi 1 opsi.',
            'occupations.min' => 'Daftar pilihan pekerjaan minimal berisi 1 opsi.',
            'occupations.*.required' => 'Nama pilihan pekerjaan tidak boleh kosong.',
            'occupations.*.min' => 'Nama pilihan pekerjaan minimal 2 karakter.',
            'occupations.*.max' => 'Nama pilihan pekerjaan maksimal 80 karakter.',
            'educations.required' => 'Daftar pilihan pendidikan minimal berisi 1 opsi.',
            'educations.min' => 'Daftar pilihan pendidikan minimal berisi 1 opsi.',
            'educations.*.required' => 'Nama pilihan pendidikan tidak boleh kosong.',
            'educations.*.min' => 'Nama pilihan pendidikan minimal 2 karakter.',
            'educations.*.max' => 'Nama pilihan pendidikan maksimal 80 karakter.',
        ]);

        $occupations = $optionService->sanitize($validated['occupations']);
        $educations = $optionService->sanitize($validated['educations']);

        if (count($occupations) === 0 || count($educations) === 0) {
            return back()->withErrors([
                'occupations' => 'Pastikan daftar pilihan pekerjaan dan pendidikan tidak kosong.',
            ]);
        }

        $before = [
            'occupation_options' => $satker->occupation_options,
            'education_options' => $satker->education_options,
        ];

        $satker->update([
            'occupation_options' => $occupations,
            'education_options' => $educations,
        ]);

        AuditLogger::record(
            $request,
            $actor,
            'UPDATE_VISITOR_PROFILE_OPTIONS',
            'satkers',
            $satker->id,
            $satker->id,
            [
                'before' => $before,
                'after' => [
                    'occupation_options' => $occupations,
                    'education_options' => $educations,
                ],
            ],
        );

        return to_route('profile-options.index')
            ->with('success', 'Pilihan Pekerjaan & Pendidikan pengunjung berhasil disimpan.');
    }

    public function reset(Request $request, string $group): RedirectResponse
    {
        $actor = $this->authorizeAdmin($request);

        $satker = $this->resolveEditableSatker();
        abort_unless($satker instanceof Satker, 404);
        abort_unless(in_array($group, ['occupations', 'educations'], true), 404);

        $column = $group === 'occupations' ? 'occupation_options' : 'education_options';
        $before = $satker->{$column};

        $satker->update([
            $column => null,
        ]);

        AuditLogger::record(
            $request,
            $actor,
            'RESET_VISITOR_PROFILE_OPTIONS',
            'satkers',
            $satker->id,
            $satker->id,
            [
                'group' => $group,
                'before' => $before,
            ],
        );

        $label = $group === 'occupations' ? 'Pekerjaan' : 'Pendidikan Terakhir';

        return to_route('profile-options.index')
            ->with('success', "Pilihan {$label} dikembalikan ke daftar default.");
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
