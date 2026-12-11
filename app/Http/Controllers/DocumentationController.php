<?php

namespace App\Http\Controllers;

use App\Models\Satker;
use App\Models\User;
use App\Support\MayuraDocumentation;
use App\Support\PdfFooterStamper;
use App\Support\PresentationPptxBuilder;
use App\Support\SatkerContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class DocumentationController extends Controller
{
    public function guide(Request $request): Response
    {
        $satker = $this->resolveSatker($request);
        $isAuthenticated = $request->user() instanceof User;
        $guide = $isAuthenticated
            ? MayuraDocumentation::userGuide($satker)
            : MayuraDocumentation::publicVisitorGuide($satker);

        return Inertia::render('guide/index', [
            'guide' => $guide,
            'isPublicOnly' => ! $isAuthenticated,
            'satker' => $this->formatSatker($satker),
        ]);
    }

    public function guidePdf(Request $request): HttpResponse|RedirectResponse
    {
        $satker = $this->resolveSatker($request);
        $actor = $request->user();
        $isAuthenticated = $actor instanceof User;

        $requestedModule = strtolower(trim($request->string('module', $isAuthenticated ? 'all' : 'public')->toString()));

        if (! $isAuthenticated && $requestedModule !== 'public') {
            return redirect()->guest(route('login'));
        }

        $allowedModules = $isAuthenticated
            ? ['all', 'admin', 'operator', 'viewer', 'public']
            : ['public'];

        $module = in_array($requestedModule, $allowedModules, true)
            ? $requestedModule
            : ($isAuthenticated ? 'all' : 'public');

        $guide = $isAuthenticated
            ? MayuraDocumentation::userGuide($satker)
            : MayuraDocumentation::publicVisitorGuide($satker);

        $modules = $module === 'all'
            ? $guide['modules']
            : array_values(array_filter(
                $guide['modules'],
                fn (array $item): bool => $item['id'] === $module,
            ));

        $moduleLabel = match ($module) {
            'admin' => 'Modul Admin',
            'operator' => 'Modul Operator',
            'viewer' => 'Modul Viewer',
            'public' => 'Portal Pengunjung',
            default => 'Lengkap (Admin, Operator, Viewer & Pengunjung)',
        };

        $pdf = Pdf::loadView('pdf.user-guide', [
            'satker' => $satker,
            'guide' => $guide,
            'modules' => $modules,
            'selectedModule' => $module,
            'moduleLabel' => $moduleLabel,
            'generatedBy' => $isAuthenticated ? $actor->full_name : 'Portal Publik MAYURA',
            'generatedAt' => now(),
        ])->setPaper('a4', 'portrait');

        PdfFooterStamper::stampPageNumbers($pdf);

        $slug = $module === 'all' ? 'lengkap' : ($module === 'public' ? 'portal-pengunjung' : "modul-{$module}");
        $filename = "pedoman-penggunaan-mayura-{$slug}.pdf";

        if ($request->boolean('download')) {
            return $pdf->download($filename);
        }

        return $pdf->stream($filename);
    }

    public function presentation(Request $request): Response
    {
        $satker = $this->resolveSatker($request);
        $presentation = MayuraDocumentation::presentation($satker);

        return Inertia::render('presentation/index', [
            'presentation' => $presentation,
            'satker' => $this->formatSatker($satker),
        ]);
    }

    public function presentationPdf(Request $request): HttpResponse
    {
        $satker = $this->resolveSatker($request);
        $presentation = MayuraDocumentation::presentation($satker);

        $audience = strtolower(trim($request->string('audience', 'all')->toString()));
        if (! in_array($audience, ['all', 'pengunjung', 'operator'], true)) {
            $audience = 'all';
        }

        $slides = $audience === 'all'
            ? $presentation['slides']
            : array_values(array_filter(
                $presentation['slides'],
                fn (array $slide): bool => $slide['audience'] === 'all' || $slide['audience'] === $audience,
            ));

        $pdf = Pdf::loadView('pdf.presentation', [
            'satker' => $satker,
            'presentation' => $presentation,
            'slides' => $slides,
            'generatedAt' => now(),
        ])->setPaper('a4', 'landscape');

        $suffix = $audience === 'all' ? 'lengkap' : $audience;
        $filename = "materi-presentasi-mayura-{$suffix}.pdf";

        if ($request->boolean('download')) {
            return $pdf->download($filename);
        }

        return $pdf->stream($filename);
    }

    public function presentationPptx(Request $request, PresentationPptxBuilder $pptxBuilder): HttpResponse
    {
        $satker = $this->resolveSatker($request);
        $presentation = MayuraDocumentation::presentation($satker);

        $audience = strtolower(trim($request->string('audience', 'all')->toString()));
        if (! in_array($audience, ['all', 'pengunjung', 'operator'], true)) {
            $audience = 'all';
        }

        $slides = $audience === 'all'
            ? $presentation['slides']
            : array_values(array_filter(
                $presentation['slides'],
                fn (array $slide): bool => $slide['audience'] === 'all' || $slide['audience'] === $audience,
            ));

        $binary = $pptxBuilder->build($presentation, $slides);
        $suffix = $audience === 'all' ? 'lengkap' : $audience;
        $filename = "materi-presentasi-mayura-{$suffix}.pptx";

        return response($binary, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Content-Length' => (string) strlen($binary),
            'Cache-Control' => 'no-store, no-cache',
        ]);
    }

    private function resolveSatker(Request $request): ?Satker
    {
        $user = $request->user();
        if ($user instanceof User) {
            return SatkerContext::current() ?? $user->satker ?? SatkerContext::primarySatker();
        }

        return SatkerContext::primarySatker()
            ?? Satker::query()->where('is_active', true)->orderBy('id')->first();
    }

    /**
     * @return array<string, mixed>|null
     */
    private function formatSatker(?Satker $satker): ?array
    {
        if (! $satker instanceof Satker) {
            return null;
        }

        return [
            'id' => $satker->id,
            'code' => $satker->code,
            'slug' => $satker->slug,
            'name' => $satker->name,
            'address' => $satker->address,
            'phone' => $satker->phone,
            'email' => $satker->email,
            'bps_website_url' => $satker->bps_website_url,
            'logo_url' => $satker->logo_url,
        ];
    }
}
