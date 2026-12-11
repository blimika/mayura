<?php

namespace Tests\Feature\Mayura;

use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\Event;
use App\Models\Feedback;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReportsExportAndRbacAuditTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_reports_index_and_excel_pdf_exports_for_allowed_roles(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        $visitor = Visitor::factory()->create(['satker_id' => $satker->id]);
        $pstService = ServiceType::factory()->create(['satker_id' => $satker->id, 'category' => ServiceCategoryEnum::PST]);

        $visit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $pstService->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::SELESAI,
        ]);

        $ticket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $pstService->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'completed_at' => now(),
        ]);

        Feedback::factory()->create([
            'satker_id' => $satker->id,
            'visit_id' => $visit->id,
            'rating' => 5,
            'comment' => 'Sangat baik',
        ]);
        Feedback::factory()->create([
            'satker_id' => $satker->id,
            'request_id' => $ticket->id,
            'rating' => 4,
        ]);

        // Operator cannot access or export official reports
        $this->actingAs($operator)->get(route('reports.index'))->assertForbidden();
        $this->actingAs($operator)
            ->get(route('reports.export', ['type' => 'visits', 'format' => 'xlsx']))
            ->assertForbidden();

        // Viewer and Admin can view reports page
        $this->actingAs($viewer)
            ->get(route('reports.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('reports/index')
                ->where('summary.visitsCount', 1)
                ->where('summary.requestsCount', 1)
                ->where('summary.feedbacksCount', 2),
            );

        // Both Viewer and Admin can download all 3 reports in XLSX and PDF formats
        foreach (['visits', 'requests', 'feedbacks'] as $reportType) {
            $xlsxResponse = $this->actingAs($viewer)->get(route('reports.export', [
                'type' => $reportType,
                'format' => 'xlsx',
            ]));
            $xlsxResponse->assertOk();
            $this->assertStringStartsWith('PK', (string) $xlsxResponse->getFile()->getContent());

            $pdfResponse = $this->actingAs($admin)->get(route('reports.export', [
                'type' => $reportType,
                'format' => 'pdf',
            ]));
            $pdfResponse->assertOk();
            $this->assertStringStartsWith('%PDF-', (string) $pdfResponse->getContent());
        }
    }

    public function test_viewer_cannot_mutate_any_module_and_cross_satker_access_is_blocked(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $unitA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'PST', 'is_pst' => true]);
        $serviceTypeA = ServiceType::factory()->create(['satker_id' => $satkerA->id, 'category' => ServiceCategoryEnum::PST]);
        $visitorA = Visitor::factory()->create(['satker_id' => $satkerA->id]);
        $visitA = Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'service_type_id' => $serviceTypeA->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::MENUNGGU,
        ]);
        $ticketA = ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'service_type_id' => $serviceTypeA->id,
        ]);
        $waLogA = WaNotificationLog::factory()->failed()->create(['satker_id' => $satkerA->id]);

        $adminA = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id]);
        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);

        $eventA = Event::factory()->create(['satker_id' => $satkerA->id, 'created_by' => $adminA->id]);
        $invitationA = Invitation::factory()->create(['satker_id' => $satkerA->id, 'event_id' => $eventA->id]);

        // Satker B entities for cross-satker checks
        $unitB = Unit::factory()->create(['satker_id' => $satkerB->id, 'code' => 'UMUM']);
        $adminB = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerB->id, 'unit_id' => $unitB->id]);
        $visitorB = Visitor::factory()->create(['satker_id' => $satkerB->id]);

        // Every internal mutation route MUST forbid Viewer
        $this->actingAs($viewerA)->post(route('satkers.store'), [])->assertForbidden();
        $this->actingAs($viewerA)->put(route('satkers.update', $satkerA), [])->assertForbidden();
        $this->actingAs($viewerA)->delete(route('satkers.destroy', $satkerA))->assertForbidden();
        $this->actingAs($viewerA)->post(route('satker-context.update'), ['satker_id' => $satkerA->id])->assertForbidden();

        $this->actingAs($viewerA)->post(route('units.store'), [])->assertForbidden();
        $this->actingAs($viewerA)->put(route('units.update', $unitA), [])->assertForbidden();
        $this->actingAs($viewerA)->delete(route('units.destroy', $unitA))->assertForbidden();

        $this->actingAs($viewerA)->post(route('service-types.store'), [])->assertForbidden();
        $this->actingAs($viewerA)->put(route('service-types.update', $serviceTypeA), [])->assertForbidden();
        $this->actingAs($viewerA)->delete(route('service-types.destroy', $serviceTypeA))->assertForbidden();

        $this->actingAs($viewerA)->post(route('users.store'), [])->assertForbidden();
        $this->actingAs($viewerA)->put(route('users.update', $adminA), [])->assertForbidden();
        $this->actingAs($viewerA)->delete(route('users.destroy', $adminA))->assertForbidden();

        $this->actingAs($viewerA)->put(route('visitors.update', $visitorA), [])->assertForbidden();
        $this->actingAs($viewerA)->post(route('visits.store'), [])->assertForbidden();
        $this->actingAs($viewerA)->patch(route('visits.update-status', $visitA), ['status' => 'DILAYANI'])->assertForbidden();
        $this->actingAs($viewerA)->post(route('visits.escalate', $visitA), [])->assertForbidden();

        $this->actingAs($viewerA)->post(route('events.store'), [])->assertForbidden();
        $this->actingAs($viewerA)->put(route('events.update', $eventA), [])->assertForbidden();
        $this->actingAs($viewerA)->delete(route('events.destroy', $eventA))->assertForbidden();
        $this->actingAs($viewerA)->post(route('events.invitations.store', $eventA), [])->assertForbidden();
        $this->actingAs($viewerA)->post(route('events.invitations.import', $eventA), [])->assertForbidden();
        $this->actingAs($viewerA)->post(route('events.invitations.queue-wa-all', $eventA))->assertForbidden();
        $this->actingAs($viewerA)->post(route('invitations.verify.store'), ['code' => $invitationA->invite_code])->assertForbidden();
        $this->actingAs($viewerA)->post(route('invitations.queue-wa', $invitationA))->assertForbidden();
        $this->actingAs($viewerA)->delete(route('invitations.destroy', $invitationA))->assertForbidden();

        $this->actingAs($viewerA)->patch(route('requests.assign', $ticketA), [])->assertForbidden();
        $this->actingAs($viewerA)->post(route('requests.update-status', $ticketA), [])->assertForbidden();
        $this->actingAs($viewerA)->post(route('notifications.retry', $waLogA))->assertForbidden();

        // Cross-satker tenant isolation: Admin B cannot access or mutate Satker A entities
        $this->actingAs($adminB)->get(route('visitors.show', $visitorA))->assertNotFound();
        $this->actingAs($adminB)->get(route('events.show', $eventA))->assertNotFound();
        $this->actingAs($adminB)->get(route('requests.show', $ticketA))->assertNotFound();
        $this->actingAs($adminB)->post(route('notifications.retry', $waLogA))->assertNotFound();
        $this->actingAs($adminB)->get(route('visitors.show', $visitorB))->assertOk();
    }
}
