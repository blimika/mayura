<?php

namespace Tests\Feature\Mayura;

use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\FeedbackReminderMail;
use App\Mail\ServiceRequestStatusUpdatedMail;
use App\Models\Feedback;
use App\Models\RequestTrackingLog;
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
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ServiceRequestManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_sla_badges_and_filters_on_internal_requests_dashboard(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create(['satker_id' => $satker->id]);
        $serviceType = ServiceType::factory()->create(['satker_id' => $satker->id, 'category' => ServiceCategoryEnum::PST]);

        // GREEN (> 1 day left)
        ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::DIAJUKAN,
            'due_date' => now()->addDays(4)->toDateString(),
        ]);

        // YELLOW (H-1)
        ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::DIPROSES,
            'due_date' => now()->addDay()->toDateString(),
        ]);

        // RED (Overdue while open)
        ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::VERIFIKASI_BERKAS,
            'due_date' => now()->subDays(2)->toDateString(),
        ]);

        // DONE (past due_date but already SELESAI => NOT overdue)
        ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'due_date' => now()->subDays(3)->toDateString(),
            'completed_at' => now(),
        ]);

        $this->actingAs($admin)
            ->get(route('requests.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('requests/index')
                ->where('stats.total', 4)
                ->where('stats.open', 3)
                ->where('stats.slaWarning', 1)
                ->where('stats.slaOverdue', 1),
            );

        $this->actingAs($admin)
            ->get(route('requests.index', ['sla' => 'RED']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('requests.data', 1)
                ->where('requests.data.0.sla.level', 'RED'),
            );

        $this->actingAs($admin)
            ->get(route('requests.index', ['sla' => 'YELLOW']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('requests.data', 1)
                ->where('requests.data.0.sla.level', 'YELLOW'),
            );

        $this->actingAs($admin)
            ->get(route('requests.index', ['sla' => 'GREEN']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('requests.data', 1)
                ->where('requests.data.0.sla.level', 'GREEN'),
            );
    }

    public function test_role_permissions_disposition_status_workflow_wa_logs_and_cross_satker_isolation(): void
    {
        config()->set('mayura.multi_satker', true);
        Storage::fake('public');
        Mail::fake();

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $unitPstA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'PST', 'is_pst' => true]);
        $unitIpdsA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'IPDS', 'is_pst' => false]);

        $adminA = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitPstA->id]);
        $operatorPstA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitPstA->id]);
        $operatorIpdsA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitIpdsA->id]);
        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);
        $adminB = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerB->id]);

        $visitorA = Visitor::factory()->create([
            'satker_id' => $satkerA->id,
            'phone_wa' => '081900008899',
            'email' => 'pemohon.a@example.go.id',
        ]);
        $serviceTypeA = ServiceType::factory()->create(['satker_id' => $satkerA->id, 'category' => ServiceCategoryEnum::PST]);

        $ticket = ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'service_type_id' => $serviceTypeA->id,
            'current_status' => RequestStatusEnum::DIAJUKAN,
        ]);

        // Cross-satker admin cannot view or modify Satker A ticket
        $this->actingAs($adminB)->get(route('requests.show', $ticket))->assertNotFound();

        // Viewer is read-only
        $this->actingAs($viewerA)->get(route('requests.show', $ticket))->assertOk();
        $this->actingAs($viewerA)
            ->patch(route('requests.assign', $ticket), ['assigned_unit_id' => $unitIpdsA->id])
            ->assertForbidden();
        $this->actingAs($viewerA)
            ->post(route('requests.update-status', $ticket), ['status' => 'VERIFIKASI_BERKAS'])
            ->assertForbidden();

        // Operator cannot assign/dispatch tickets
        $this->actingAs($operatorPstA)
            ->patch(route('requests.assign', $ticket), ['assigned_unit_id' => $unitIpdsA->id])
            ->assertForbidden();

        // Operator cannot update unassigned ticket before claiming it
        $this->actingAs($operatorPstA)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::VERIFIKASI_BERKAS->value,
            ])
            ->assertForbidden();

        // Operator claims the unassigned ticket first, then verifies: DIAJUKAN -> VERIFIKASI_BERKAS
        $this->actingAs($operatorPstA)
            ->post(route('requests.claim', $ticket))
            ->assertRedirect();

        $ticket->refresh();
        $this->assertSame($operatorPstA->id, $ticket->assigned_to);
        $this->assertSame($unitPstA->id, $ticket->assigned_unit_id);

        $this->actingAs($operatorPstA)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::VERIFIKASI_BERKAS->value,
                'public_note' => 'Berkas awal sedang diperiksa petugas PST.',
                'internal_note' => 'Dokumen lengkap, siap didisposisi ke IPDS.',
            ])
            ->assertRedirect();

        $ticket->refresh();
        $this->assertSame(RequestStatusEnum::VERIFIKASI_BERKAS, $ticket->current_status);

        // Admin disposes ticket to Unit IPDS + PIC Operator IPDS
        $this->actingAs($adminA)
            ->patch(route('requests.assign', $ticket), [
                'assigned_unit_id' => $unitIpdsA->id,
                'assigned_to' => $operatorIpdsA->id,
                'internal_note' => 'Mohon diolah oleh tim IPDS.',
            ])
            ->assertRedirect();

        $ticket->refresh();
        $this->assertSame($unitIpdsA->id, $ticket->assigned_unit_id);
        $this->assertSame($operatorIpdsA->id, $ticket->assigned_to);

        // Operator PST (not assigned unit/PIC anymore) is now forbidden from updating
        $this->actingAs($operatorPstA)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::DIPROSES->value,
            ])
            ->assertForbidden();

        // Assigned PIC (Operator IPDS) must supply public_note when requesting revision
        $this->actingAs($operatorIpdsA)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::PERLU_REVISI->value,
                'public_note' => '',
            ])
            ->assertSessionHasErrors('public_note');

        // Assigned PIC advances: VERIFIKASI_BERKAS -> DIPROSES -> MENUNGGU_PERSETUJUAN -> SELESAI (with result file)
        $this->actingAs($operatorIpdsA)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::DIPROSES->value,
                'public_note' => 'Permintaan data sedang diolah oleh tim teknis.',
                'internal_note' => 'Query mikrodata Susenas sedang dijalankan.',
            ])
            ->assertRedirect();

        $this->actingAs($operatorIpdsA)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::MENUNGGU_PERSETUJUAN->value,
                'public_note' => 'Hasil olahan menunggu verifikasi pimpinan.',
                'internal_note' => 'Draft tabel sudah siap diperiksa Kasi.',
            ])
            ->assertRedirect();

        $resultFile = UploadedFile::fake()->create('data-hasil-susenas.xlsx', 320, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

        $this->actingAs($adminA)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::SELESAI->value,
                'public_note' => 'Dokumen hasil layanan telah selesai dan siap diunduh.',
                'internal_note' => 'Disetujui & diarsipkan.',
                'result_file' => $resultFile,
            ])
            ->assertRedirect();

        $ticket->refresh();
        $this->assertSame(RequestStatusEnum::SELESAI, $ticket->current_status);
        $this->assertNotNull($ticket->completed_at);
        $this->assertNotNull($ticket->result_file_url);
        Storage::disk('public')->assertExists(str_replace('/storage/', '', (string) $ticket->result_file_url));

        // Terminal status cannot transition again
        $this->actingAs($adminA)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::DIPROSES->value,
                'public_note' => 'Invalid rollback',
            ])
            ->assertSessionHasErrors('status');

        // Verify internal logs preserve separation and WA UPDATE_STATUS logs were queued per status update (4 status changes)
        $latestLog = RequestTrackingLog::query()->where('request_id', $ticket->id)->latest('id')->firstOrFail();
        $this->assertSame('Dokumen hasil layanan telah selesai dan siap diunduh.', $latestLog->public_note);
        $this->assertSame('Disetujui & diarsipkan.', $latestLog->internal_note);

        $waUpdates = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::UPDATE_STATUS)
            ->where('status', WaLogStatusEnum::SENT)
            ->get();
        $this->assertCount(4, $waUpdates);

        Mail::assertSent(ServiceRequestStatusUpdatedMail::class, 4);
        Mail::assertSent(ServiceRequestStatusUpdatedMail::class, fn (ServiceRequestStatusUpdatedMail $mail): bool => $mail->hasTo('pemohon.a@example.go.id')
            && str_contains($mail->envelope()->subject, $ticket->ticket_number));

        // Internal download endpoint works for authorized satker staff
        $this->actingAs($viewerA)
            ->get(route('requests.file', ['serviceRequest' => $ticket->id, 'type' => 'result']))
            ->assertOk()
            ->assertDownload("result-{$ticket->ticket_number}.xlsx");
    }

    public function test_ticket_claim_and_admin_delegation_rules(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $unitPstA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'PST', 'is_pst' => true]);

        $adminA = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitPstA->id]);
        $operator1 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitPstA->id]);
        $operator2 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitPstA->id]);
        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);
        $operatorB = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerB->id]);

        $visitorA = Visitor::factory()->create(['satker_id' => $satkerA->id]);
        $serviceTypeA = ServiceType::factory()->create(['satker_id' => $satkerA->id, 'category' => ServiceCategoryEnum::PST]);

        $ticket = ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'service_type_id' => $serviceTypeA->id,
            'current_status' => RequestStatusEnum::DIAJUKAN,
            'assigned_unit_id' => null,
            'assigned_to' => null,
        ]);

        // Unclaimed ticket: Operator 1 sees can_claim = true, can_update_status = false
        $this->actingAs($operator1)
            ->get(route('requests.show', $ticket))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('can.claim', true)
                ->where('can.update_status', false)
                ->where('can.assign', false),
            );

        // Viewer cannot claim; cross-satker operator cannot claim
        $this->actingAs($viewerA)->post(route('requests.claim', $ticket))->assertForbidden();
        $this->actingAs($operatorB)->post(route('requests.claim', $ticket))->assertNotFound();

        // Operator 1 claims the ticket
        $this->actingAs($operator1)
            ->post(route('requests.claim', $ticket))
            ->assertRedirect();

        $ticket->refresh();
        $this->assertSame($operator1->id, $ticket->assigned_to);
        $this->assertSame($unitPstA->id, $ticket->assigned_unit_id);

        // Operator 2 (even in the same unit!) cannot claim or process the ticket
        $this->actingAs($operator2)
            ->get(route('requests.show', $ticket))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('can.claim', false)
                ->where('can.update_status', false),
            );
        $this->actingAs($operator2)->post(route('requests.claim', $ticket))->assertForbidden();
        $this->actingAs($operator2)
            ->post(route('requests.update-status', $ticket), ['status' => RequestStatusEnum::DIPROSES->value])
            ->assertForbidden();

        // Operator 1 can process the ticket they claimed
        $this->actingAs($operator1)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::DIPROSES->value,
                'public_note' => 'Sedang dikerjakan oleh operator pengambil tiket.',
            ])
            ->assertRedirect();

        // Admin delegates the ticket from Operator 1 to Operator 2
        $this->actingAs($adminA)
            ->patch(route('requests.assign', $ticket), [
                'assigned_to' => $operator2->id,
                'internal_note' => 'Dialihkan ke operator 2.',
            ])
            ->assertRedirect();

        $ticket->refresh();
        $this->assertSame($operator2->id, $ticket->assigned_to);

        // Now Operator 1 is forbidden, and Operator 2 can process
        $this->actingAs($operator1)
            ->post(route('requests.update-status', $ticket), ['status' => RequestStatusEnum::SELESAI->value])
            ->assertForbidden();

        $this->actingAs($operator2)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::MENUNGGU_PERSETUJUAN->value,
                'public_note' => 'Diselesaikan oleh operator delegasi.',
            ])
            ->assertRedirect();

        // Admin can also directly claim an unclaimed ticket
        $ticket2 = ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'service_type_id' => $serviceTypeA->id,
            'current_status' => RequestStatusEnum::DIAJUKAN,
            'assigned_unit_id' => null,
            'assigned_to' => null,
        ]);

        $this->actingAs($adminA)
            ->post(route('requests.claim', $ticket2))
            ->assertRedirect();

        $this->assertSame($adminA->id, $ticket2->fresh()->assigned_to);

        // Terminal ticket cannot be claimed even if unassigned
        $doneTicket = ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'service_type_id' => $serviceTypeA->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'assigned_unit_id' => null,
            'assigned_to' => null,
        ]);

        $this->actingAs($operator1)->post(route('requests.claim', $doneTicket))->assertForbidden();
        $this->actingAs($adminA)->post(route('requests.claim', $doneTicket))->assertForbidden();
    }

    public function test_skm_rating_display_and_feedback_reminder_for_service_requests(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'phone_wa' => '081911112222',
            'email' => 'pemohon.skm@example.go.id',
        ]);
        $serviceType = ServiceType::factory()->create(['satker_id' => $satker->id, 'category' => ServiceCategoryEnum::PST]);

        $completedPendingSkm = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'completed_at' => now(),
        ]);

        $completedWithSkm = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'completed_at' => now(),
        ]);

        Feedback::query()->create([
            'satker_id' => $satker->id,
            'request_id' => $completedWithSkm->id,
            'rating' => 4.5,
            'staff_rating' => 5,
            'facility_rating' => 4,
            'comment' => 'Layanan cepat dan ramah.',
            'created_at' => now(),
        ]);

        $openTicket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::DIPROSES,
        ]);

        // Index returns SKM feedback data and can_remind_feedback
        $this->actingAs($operator)
            ->get(route('requests.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('requests/index')
                ->where('requests.data.1.id', $completedWithSkm->id)
                ->where('requests.data.1.feedback.rating', 4.5)
                ->where('requests.data.2.id', $completedPendingSkm->id)
                ->where('requests.data.2.feedback', null)
                ->where('requests.data.2.can_remind_feedback', true),
            );

        // Viewer cannot send SKM reminder
        $this->actingAs($viewer)
            ->post(route('requests.remind-feedback', $completedPendingSkm))
            ->assertForbidden();

        // Operator can remind SKM for completed ticket without feedback
        $this->actingAs($operator)
            ->post(route('requests.remind-feedback', $completedPendingSkm))
            ->assertRedirect()
            ->assertSessionHas('success');

        $completedPendingSkm->refresh();
        $this->assertNotNull($completedPendingSkm->feedback_reminded_at);
        Mail::assertSent(FeedbackReminderMail::class, 1);

        // Cannot remind SKM for ticket that already has feedback or is not SELESAI
        $this->actingAs($operator)
            ->post(route('requests.remind-feedback', $completedWithSkm))
            ->assertSessionHasErrors('service_request');

        $this->actingAs($operator)
            ->post(route('requests.remind-feedback', $openTicket))
            ->assertSessionHasErrors('service_request');
    }

    public function test_completed_tickets_cannot_be_assigned_and_admin_can_delete_service_requests(): void
    {
        Storage::fake('public');

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);
        $unitA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'PST']);

        $adminA = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitA->id]);
        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id, 'unit_id' => $unitA->id]);
        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);

        $visitorA = Visitor::factory()->create(['satker_id' => $satkerA->id]);
        $serviceTypeA = ServiceType::factory()->create(['satker_id' => $satkerA->id, 'category' => ServiceCategoryEnum::PST]);

        Storage::disk('public')->put('requests/attachments/lampiran.pdf', 'pdf-attach');
        Storage::disk('public')->put('requests/results/hasil.pdf', 'pdf-result');

        $completedTicket = ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'service_type_id' => $serviceTypeA->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'completed_at' => now(),
            'attachment_url' => '/storage/requests/attachments/lampiran.pdf',
            'result_file_url' => '/storage/requests/results/hasil.pdf',
        ]);

        $visit = Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'linked_request_id' => $completedTicket->id,
        ]);

        $rejectedTicket = ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorA->id,
            'service_type_id' => $serviceTypeA->id,
            'current_status' => RequestStatusEnum::DITOLAK,
        ]);

        $visitorB = Visitor::factory()->create(['satker_id' => $satkerB->id]);
        $serviceTypeB = ServiceType::factory()->create(['satker_id' => $satkerB->id, 'category' => ServiceCategoryEnum::PST]);
        $ticketB = ServiceRequest::factory()->create([
            'satker_id' => $satkerB->id,
            'visitor_id' => $visitorB->id,
            'service_type_id' => $serviceTypeB->id,
        ]);

        // Completed and rejected tickets expose can_assign=false and cannot be assigned even by Admin
        $this->actingAs($adminA)
            ->get(route('requests.show', $completedTicket))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('requests/show')
                ->where('can.assign', false)
                ->where('can.delete', true),
            );

        $this->actingAs($adminA)
            ->patch(route('requests.assign', $completedTicket), [
                'assigned_to' => $operatorA->id,
            ])
            ->assertForbidden();

        $this->actingAs($adminA)
            ->patch(route('requests.assign', $rejectedTicket), [
                'assigned_to' => $operatorA->id,
            ])
            ->assertForbidden();

        // Operator and Viewer cannot delete tickets; cross-satker Admin gets 404
        $this->actingAs($operatorA)
            ->delete(route('requests.destroy', $completedTicket))
            ->assertForbidden();

        $this->actingAs($viewerA)
            ->delete(route('requests.destroy', $completedTicket))
            ->assertForbidden();

        $this->actingAs($adminA)
            ->delete(route('requests.destroy', $ticketB))
            ->assertNotFound();

        // Admin can delete ticket, cleaning up files, nullifying linked visit, and recording audit log
        $this->actingAs($adminA)
            ->delete(route('requests.destroy', $completedTicket))
            ->assertRedirect(route('requests.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('service_requests', ['id' => $completedTicket->id]);
        $this->assertNull($visit->fresh()->linked_request_id);
        Storage::disk('public')->assertMissing('requests/attachments/lampiran.pdf');
        Storage::disk('public')->assertMissing('requests/results/hasil.pdf');
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'DELETE',
            'entity_name' => 'service_requests',
            'entity_id' => $completedTicket->id,
        ]);
    }
}
