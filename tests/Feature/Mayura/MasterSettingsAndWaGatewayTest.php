<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\AuditLog;
use App\Models\Satker;
use App\Models\User;
use App\Services\WhatsAppService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MasterSettingsAndWaGatewayTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_admin_can_update_app_satker_and_wa_gateway_settings_and_propagate_branding(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'address' => 'Alamat Lama',
            'phone' => '0370-621000',
        ]);

        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        // Operator and Viewer cannot access or mutate Master Data -> Settings
        $this->actingAs($operator)->get(route('master-settings.edit'))->assertForbidden();
        $this->actingAs($operator)->patch(route('master-settings.update'), [])->assertForbidden();
        $this->actingAs($operator)->post(route('master-settings.test-wa'), [])->assertForbidden();
        $this->actingAs($viewer)->get(route('master-settings.edit'))->assertForbidden();

        // Admin views Master Settings page
        $this->actingAs($admin)
            ->get(route('master-settings.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('master-settings/index')
                ->where('settings.name', 'BPS Kota Mataram')
                ->where('gatewayStatus.configured', false),
            );

        // Admin updates app name, satker identity, email, and WhatsApp gateway config
        $this->actingAs($admin)
            ->patch(route('master-settings.update'), [
                'app_name' => 'MAYURA Mataram',
                'name' => 'BPS Kota Mataram NTB',
                'address' => 'Jl. Jend. Sudirman No. 99, Mataram',
                'email' => 'bps5271@bps.go.id',
                'phone' => '0370-621999',
                'wa_gateway_url' => 'https://wa-mataram.test/api/send',
                'wa_gateway_api_key' => 'super-secret-wa-key-5271',
            ])
            ->assertRedirect(route('master-settings.edit'));

        $satker->refresh();
        $this->assertSame('MAYURA Mataram', $satker->app_name);
        $this->assertSame('BPS Kota Mataram NTB', $satker->name);
        $this->assertSame('Jl. Jend. Sudirman No. 99, Mataram', $satker->address);
        $this->assertSame('bps5271@bps.go.id', $satker->email);
        $this->assertSame('0370-621999', $satker->phone);
        $this->assertSame('https://wa-mataram.test/api/send', $satker->wa_gateway_url);
        $this->assertSame('super-secret-wa-key-5271', $satker->wa_gateway_api_key);

        // API key is stored encrypted at rest in database
        $rawApiKey = DB::table('satkers')->where('id', $satker->id)->value('wa_gateway_api_key');
        $this->assertIsString($rawApiKey);
        $this->assertNotSame('super-secret-wa-key-5271', $rawApiKey);

        // Audit log records settings change without leaking raw API key
        $audit = AuditLog::query()
            ->where('action', 'UPDATE_MASTER_SETTINGS')
            ->where('entity_id', $satker->id)
            ->firstOrFail();
        $this->assertStringNotContainsString('super-secret-wa-key-5271', (string) json_encode($audit->changes_json));

        // Public home page reflects updated app_name, satker info, and does not expose secret API key
        $homeResponse = $this->get(route('home'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('name', 'MAYURA Mataram')
                ->where('satker.name', 'BPS Kota Mataram NTB')
                ->where('satker.address', 'Jl. Jend. Sudirman No. 99, Mataram')
                ->where('satker.email', 'bps5271@bps.go.id'),
            );
        $this->assertStringNotContainsString('super-secret-wa-key-5271', $homeResponse->getContent());

        // WhatsAppService automatically routes through satker gateway URL even if .env driver is 'log'
        config(['services.whatsapp.driver' => 'log']);
        Http::fake([
            'https://wa-mataram.test/*' => Http::response(['status' => 'ok'], 200),
        ]);

        /** @var WhatsAppService $waService */
        $waService = app(WhatsAppService::class);
        $log = $waService->dispatch($satker, '081234569999', WaTemplateTypeEnum::PENGINGAT_SURVEI, 'Halo test gateway DB');

        $this->assertSame(WaLogStatusEnum::SENT, $log->status);
        Http::assertSent(fn ($request) => $request->url() === 'https://wa-mataram.test/api/send'
            && $request->hasHeader('X-API-KEY', 'super-secret-wa-key-5271')
            && $request->hasHeader('Accept', 'application/json')
            && $request['number'] === '6281234569999'
            && $request['type'] === 'text'
            && $request['message'] === 'Halo test gateway DB'
            && ! isset($request['url']));
    }

    public function test_admin_can_run_whatsapp_gateway_test_button_for_text_file_and_failure(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
            'wa_gateway_api_key' => 'key-test-123',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        Http::fake([
            'https://simawa.statsntb.id/*' => Http::sequence()
                ->push(['success' => true, 'message' => 'Terkirim'], 200)
                ->push(['success' => true, 'message' => 'Berkas URL terkirim'], 200)
                ->push(['success' => true, 'message' => 'Berkas upload terkirim'], 200)
                ->push(['error' => 'Unauthorized'], 401)
                ->push(['success' => false, 'message' => 'Device tidak terhubung'], 200),
        ]);

        // 1. Successful Test WA (text)
        $this->actingAs($admin)
            ->post(route('master-settings.test-wa'), [
                'test_phone' => '+62812-3456-7890',
                'test_type' => 'text',
                'test_message' => 'Uji coba kirim WA',
                'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
                'wa_gateway_api_key' => 'key-test-123',
            ])
            ->assertRedirect(route('master-settings.edit'))
            ->assertSessionHas('waTestResult.success', true)
            ->assertSessionHas('waTestResult.http_status', 200)
            ->assertSessionHas('waTestResult.phone', '6281234567890')
            ->assertSessionHas('waTestResult.type', 'text');

        // 2. Successful Test WA (file via URL)
        $this->actingAs($admin)
            ->post(route('master-settings.test-wa'), [
                'test_phone' => '081234567890',
                'test_type' => 'file',
                'test_file_url' => 'https://example.com/invoice-2026.pdf',
                'test_message' => 'Silakan unduh dokumen tagihan Anda terlampir.',
                'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
                'wa_gateway_api_key' => 'key-test-123',
            ])
            ->assertRedirect(route('master-settings.edit'))
            ->assertSessionHas('waTestResult.success', true)
            ->assertSessionHas('waTestResult.http_status', 200)
            ->assertSessionHas('waTestResult.phone', '6281234567890')
            ->assertSessionHas('waTestResult.type', 'file');

        // 2b. Successful Test WA (file via multipart upload)
        $fakePng = UploadedFile::fake()->createWithContent('qr-sample.png', "\x89PNG\r\n\x1a\nFAKEPNGDATA");
        $this->actingAs($admin)
            ->post(route('master-settings.test-wa'), [
                'test_phone' => '081234567890',
                'test_type' => 'file',
                'test_file' => $fakePng,
                'test_message' => 'Lampiran PNG fisik',
                'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
                'wa_gateway_api_key' => 'key-test-123',
            ])
            ->assertRedirect(route('master-settings.edit'))
            ->assertSessionHas('waTestResult.success', true)
            ->assertSessionHas('waTestResult.http_status', 200)
            ->assertSessionHas('waTestResult.phone', '6281234567890')
            ->assertSessionHas('waTestResult.type', 'file');

        // 3. Validation error if test_type=file without test_file_url
        $this->actingAs($admin)
            ->post(route('master-settings.test-wa'), [
                'test_phone' => '081234567890',
                'test_type' => 'file',
                'test_file_url' => '',
            ])
            ->assertSessionHasErrors('test_file_url');

        // 4. Failed Test WA (HTTP 401)
        $this->actingAs($admin)
            ->post(route('master-settings.test-wa'), [
                'test_phone' => '081234567890',
                'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
                'wa_gateway_api_key' => 'wrong-key',
            ])
            ->assertRedirect(route('master-settings.edit'))
            ->assertSessionHas('waTestResult.success', false)
            ->assertSessionHas('waTestResult.http_status', 401);

        // 5. Failed Test WA (HTTP 200 but JSON success: false)
        $this->actingAs($admin)
            ->post(route('master-settings.test-wa'), [
                'test_phone' => '081234567890',
                'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
                'wa_gateway_api_key' => 'key-test-123',
            ])
            ->assertRedirect(route('master-settings.edit'))
            ->assertSessionHas('waTestResult.success', false)
            ->assertSessionHas('waTestResult.http_status', 200);

        Http::assertSent(fn ($request) => $request->url() === 'https://simawa.statsntb.id/api/send'
            && ! $request->isMultipart()
            && $request->hasHeader('X-API-KEY', 'key-test-123')
            && $request->hasHeader('Accept', 'application/json')
            && $request['number'] === '6281234567890'
            && $request['type'] === 'text'
            && $request['message'] === 'Uji coba kirim WA'
            && ! isset($request['url']));

        Http::assertSent(fn ($request) => $request->url() === 'https://simawa.statsntb.id/api/send'
            && ! $request->isMultipart()
            && $request->hasHeader('X-API-KEY', 'key-test-123')
            && $request->hasHeader('Accept', 'application/json')
            && $request['number'] === '6281234567890'
            && $request['type'] === 'file'
            && $request['url'] === 'https://example.com/invoice-2026.pdf'
            && $request['message'] === 'Silakan unduh dokumen tagihan Anda terlampir.');

        Http::assertSent(function ($request): bool {
            if (
                $request->url() !== 'https://simawa.statsntb.id/api/send'
                || ! $request->isMultipart()
                || ! $request->hasHeader('X-API-KEY', 'key-test-123')
                || ! $request->hasHeader('Accept', 'application/json')
            ) {
                return false;
            }

            $parts = collect($request->data())->keyBy('name');

            return ($parts->get('number')['contents'] ?? null) === '6281234567890'
                && ($parts->get('type')['contents'] ?? null) === 'file'
                && ($parts->get('message')['contents'] ?? null) === 'Lampiran PNG fisik'
                && ($parts->get('file')['filename'] ?? null) === 'qr-sample.png';
        });

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'TEST_WA_GATEWAY',
            'entity_name' => 'satkers',
            'entity_id' => $satker->id,
        ]);
    }
}
