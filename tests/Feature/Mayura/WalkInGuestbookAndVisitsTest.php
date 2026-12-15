<?php

namespace Tests\Feature\Mayura;

use App\Enums\DutyRoleEnum;
use App\Enums\EducationEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\ServiceRequestCreatedMail;
use App\Mail\VisitConfirmationMail;
use App\Models\DutySchedule;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\RequestTrackingLog;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use App\Services\DutyScheduleService;
use App\Services\WorkingDayService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class WalkInGuestbookAndVisitsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_public_guestbook_renders_and_records_pst_visit_with_optional_attachment(): void
    {
        Storage::fake('public');
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $pstUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Permintaan Data Mikro',
            'sla_days' => 4,
            'requires_document' => true,
        ]);

        $this->get(route('public.guestbook.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/guestbook')
                ->where('satker.code', '5271')
                ->where('satker.name', 'BPS Kota Mataram')
                ->has('pstServices', 1),
            );

        $file = UploadedFile::fake()->create('surat-pengantar.pdf', 120, 'application/pdf');

        $response = $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234569876',
            'full_name' => 'Andi Wijaya',
            'email' => 'andi@kampus.ac.id',
            'gender' => 'L',
            'birth_year' => 1997,
            'institution_type' => InstitutionTypeEnum::AKADEMISI_MAHASISWA->value,
            'institution_name' => 'Universitas Mataram',
            'occupation' => OccupationEnum::PELAJAR_MAHASISWA->value,
            'education' => EducationEnum::SARJANA->value,
            'address' => 'Mataram',
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Meminta mikrodata Sakernas 2025 Kota Mataram.',
            'attachment' => $file,
        ]);

        $response->assertRedirect(route('public.guestbook.create', $satker))
            ->assertSessionHas('guestbookReceipt.visit_code')
            ->assertSessionHas('guestbookReceipt.queue_number', 'PST-001');

        $visit = Visit::withoutGlobalScopes()->firstOrFail();
        $this->assertSame($satker->id, $visit->satker_id);
        $this->assertSame($pstUnit->id, $visit->target_unit_id);
        $this->assertSame(VisitCategoryEnum::PST, $visit->visit_category);
        $this->assertSame(VisitStatusEnum::MENUNGGU, $visit->status);
        $this->assertSame('PST-001', $visit->queue_number);
        $this->assertStringStartsWith('VIS-5271-'.now()->format('Ymd').'-001', $visit->visit_code);
        $this->assertNotNull($visit->attachment_url);

        $storedRelativePath = str_replace('/storage/', '', (string) $visit->attachment_url);
        Storage::disk('public')->assertExists($storedRelativePath);

        $waLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::KUNJUNGAN_BARU)
            ->firstOrFail();
        $this->assertSame('081234569876', $waLog->recipient_phone);
        $this->assertSame(WaLogStatusEnum::SENT, $waLog->status);
        $this->assertStringContainsString('PST-001', $waLog->message_body);

        Mail::assertSent(VisitConfirmationMail::class, fn (VisitConfirmationMail $mail): bool => $mail->hasTo('andi@kampus.ac.id')
            && str_contains($mail->envelope()->subject, 'PST-001'));
    }

    public function test_public_office_visit_queues_wa_notification_even_when_other_satker_user_is_logged_in(): void
    {
        Mail::fake();
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $staffA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id]);

        $unitB = Unit::factory()->create(['satker_id' => $satkerB->id, 'code' => 'UMUM', 'name' => 'Subbagian Umum']);
        $employeeB = User::factory()->withRole(RoleEnum::ADMIN)->create([
            'satker_id' => $satkerB->id,
            'unit_id' => $unitB->id,
            'full_name' => 'Kepala Subbagian Umum Lobar',
            'phone_wa' => '081900001111',
        ]);
        $officeServiceB = ServiceType::factory()->create([
            'satker_id' => $satkerB->id,
            'category' => ServiceCategoryEnum::URUSAN_KANTOR,
            'name' => 'Koordinasi Dinas',
        ]);

        // Logged in as Satker A staff, submitting Satker B's public guestbook
        $this->actingAs($staffA)
            ->post(route('public.guestbook.store', $satkerB), [
                'phone_wa' => '081555666777',
                'full_name' => 'Rina Kartika',
                'gender' => 'P',
                'occupation' => OccupationEnum::ASN->value,
                'education' => EducationEnum::SARJANA->value,
                'institution_name' => 'Bappeda Lobar',
                'visit_category' => 'URUSAN_KANTOR',
                'service_type_id' => $officeServiceB->id,
                'target_unit_id' => $unitB->id,
                'target_employee_id' => $employeeB->id,
                'purpose_detail' => 'Koordinasi penyusunan publikasi daerah.',
            ])
            ->assertRedirect(route('public.guestbook.create', $satkerB));

        $visit = Visit::withoutGlobalScopes()->where('satker_id', $satkerB->id)->firstOrFail();
        $this->assertSame(VisitCategoryEnum::URUSAN_KANTOR, $visit->visit_category);
        $this->assertSame($employeeB->id, $visit->target_employee_id);

        $waLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::TAMU_DATANG)
            ->firstOrFail();
        $this->assertSame($satkerB->id, $waLog->satker_id);
        $this->assertSame('081900001111', $waLog->recipient_phone);
        $this->assertSame(WaTemplateTypeEnum::TAMU_DATANG, $waLog->template_type);
        $this->assertSame(WaLogStatusEnum::SENT, $waLog->status);
        $this->assertNotNull($waLog->sent_at);
        $this->assertStringContainsString('Rina Kartika', $waLog->message_body);

        $visitorWaLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::KUNJUNGAN_BARU)
            ->firstOrFail();
        $this->assertSame($satkerB->id, $visitorWaLog->satker_id);
        $this->assertSame('081555666777', $visitorWaLog->recipient_phone);
        $this->assertSame(WaLogStatusEnum::SENT, $visitorWaLog->status);

        Mail::assertNothingSent();
    }

    public function test_operator_can_input_manual_visit_update_status_and_escalate_pst_to_ticket(): void
    {
        Mail::fake();
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $pstUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Permintaan Data Publikasi',
            'sla_days' => 5,
        ]);

        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'unit_id' => $pstUnit->id,
        ]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        // Viewer cannot manually create visit
        $this->actingAs($viewer)
            ->post(route('visits.store'), [
                'phone_wa' => '081234564321',
                'full_name' => 'Test Viewer Block',
                'institution_type' => InstitutionTypeEnum::UMUM->value,
                'visit_category' => 'PST',
                'service_type_id' => $pstService->id,
                'purpose_detail' => 'Blocked',
            ])
            ->assertForbidden();

        // Operator inputs manual walk-in PST visit
        $this->actingAs($operator)
            ->post(route('visits.store'), [
                'phone_wa' => '081234564321',
                'full_name' => 'Dewi Lestari',
                'email' => 'dewi@sinardata.co.id',
                'institution_type' => InstitutionTypeEnum::SWASTA->value,
                'institution_name' => 'PT Sinar Data',
                'visit_category' => 'PST',
                'service_type_id' => $pstService->id,
                'purpose_detail' => 'Permintaan data PDRB triwulanan 2020-2025.',
            ])
            ->assertRedirect(route('visits.index'));

        Mail::assertSent(VisitConfirmationMail::class, fn (VisitConfirmationMail $mail): bool => $mail->hasTo('dewi@sinardata.co.id'));

        $visit = Visit::withoutGlobalScopes()->firstOrFail();
        $this->assertSame(VisitStatusEnum::MENUNGGU, $visit->status);

        // Transition MENUNGGU -> DILAYANI
        $this->actingAs($operator)
            ->patch(route('visits.update-status', $visit), ['status' => 'DILAYANI'])
            ->assertRedirect();

        $visit->refresh();
        $this->assertSame(VisitStatusEnum::DILAYANI, $visit->status);
        $this->assertSame($operator->id, $visit->handled_by);

        // Escalate PST visit to ServiceRequest ticket
        $this->actingAs($operator)
            ->post(route('visits.escalate', $visit), [
                'subject' => 'Permintaan Data PDRB 2020-2025',
                'description' => 'Butuh pengolahan tabel PDRB seri tahunan & triwulanan.',
            ])
            ->assertRedirect();

        $visit->refresh();
        $this->assertSame(VisitStatusEnum::SELESAI, $visit->status);
        $this->assertNotNull($visit->checkout_at);
        $this->assertNotNull($visit->linked_request_id);

        $ticket = ServiceRequest::withoutGlobalScopes()->findOrFail($visit->linked_request_id);
        $this->assertSame(RequestChannelEnum::WALK_IN_PST, $ticket->channel);
        $this->assertSame('4321', $ticket->tracking_pin);
        $this->assertSame(RequestStatusEnum::DIAJUKAN, $ticket->current_status);
        $expectedDueDate = app(WorkingDayService::class)
            ->addWorkingDays($satker, now(), 5)
            ->toDateString();
        $this->assertSame($expectedDueDate, $ticket->due_date?->toDateString());
        $this->assertStringStartsWith('REQ-5271-'.now()->format('Ymd').'-001', $ticket->ticket_number);

        $log = RequestTrackingLog::query()->where('request_id', $ticket->id)->firstOrFail();
        $this->assertNull($log->status_from);
        $this->assertSame(RequestStatusEnum::DIAJUKAN, $log->status_to);
        $this->assertTrue($log->is_visible_to_visitor);

        Mail::assertSent(ServiceRequestCreatedMail::class, fn (ServiceRequestCreatedMail $mail): bool => $mail->hasTo('dewi@sinardata.co.id')
            && $mail->serviceRequest->id === $ticket->id);

        // Duplicate escalation must be rejected
        $this->actingAs($operator)
            ->post(route('visits.escalate', $visit), [])
            ->assertSessionHasErrors('visit');

        // Visits index loads cleanly with filters
        $this->actingAs($operator)
            ->get(route('visits.index', ['category' => 'PST', 'status' => 'SELESAI']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visits/index')
                ->has('visits.data', 1)
                ->where('visits.data.0.linked_request.ticket_number', $ticket->ticket_number),
            );
    }

    public function test_queue_numbers_increment_per_satker_category_and_day_with_dynamic_custom_answers(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $unitA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'UMUM', 'name' => 'Umum']);

        $perpustakaanA = ServiceType::factory()->create([
            'satker_id' => $satkerA->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Perpustakaan',
            'sort_order' => 1,
            'custom_fields' => [
                [
                    'key' => 'judul_publikasi',
                    'label' => 'Judul Publikasi',
                    'type' => 'text',
                    'options' => [],
                    'required' => true,
                ],
                [
                    'key' => 'bentuk_layanan',
                    'label' => 'Bentuk Layanan',
                    'type' => 'select',
                    'options' => ['Baca di Tempat', 'Salinan Digital'],
                    'required' => false,
                ],
            ],
        ]);

        $konsultasiA = ServiceType::factory()->create([
            'satker_id' => $satkerA->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
            'sort_order' => 2,
        ]);

        $officeServiceA = ServiceType::factory()->create([
            'satker_id' => $satkerA->id,
            'category' => ServiceCategoryEnum::URUSAN_KANTOR,
            'name' => 'Koordinasi Dinas',
            'sort_order' => 1,
        ]);

        $pstServiceB = ServiceType::factory()->create([
            'satker_id' => $satkerB->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Perpustakaan Lobar',
            'sort_order' => 1,
        ]);

        // Public GET orders PST services by sort_order
        $this->get(route('public.guestbook.create', $satkerA))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('pstServices.0.name', 'Perpustakaan')
                ->where('pstServices.1.name', 'Konsultasi Statistik')
                ->has('occupations', count(OccupationEnum::cases()))
                ->has('educations', count(EducationEnum::cases())),
            );

        // Missing required custom field fails validation
        $this->post(route('public.guestbook.store', $satkerA), [
            'phone_wa' => '081111111111',
            'full_name' => 'Tamu Satu',
            'gender' => 'L',
            'occupation' => OccupationEnum::LAINNYA->value,
            'education' => EducationEnum::SMA->value,
            'visit_category' => 'PST',
            'service_type_id' => $perpustakaanA->id,
            'purpose_detail' => 'Mencari publikasi Kota Mataram Dalam Angka.',
            'custom_answers' => [
                'bentuk_layanan' => 'Salinan Digital',
            ],
        ])->assertSessionHasErrors('custom_answers.judul_publikasi');

        // Invalid select option fails validation
        $this->post(route('public.guestbook.store', $satkerA), [
            'phone_wa' => '081111111111',
            'full_name' => 'Tamu Satu',
            'gender' => 'L',
            'occupation' => OccupationEnum::LAINNYA->value,
            'education' => EducationEnum::SMA->value,
            'visit_category' => 'PST',
            'service_type_id' => $perpustakaanA->id,
            'purpose_detail' => 'Mencari publikasi Kota Mataram Dalam Angka.',
            'custom_answers' => [
                'judul_publikasi' => 'Kota Mataram Dalam Angka 2026',
                'bentuk_layanan' => 'Opsi Palsu',
            ],
        ])->assertSessionHasErrors('custom_answers.bentuk_layanan');

        // Valid PST submission #1 -> PST-001 with custom_answers
        $this->post(route('public.guestbook.store', $satkerA), [
            'phone_wa' => '081111111111',
            'full_name' => 'Tamu Satu',
            'gender' => 'L',
            'occupation' => OccupationEnum::LAINNYA->value,
            'education' => EducationEnum::SMA->value,
            'visit_category' => 'PST',
            'service_type_id' => $perpustakaanA->id,
            'purpose_detail' => 'Mencari publikasi Kota Mataram Dalam Angka.',
            'custom_answers' => [
                'judul_publikasi' => 'Kota Mataram Dalam Angka 2026',
                'bentuk_layanan' => 'Salinan Digital',
            ],
        ])->assertSessionHas('guestbookReceipt.queue_number', 'PST-001');

        $visit1 = Visit::withoutGlobalScopes()->where('satker_id', $satkerA->id)->latest('id')->firstOrFail();
        $this->assertSame('PST-001', $visit1->queue_number);
        $this->assertSame([
            'judul_publikasi' => 'Kota Mataram Dalam Angka 2026',
            'bentuk_layanan' => 'Salinan Digital',
        ], $visit1->custom_answers);

        // Valid PST submission #2 -> PST-002
        $this->post(route('public.guestbook.store', $satkerA), [
            'phone_wa' => '081111111112',
            'full_name' => 'Tamu Dua',
            'gender' => 'P',
            'occupation' => OccupationEnum::ASN->value,
            'education' => EducationEnum::SARJANA->value,
            'visit_category' => 'PST',
            'service_type_id' => $konsultasiA->id,
            'purpose_detail' => 'Konsultasi indeks harga konsumen.',
        ])->assertSessionHas('guestbookReceipt.queue_number', 'PST-002');

        // Valid URUSAN_KANTOR submission #1 -> KTR-001
        $this->post(route('public.guestbook.store', $satkerA), [
            'phone_wa' => '081111111113',
            'full_name' => 'Tamu Kantor',
            'gender' => 'L',
            'occupation' => OccupationEnum::ASN->value,
            'education' => EducationEnum::SARJANA->value,
            'visit_category' => 'URUSAN_KANTOR',
            'service_type_id' => $officeServiceA->id,
            'target_unit_id' => $unitA->id,
            'purpose_detail' => 'Antar surat dinas.',
        ])->assertSessionHas('guestbookReceipt.queue_number', 'KTR-001');

        // Satker B starts independently at PST-001
        $this->post(route('public.guestbook.store', $satkerB), [
            'phone_wa' => '081111111114',
            'full_name' => 'Tamu Lobar',
            'gender' => 'L',
            'occupation' => OccupationEnum::LAINNYA->value,
            'education' => EducationEnum::SMA->value,
            'visit_category' => 'PST',
            'service_type_id' => $pstServiceB->id,
            'purpose_detail' => 'Butuh data Lobar.',
        ])->assertSessionHas('guestbookReceipt.queue_number', 'PST-001');
    }

    public function test_visits_index_only_shows_pst_and_urusan_kantor_while_undangan_has_separate_events_list(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create(['satker_id' => $satker->id, 'full_name' => 'Peserta Rapat']);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_code' => 'EVT-5271-2026-001',
            'title' => 'Rapat Koordinasi Statistik',
        ]);
        $invitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'visitor_id' => $visitor->id,
            'invitee_name' => 'Peserta Rapat',
            'invite_code' => 'INV-TEST-001',
        ]);

        $pstVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::MENUNGGU,
            'checkin_at' => now(),
        ]);

        $officeVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'visit_category' => VisitCategoryEnum::URUSAN_KANTOR,
            'status' => VisitStatusEnum::SELESAI,
            'checkin_at' => now(),
        ]);

        $invitationVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'invitation_id' => $invitation->id,
            'visit_category' => VisitCategoryEnum::UNDANGAN,
            'status' => VisitStatusEnum::SELESAI,
            'purpose_detail' => 'Kehadiran Undangan: Rapat Koordinasi Statistik',
            'checkin_at' => now(),
        ]);

        // 1. visits.index excludes UNDANGAN from list, stats, and category filter options
        $this->actingAs($admin)
            ->get(route('visits.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visits/index')
                ->has('visits.data', 2)
                ->has('categories', 2)
                ->where('stats.todayTotal', 2)
                ->where('stats.completedToday', 1)
                ->where('visits.data', fn ($rows) => collect($rows)->pluck('id')->sort()->values()->all() === collect([$pstVisit->id, $officeVisit->id])->sort()->values()->all()),
            );

        // Even requesting ?category=UNDANGAN on visits.index still excludes UNDANGAN
        $this->actingAs($admin)
            ->get(route('visits.index', ['category' => VisitCategoryEnum::UNDANGAN->value]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visits/index')
                ->has('visits.data', 2)
                ->where('filters.category', ''),
            );

        // 2. events.invitation-visits shows ONLY UNDANGAN visits and supports filtering by event_id
        $this->actingAs($admin)
            ->get(route('events.invitation-visits', ['event_id' => $event->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/invitation-visits')
                ->has('visits.data', 1)
                ->where('visits.data.0.id', $invitationVisit->id)
                ->where('visits.data.0.invitation.invite_code', 'INV-TEST-001')
                ->where('visits.data.0.event.event_code', 'EVT-5271-2026-001')
                ->where('stats.total', 1)
                ->where('stats.todayTotal', 1)
                ->where('stats.eventsCount', 1),
            );

        // 3. Deleting an UNDANGAN visit redirects to events.invitation-visits
        $this->actingAs($admin)
            ->delete(route('visits.destroy', $invitationVisit))
            ->assertRedirect(route('events.invitation-visits'));

        $this->assertDatabaseMissing('visits', ['id' => $invitationVisit->id]);
    }

    public function test_walk_in_office_visit_notifies_on_duty_receptionist_and_pst_visit_notifies_both_on_duty_pst_officers(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $pstUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $umumUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'UMUM', 'is_pst' => false]);

        $receptionist = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'unit_id' => $umumUnit->id,
            'full_name' => 'Resepsionis Jaga',
            'phone_wa' => '081200001001',
        ]);
        $pstOfficer1 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'unit_id' => $pstUnit->id,
            'full_name' => 'Petugas PST Satu',
            'phone_wa' => '081200002001',
        ]);
        $pstOfficer2 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'unit_id' => $pstUnit->id,
            'full_name' => 'Petugas PST Dua',
            'phone_wa' => '081200002002',
        ]);

        $todayWita = now(DutyScheduleService::DEFAULT_TIMEZONE)->toDateString();

        DutySchedule::query()->create([
            'satker_id' => $satker->id,
            'duty_date' => $todayWita,
            'duty_role' => DutyRoleEnum::RESEPSIONIS,
            'slot_number' => 1,
            'user_id' => $receptionist->id,
        ]);
        DutySchedule::query()->create([
            'satker_id' => $satker->id,
            'duty_date' => $todayWita,
            'duty_role' => DutyRoleEnum::PST,
            'slot_number' => 1,
            'user_id' => $pstOfficer1->id,
        ]);
        DutySchedule::query()->create([
            'satker_id' => $satker->id,
            'duty_date' => $todayWita,
            'duty_role' => DutyRoleEnum::PST,
            'slot_number' => 2,
            'user_id' => $pstOfficer2->id,
        ]);

        $officeService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::URUSAN_KANTOR,
            'name' => 'Koordinasi Dinas',
        ]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        // 1. Walk-in URUSAN_KANTOR notifies on-duty receptionist (not PST officers)
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081311112222',
            'full_name' => 'Tamu Urusan Kantor',
            'gender' => 'L',
            'occupation' => OccupationEnum::ASN->value,
            'education' => EducationEnum::SARJANA->value,
            'institution_name' => 'Pemkot Mataram',
            'visit_category' => 'URUSAN_KANTOR',
            'service_type_id' => $officeService->id,
            'target_unit_id' => $umumUnit->id,
            'purpose_detail' => 'Antar surat resmi.',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $officeNotifiedPhones = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::TAMU_DATANG)
            ->pluck('recipient_phone')
            ->all();

        $this->assertSame(['081200001001'], $officeNotifiedPhones);

        // Clear logs before testing PST walk-in
        WaNotificationLog::withoutGlobalScopes()->delete();

        // 2. Walk-in PST notifies BOTH on-duty PST officers (PST 1 & PST 2, not receptionist)
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081333334444',
            'full_name' => 'Tamu PST',
            'gender' => 'P',
            'occupation' => OccupationEnum::PELAJAR_MAHASISWA->value,
            'education' => EducationEnum::SARJANA->value,
            'institution_name' => 'Universitas Mataram',
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Permintaan data inflasi.',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $pstNotifiedPhones = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::TAMU_DATANG)
            ->orderBy('recipient_phone')
            ->pluck('recipient_phone')
            ->all();

        $this->assertSame(['081200002001', '081200002002'], $pstNotifiedPhones);
    }
}
