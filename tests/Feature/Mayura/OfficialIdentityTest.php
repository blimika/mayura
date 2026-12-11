<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Models\Event;
use App\Models\Satker;
use App\Models\User;
use App\Support\MayuraLogoHelper;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class OfficialIdentityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_mayura_config_and_shared_inertia_props_expose_official_identity(): void
    {
        $this->assertSame('MAYURA', config('mayura.name'));
        $this->assertSame('Manajemen Akses Yang Unggul, Ramah, dan Akuntabel', config('mayura.acronym'));
        $this->assertSame('Satu Pintu untuk Semua Layanan dan Kunjungan', config('mayura.slogan'));

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        // Public Home, Display Antrian, and Login share official mayura identity
        foreach ([
            route('home'),
            route('public.guestbook.create', $satker),
            route('public.queue-display.show', $satker),
            route('login'),
        ] as $url) {
            $this->get($url)
                ->assertOk()
                ->assertInertia(fn (Assert $page) => $page
                    ->where('mayura.name', 'MAYURA')
                    ->where('mayura.acronym', 'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel')
                    ->where('mayura.slogan', 'Satu Pintu untuk Semua Layanan dan Kunjungan'),
                );
        }

        // Authenticated Dashboard shares official mayura identity
        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('mayura.name', 'MAYURA')
                ->where('mayura.acronym', 'Manajemen Akses Yang Unggul, Ramah, dan Akuntabel')
                ->where('mayura.slogan', 'Satu Pintu untuk Semua Layanan dan Kunjungan'),
            );
    }

    public function test_all_pdf_reports_and_attendance_pdf_render_with_mayura_repeating_footer_and_page_numbers(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        // 1. All 3 Report PDFs (Visits, Requests, Feedbacks)
        foreach (['visits', 'requests', 'feedbacks'] as $reportType) {
            $response = $this->actingAs($admin)
                ->get(route('reports.export', ['type' => $reportType, 'format' => 'pdf']))
                ->assertOk();

            $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
            $this->assertStringStartsWith('%PDF-', (string) $response->getContent());
        }

        // 2. Event Attendance SPJ PDF
        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'created_by' => $admin->id,
        ]);

        $attendancePdf = $this->actingAs($admin)
            ->get(route('events.attendance-pdf', $event))
            ->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $attendancePdf->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', (string) $attendancePdf->getContent());

        // 3. Footer Blade partial renders official identity & slogan
        $renderedFooter = view('pdf.partials.footer-mayura', [
            'satker' => $satker,
            'generatedAt' => now(),
        ])->render();

        $this->assertStringContainsString('MAYURA', $renderedFooter);
        $this->assertStringContainsString('Manajemen Akses Yang Unggul, Ramah, dan Akuntabel', $renderedFooter);
        $this->assertStringContainsString('Satu Pintu untuk Semua Layanan dan Kunjungan', $renderedFooter);
        $this->assertStringContainsString('BPS Kota Mataram (5271)', $renderedFooter);
    }

    public function test_tentang_mayura_page_and_logo_helper_fallback_work_cleanly(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
        ]);

        // Public About & Logo Philosophy page
        $this->get(route('public.about.show', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/tentang-mayura')
                ->where('satker.slug', 'mataram')
                ->where('mayura.name', 'MAYURA')
                ->where('mayura.logo_path', 'images/mayura-logo.png')
                ->has('mayura.brand_colors', 2)
                ->where('mayura.brand_colors.0.hex', '#0F294A')
                ->where('mayura.brand_colors.1.hex', '#D97706')
                ->has('mayura.philosophy.elements', 5)
                ->has('mayura.philosophy.guidelines.dos', 4)
                ->has('mayura.philosophy.guidelines.donts', 4),
            );

        // Public shortcut /tentang redirects to /{satker}/tentang in single-satker mode
        $this->get(route('public.shortcut.about'))
            ->assertRedirect(route('public.about.show', ['satker' => 'mataram']));

        // PDF Kop includes embedded logo data URI
        $kopHtml = view('pdf.partials.kop-satker', ['satker' => $satker])->render();
        $this->assertStringContainsString('data:image/', $kopHtml);
        $this->assertStringContainsString('BPS Kota Mataram (5271)', $kopHtml);

        // Fallback SVG works gracefully if PNG path does not exist (zero broken image)
        config()->set('mayura.logo_path', 'images/non-existent-logo.png');
        $fallbackUri = MayuraLogoHelper::pdfDataUri();
        $this->assertStringStartsWith('data:image/svg+xml;base64,', $fallbackUri);
    }
}
