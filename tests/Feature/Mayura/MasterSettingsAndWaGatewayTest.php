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
            && $request->hasHeader('Authorization', 'Bearer super-secret-wa-key-5271')
            && $request->hasHeader('X-API-Key', 'super-secret-wa-key-5271')
            && $request['phone'] === '081234569999'
            && $request['api_key'] === 'super-secret-wa-key-5271');
    }

    public function test_admin_can_run_whatsapp_gateway_test_button_for_success_and_failure(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'wa_gateway_url' => 'https://wa-check.test/send',
            'wa_gateway_api_key' => 'key-test-123',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        Http::fake([
            'https://wa-check.test/*' => Http::sequence()
                ->push(['ok' => true], 200)
                ->push(['error' => 'Unauthorized'], 401),
        ]);

        // Successful Test WA
        $this->actingAs($admin)
            ->post(route('master-settings.test-wa'), [
                'test_phone' => '+62812-3456-7890',
                'test_message' => 'Uji coba kirim WA',
                'wa_gateway_url' => 'https://wa-check.test/send',
                'wa_gateway_api_key' => 'key-test-123',
            ])
            ->assertRedirect(route('master-settings.edit'))
            ->assertSessionHas('waTestResult.success', true)
            ->assertSessionHas('waTestResult.http_status', 200)
            ->assertSessionHas('waTestResult.phone', '081234567890');

        // Failed Test WA (HTTP 401)
        $this->actingAs($admin)
            ->post(route('master-settings.test-wa'), [
                'test_phone' => '081234567890',
                'wa_gateway_url' => 'https://wa-check.test/send',
                'wa_gateway_api_key' => 'wrong-key',
            ])
            ->assertRedirect(route('master-settings.edit'))
            ->assertSessionHas('waTestResult.success', false)
            ->assertSessionHas('waTestResult.http_status', 401);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'TEST_WA_GATEWAY',
            'entity_name' => 'satkers',
            'entity_id' => $satker->id,
        ]);
    }
}
