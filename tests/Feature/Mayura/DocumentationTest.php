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

    public function test_user_guide_web_and_pdf_endpoints_render_for_guests_and_staff(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'bps_website_url' => 'https://mataramkota.bps.go.id',
        ]);

        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        // Guest can access web User Guide
        $this->get(route('guide.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('guide/index')
                ->where('guide.meta.satker_code', '5271')
                ->has('guide.modules', 4),
            );

        // Staff can access full and per-module PDFs
        foreach (['all', 'admin', 'operator', 'viewer', 'public'] as $module) {
            $response = $this->actingAs($operator)
                ->get(route('guide.pdf', ['module' => $module, 'download' => 1]))
                ->assertOk();

            $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
            $this->assertStringStartsWith('%PDF-', (string) $response->getContent());
        }
    }

    public function test_presentation_web_and_pdf_endpoints_render_with_audience_filters(): void
    {
        Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'bps_website_url' => 'https://mataramkota.bps.go.id',
        ]);

        $this->get(route('presentation.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('presentation/index')
                ->where('presentation.meta.satker_code', '5271')
                ->has('presentation.slides', 12),
            );

        foreach (['all', 'pengunjung', 'operator'] as $audience) {
            $response = $this->get(route('presentation.pdf', ['audience' => $audience, 'download' => 1]))
                ->assertOk();

            $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
            $this->assertStringStartsWith('%PDF-', (string) $response->getContent());
        }
    }

    public function test_presentation_pptx_export_produces_valid_openxml_archive_for_all_audiences(): void
    {
        Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'bps_website_url' => 'https://mataramkota.bps.go.id',
        ]);

        $expectedCounts = [
            'all' => 12,
            'pengunjung' => 7,
            'operator' => 8,
        ];

        foreach ($expectedCounts as $audience => $expectedSlideCount) {
            $response = $this->get(route('presentation.pptx', ['audience' => $audience]))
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

            // Verify every XML entry inside the PPTX is well-formed XML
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
