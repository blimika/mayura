<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DocumentationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_guest_can_only_access_public_visitor_guide_and_cannot_access_internal_guide_or_presentation(): void
    {
        Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'bps_website_url' => 'https://mataramkota.bps.go.id',
        ]);

        // Guest visiting /panduan receives ONLY the Portal Pengunjung module (no internal Admin/Operator/Viewer modules)
        $this->get(route('guide.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('guide/index')
                ->where('isPublicOnly', true)
                ->where('guide.meta.satker_code', '5271')
                ->has('guide.modules', 1)
                ->where('guide.modules.0.id', 'public')
                ->has('guide.permission_matrix', 0),
            );

        // Guest can download Portal Pengunjung PDF (default or ?module=public)
        $publicPdf = $this->get(route('guide.pdf', ['module' => 'public', 'download' => 1]))
            ->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $publicPdf->headers->get('content-type'));
        $this->assertStringStartsWith('%PDF-', (string) $publicPdf->getContent());

        $defaultGuestPdf = $this->get(route('guide.pdf'))
            ->assertOk();
        $this->assertStringStartsWith('%PDF-', (string) $defaultGuestPdf->getContent());

        // Guest requesting internal PDF modules is redirected to login
        foreach (['all', 'admin', 'operator', 'viewer'] as $internalModule) {
            $this->get(route('guide.pdf', ['module' => $internalModule]))
                ->assertRedirect(route('login'));
        }

        // Guest cannot access Presentation web, PDF, or PPTX
        $this->get(route('presentation.index'))->assertRedirect(route('login'));
        $this->get(route('presentation.pdf'))->assertRedirect(route('login'));
        $this->get(route('presentation.pptx'))->assertRedirect(route('login'));
    }

    public function test_authenticated_staff_can_access_full_guide_and_all_pdf_modules(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'bps_website_url' => 'https://mataramkota.bps.go.id',
        ]);

        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $this->actingAs($operator)
            ->get(route('guide.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('guide/index')
                ->where('isPublicOnly', false)
                ->where('guide.meta.satker_code', '5271')
                ->has('guide.modules', 4),
            );

        foreach (['all', 'admin', 'operator', 'viewer', 'public'] as $module) {
            $response = $this->actingAs($operator)
                ->get(route('guide.pdf', ['module' => $module, 'download' => 1]))
                ->assertOk();

            $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
            $this->assertStringStartsWith('%PDF-', (string) $response->getContent());
        }
    }

    public function test_authenticated_staff_can_access_presentation_web_pdf_and_pptx_exports(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'bps_website_url' => 'https://mataramkota.bps.go.id',
        ]);

        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $this->actingAs($viewer)
            ->get(route('presentation.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('presentation/index')
                ->where('presentation.meta.satker_code', '5271')
                ->has('presentation.slides', 12),
            );

        foreach (['all', 'pengunjung', 'operator'] as $audience) {
            $response = $this->actingAs($viewer)
                ->get(route('presentation.pdf', ['audience' => $audience, 'download' => 1]))
                ->assertOk();

            $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
            $this->assertStringStartsWith('%PDF-', (string) $response->getContent());
        }

        $expectedCounts = [
            'all' => 12,
            'pengunjung' => 7,
            'operator' => 8,
        ];

        foreach ($expectedCounts as $audience => $expectedSlideCount) {
            $response = $this->actingAs($viewer)
                ->get(route('presentation.pptx', ['audience' => $audience]))
                ->assertOk();

            $this->assertStringContainsString(
                'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                (string) $response->headers->get('content-type'),
            );

            $binary = (string) $response->getContent();
            $this->assertStringStartsWith("PK\x03\x04", $binary);

            $tmp = tempnam(sys_get_temp_dir(), 'test_pptx_');
            $this->assertNotFalse($tmp);
            file_put_contents($tmp, $binary);

            $zip = new \ZipArchive;
            $this->assertTrue($zip->open($tmp) === true);

            for ($i = 0; $i < $zip->numFiles; $i++) {
                $name = (string) $zip->getNameIndex($i);
                $content = (string) $zip->getFromIndex($i);
                $dom = new \DOMDocument;
                $this->assertTrue($dom->loadXML($content), "Invalid XML in {$name}");
            }

            $this->assertNotFalse($zip->locateName('ppt/presentation.xml'));
            $this->assertNotFalse($zip->locateName("ppt/slides/slide{$expectedSlideCount}.xml"));
            $this->assertFalse($zip->locateName('ppt/slides/slide'.($expectedSlideCount + 1).'.xml'));

            $slide1 = (string) $zip->getFromName('ppt/slides/slide1.xml');
            $this->assertStringContainsString('BPS Kota Mataram', $slide1);

            $zip->close();
            @unlink($tmp);
        }
    }
}
