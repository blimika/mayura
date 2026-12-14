<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class QueueDisplayAndRecallTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_public_queue_display_and_polling_api_isolate_satker_and_return_correct_ordering(): void
    {
        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar', 'name' => 'BPS Lombok Barat']);
        $inactiveSatker = Satker::factory()->create(['code' => '5299', 'slug' => 'nonaktif', 'is_active' => false]);

        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id, 'full_name' => 'Petugas Satu']);
        $unitA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'UMUM', 'name' => 'Subbagian Umum']);
        $pstServiceA = ServiceType::factory()->create(['satker_id' => $satkerA->id, 'category' => ServiceCategoryEnum::PST, 'name' => 'Perpustakaan']);
        $officeServiceA = ServiceType::factory()->create(['satker_id' => $satkerA->id, 'category' => ServiceCategoryEnum::URUSAN_KANTOR, 'name' => 'Koordinasi Dinas']);
        $pstServiceB = ServiceType::factory()->create(['satker_id' => $satkerB->id, 'category' => ServiceCategoryEnum::PST, 'name' => 'Konsultasi Lobar']);

        $visitorA1 = Visitor::factory()->create(['satker_id' => $satkerA->id, 'full_name' => 'Tamu Panggil Lama']);
        $visitorA2 = Visitor::factory()->create(['satker_id' => $satkerA->id, 'full_name' => 'Tamu Panggil Terbaru']);
        $visitorB = Visitor::factory()->create(['satker_id' => $satkerB->id, 'full_name' => 'Tamu Satker B']);

        // Two active serving PST queues for Satker A (second has newer called_at)
        Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visit_code' => 'VIS-5271-TODAY-001',
            'queue_number' => 'PST-001',
            'visitor_id' => $visitorA1->id,
            'visit_category' => VisitCategoryEnum::PST,
            'service_type_id' => $pstServiceA->id,
            'status' => VisitStatusEnum::DILAYANI,
            'checkin_at' => now()->subMinutes(30),
            'called_at' => now()->subMinutes(10),
            'call_count' => 1,
            'handled_by' => $operatorA->id,
        ]);

        Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visit_code' => 'VIS-5271-TODAY-002',
            'queue_number' => 'PST-002',
            'visitor_id' => $visitorA2->id,
            'visit_category' => VisitCategoryEnum::PST,
            'service_type_id' => $pstServiceA->id,
            'status' => VisitStatusEnum::DILAYANI,
            'checkin_at' => now()->subMinutes(25),
            'called_at' => now()->subMinutes(2),
            'call_count' => 2,
            'handled_by' => $operatorA->id,
        ]);

        // Completed & yesterday visits must NOT appear
        Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visit_code' => 'VIS-5271-TODAY-003',
            'queue_number' => 'PST-003',
            'visitor_id' => $visitorA1->id,
            'visit_category' => VisitCategoryEnum::PST,
            'service_type_id' => $pstServiceA->id,
            'status' => VisitStatusEnum::SELESAI,
            'checkin_at' => now()->subHours(2),
            'served_at' => now()->subHours(2)->addMinutes(2),
            'checkout_at' => now()->subHours(2)->addMinutes(10),
        ]);

        // Active event scheduled today for Satker A
        Event::factory()->create([
            'satker_id' => $satkerA->id,
            'event_code' => 'EVT-5271-TODAY-001',
            'title' => 'Rilis Berita Resmi Statistik',
            'event_date' => now()->toDateString(),
            'start_time' => '10:00:00',
            'end_time' => '12:00:00',
            'location' => 'Aula BPS Kota Mataram',
        ]);

        Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visit_code' => 'VIS-5271-YEST-001',
            'queue_number' => 'PST-099',
            'visitor_id' => $visitorA1->id,
            'visit_category' => VisitCategoryEnum::PST,
            'service_type_id' => $pstServiceA->id,
            'status' => VisitStatusEnum::DILAYANI,
            'checkin_at' => now()->subDay(),
            'called_at' => now()->subDay(),
        ]);

        // 10 waiting PST queues -> API caps waiting_pst at 8 but total_waiting_pst = 10
        for ($i = 1; $i <= 10; $i++) {
            Visit::factory()->create([
                'satker_id' => $satkerA->id,
                'visit_code' => sprintf('VIS-5271-WAIT-%03d', $i),
                'queue_number' => sprintf('PST-%03d', 10 + $i),
                'visitor_id' => Visitor::factory()->create(['satker_id' => $satkerA->id])->id,
                'visit_category' => VisitCategoryEnum::PST,
                'service_type_id' => $pstServiceA->id,
                'status' => VisitStatusEnum::MENUNGGU,
                'checkin_at' => now()->subMinutes(20 - $i),
            ]);
        }

        // Office queue summary
        Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visit_code' => 'VIS-5271-KTR-001',
            'queue_number' => 'KTR-001',
            'visitor_id' => $visitorA1->id,
            'visit_category' => VisitCategoryEnum::URUSAN_KANTOR,
            'service_type_id' => $officeServiceA->id,
            'target_unit_id' => $unitA->id,
            'status' => VisitStatusEnum::DILAYANI,
            'checkin_at' => now()->subMinutes(5),
            'called_at' => now()->subMinutes(1),
            'call_count' => 1,
        ]);

        Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visit_code' => 'VIS-5271-KTR-002',
            'queue_number' => 'KTR-002',
            'visitor_id' => $visitorA2->id,
            'visit_category' => VisitCategoryEnum::URUSAN_KANTOR,
            'service_type_id' => $officeServiceA->id,
            'target_unit_id' => $unitA->id,
            'status' => VisitStatusEnum::MENUNGGU,
            'checkin_at' => now()->subMinutes(3),
        ]);

        // Satker B active visit must not leak into Satker A display/API
        Visit::factory()->create([
            'satker_id' => $satkerB->id,
            'visit_code' => 'VIS-5201-TODAY-001',
            'queue_number' => 'PST-777',
            'visitor_id' => $visitorB->id,
            'visit_category' => VisitCategoryEnum::PST,
            'service_type_id' => $pstServiceB->id,
            'status' => VisitStatusEnum::DILAYANI,
            'checkin_at' => now(),
            'called_at' => now(),
            'call_count' => 1,
        ]);

        $this->get(route('public.queue-display.show', $inactiveSatker))->assertNotFound();

        $this->get(route('public.queue-display.show', $satkerA))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/display-antrian')
                ->where('satker.code', '5271')
                ->where('guestbookUrl', route('public.guestbook.create', $satkerA))
                ->where('guestbookQrDataUri', fn (string $uri): bool => str_starts_with($uri, 'data:image/svg+xml;base64,'))
                ->where('initialQueueStatus.serving_pst.0.queue_number', 'PST-002')
                ->where('initialQueueStatus.total_waiting_pst', 10),
            );

        $this->getJson(route('public.queue-display.status', $satkerA))
            ->assertOk()
            ->assertJsonPath('serving_pst.0.queue_number', 'PST-002')
            ->assertJsonPath('serving_pst.0.visitor.full_name', 'Tamu Panggil Terbaru')
            ->assertJsonPath('serving_pst.0.service_type.name', 'Perpustakaan')
            ->assertJsonPath('serving_pst.0.handler.full_name', 'Petugas Satu')
            ->assertJsonPath('serving_pst.0.call_count', 2)
            ->assertJsonPath('serving_pst.1.queue_number', 'PST-001')
            ->assertJsonCount(2, 'serving_pst')
            ->assertJsonCount(8, 'waiting_pst')
            ->assertJsonPath('waiting_pst.0.queue_number', 'PST-011')
            ->assertJsonPath('total_waiting_pst', 10)
            ->assertJsonCount(1, 'serving_kantor')
            ->assertJsonPath('serving_kantor.0.queue_number', 'KTR-001')
            ->assertJsonPath('total_waiting_kantor', 1)
            ->assertJsonPath('summary.total_today', 15)
            ->assertJsonPath('summary.completed_today', 1)
            ->assertJsonPath('summary.avg_service_minutes', 8)
            ->assertJsonCount(1, 'today_events')
            ->assertJsonPath('today_events.0.event_code', 'EVT-5271-TODAY-001')
            ->assertJsonStructure(['server_time']);
    }

    public function test_calling_waiting_visit_initializes_call_tracking_and_recall_increments_with_rbac(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id]);
        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);
        $operatorB = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerB->id]);

        $visitorA = Visitor::factory()->create(['satker_id' => $satkerA->id]);

        $visitA = Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'queue_number' => 'PST-004',
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::MENUNGGU,
            'checkin_at' => now()->subMinutes(5),
        ]);

        // Cannot recall while still MENUNGGU
        $this->actingAs($operatorA)
            ->post(route('visits.recall', $visitA))
            ->assertSessionHasErrors('visit');

        // Transition MENUNGGU -> DILAYANI fills called_at, served_at, and call_count = 1
        $this->actingAs($operatorA)
            ->patch(route('visits.update-status', $visitA), ['status' => VisitStatusEnum::DILAYANI->value])
            ->assertRedirect();

        $visitA->refresh();
        $this->assertSame(VisitStatusEnum::DILAYANI, $visitA->status);
        $this->assertNotNull($visitA->called_at);
        $this->assertNotNull($visitA->served_at);
        $this->assertSame(1, $visitA->call_count);

        $firstCalledAt = $visitA->called_at;
        $firstServedAt = $visitA->served_at;
        $this->assertNotNull($firstCalledAt);
        $this->assertNotNull($firstServedAt);
        $this->travel(5)->seconds();

        // Viewer cannot recall
        $this->actingAs($viewerA)
            ->post(route('visits.recall', $visitA))
            ->assertForbidden();

        // Cross-satker operator cannot recall
        $this->actingAs($operatorB)
            ->post(route('visits.recall', $visitA))
            ->assertNotFound();

        // Same-satker operator recalls cleanly
        $this->actingAs($operatorA)
            ->post(route('visits.recall', $visitA))
            ->assertRedirect();

        $visitA->refresh();
        $this->assertSame(2, $visitA->call_count);
        $this->assertNotNull($visitA->called_at);
        $this->assertTrue($visitA->called_at->gt($firstCalledAt));
        // Recall must NOT overwrite original served_at (mulai dilayani)
        $this->assertNotNull($visitA->served_at);
        $this->assertTrue($visitA->served_at->equalTo($firstServedAt));

        // Transition DILAYANI -> SELESAI records checkout_at while keeping checkin_at & served_at
        $this->travel(10)->seconds();
        $this->actingAs($operatorA)
            ->patch(route('visits.update-status', $visitA), ['status' => VisitStatusEnum::SELESAI->value])
            ->assertRedirect();

        $visitA->refresh();
        $this->assertSame(VisitStatusEnum::SELESAI, $visitA->status);
        $this->assertNotNull($visitA->checkout_at);
        $this->assertTrue($visitA->checkout_at->gt($firstServedAt));
        $this->assertTrue($visitA->served_at?->equalTo($firstServedAt));

        $this->assertTrue(
            AuditLog::withoutGlobalScopes()
                ->where('entity_name', 'visits')
                ->where('entity_id', $visitA->id)
                ->where('action', 'RECALL')
                ->exists(),
        );
    }
}
