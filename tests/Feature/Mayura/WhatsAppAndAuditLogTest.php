<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visitor;
use App\Services\WhatsAppService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WhatsAppAndAuditLogTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_whatsapp_service_supports_log_and_webhook_drivers_and_retry_flow(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        /** @var WhatsAppService $waService */
        $waService = app(WhatsAppService::class);

        // 1. Driver = log marks SENT immediately
        config(['services.whatsapp.driver' => 'log']);
        $logDriverRecord = $waService->dispatch($satker, '+6281234560001', WaTemplateTypeEnum::TIKET_BARU, 'Halo Test Log');
        $this->assertSame(WaLogStatusEnum::SENT, $logDriverRecord->status);
        $this->assertNotNull($logDriverRecord->sent_at);

        // 2. Driver = webhook failure records FAILED
        config([
            'services.whatsapp.driver' => 'webhook',
            'services.whatsapp.webhook_url' => 'https://wa-gateway.test/send',
            'services.whatsapp.webhook_token' => 'secret-wa-token',
        ]);

        Http::fake([
            'https://wa-gateway.test/*' => Http::sequence()
                ->push(['ok' => false], 500)
                ->push(['ok' => true, 'id' => 'msg-99'], 200)
                ->push(['ok' => true, 'id' => 'msg-file-1'], 200),
        ]);

        $failedLog = $waService->dispatch($satker, '081234560002', WaTemplateTypeEnum::UPDATE_STATUS, 'Gagal pertama');
        $this->assertSame(WaLogStatusEnum::FAILED, $failedLog->status);
        $this->assertNull($failedLog->sent_at);

        // Operator & Viewer cannot open /dashboard/notifications or retry
        $this->actingAs($operator)->get(route('notifications.index'))->assertForbidden();
        $this->actingAs($viewer)->get(route('notifications.index'))->assertForbidden();
        $this->actingAs($viewer)->post(route('notifications.retry', $failedLog))->assertForbidden();

        // Admin views notifications and retries FAILED entry -> now succeeds -> SENT + audit log
        $this->actingAs($admin)
            ->get(route('notifications.index', ['status' => 'FAILED']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('notifications/index')
                ->where('driver', 'webhook')
                ->where('stats.sent', 1)
                ->where('stats.failed', 1)
                ->has('logs.data', 1)
                ->where('logs.data.0.can_retry', true),
            );

        $this->actingAs($admin)
            ->post(route('notifications.retry', $failedLog))
            ->assertRedirect();

        $failedLog->refresh();
        $this->assertSame(WaLogStatusEnum::SENT, $failedLog->status);
        $this->assertNotNull($failedLog->sent_at);

        Http::assertSent(fn ($request) => $request->url() === 'https://wa-gateway.test/send'
            && $request->hasHeader('X-API-KEY', 'secret-wa-token')
            && $request->hasHeader('Accept', 'application/json')
            && $request['number'] === '6281234560002'
            && $request['type'] === 'text'
            && $request['message'] === 'Gagal pertama');

        // 3. Dispatch with file URL sends type=file payload
        $fileLog = $waService->dispatch(
            $satker,
            '081234560003',
            WaTemplateTypeEnum::UNDANGAN,
            'Silakan unduh dokumen terlampir.',
            'https://example.com/undangan.pdf',
        );
        $this->assertSame(WaLogStatusEnum::SENT, $fileLog->status);
        $this->assertSame('https://example.com/undangan.pdf', $fileLog->file_url);

        Http::assertSent(fn ($request) => $request->url() === 'https://wa-gateway.test/send'
            && $request->hasHeader('X-API-KEY', 'secret-wa-token')
            && $request['number'] === '6281234560003'
            && $request['type'] === 'file'
            && $request['url'] === 'https://example.com/undangan.pdf'
            && $request['message'] === 'Silakan unduh dokumen terlampir.');

        $this->assertDatabaseHas('audit_logs', [
            'satker_id' => $satker->id,
            'user_id' => $admin->id,
            'action' => 'RETRY_WA',
            'entity_name' => 'wa_notification_logs',
            'entity_id' => $failedLog->id,
        ]);
    }

    public function test_critical_staff_actions_are_audited_and_isolated_on_audit_logs_page(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $unitA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'IPDS']);
        $adminA = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitA->id]);
        $targetStaffA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitA->id]);
        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitA->id]);
        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);

        $superAdmin = User::factory()->superAdmin()->create();
        $adminB = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerB->id]);

        // Separate Satker B audit log
        AuditLog::factory()->create([
            'satker_id' => $satkerB->id,
            'user_id' => $adminB->id,
            'action' => 'UPDATE',
            'entity_name' => 'users',
            'entity_id' => $adminB->id,
        ]);

        // 1. Role change audited
        $this->actingAs($adminA)
            ->put(route('users.update', $targetStaffA), [
                'satker_id' => $satkerA->id,
                'unit_id' => $unitA->id,
                'nip' => $targetStaffA->nip,
                'username' => $targetStaffA->username,
                'full_name' => $targetStaffA->full_name,
                'email' => $targetStaffA->email,
                'phone_wa' => $targetStaffA->phone_wa,
                'role' => RoleEnum::OPERATOR->value,
                'is_active' => true,
            ])
            ->assertRedirect();

        // 2. Ticket assign + status change audited
        $visitor = Visitor::factory()->create(['satker_id' => $satkerA->id]);
        $serviceType = ServiceType::factory()->create(['satker_id' => $satkerA->id, 'category' => ServiceCategoryEnum::PST]);
        $ticket = ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
        ]);

        $this->actingAs($adminA)
            ->patch(route('requests.assign', $ticket), [
                'assigned_unit_id' => $unitA->id,
                'assigned_to' => $operatorA->id,
            ])
            ->assertRedirect();

        $this->actingAs($operatorA)
            ->post(route('requests.update-status', $ticket), [
                'status' => 'VERIFIKASI_BERKAS',
                'public_note' => 'Sedang diverifikasi.',
            ])
            ->assertRedirect();

        // 3. Invitation verification audited
        $event = Event::factory()->create([
            'satker_id' => $satkerA->id,
            'event_date' => now()->toDateString(),
            'created_by' => $adminA->id,
        ]);
        $invitation = Invitation::factory()->create([
            'satker_id' => $satkerA->id,
            'event_id' => $event->id,
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        $this->actingAs($operatorA)
            ->post(route('invitations.verify.store'), ['code' => $invitation->invite_code])
            ->assertRedirect();

        foreach (['UPDATE', 'ASSIGN', 'UPDATE_STATUS', 'VERIFY_CHECKIN'] as $expectedAction) {
            $this->assertDatabaseHas('audit_logs', [
                'satker_id' => $satkerA->id,
                'action' => $expectedAction,
            ]);
        }

        // Operator & Viewer cannot view /dashboard/audit-logs
        $this->actingAs($operatorA)->get(route('audit-logs.index'))->assertForbidden();
        $this->actingAs($viewerA)->get(route('audit-logs.index'))->assertForbidden();

        // Admin A only sees Satker A logs (not Satker B)
        $this->actingAs($adminA)
            ->get(route('audit-logs.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('audit-logs/index')
                ->where('logs.total', 4),
            );

        // Super Admin in global mode sees all 5 logs (4 from Satker A + 1 from Satker B)
        $this->actingAs($superAdmin)
            ->get(route('audit-logs.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('logs.total', 5),
            );
    }
}
