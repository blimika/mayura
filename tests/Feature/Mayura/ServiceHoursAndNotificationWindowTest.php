<?php

namespace Tests\Feature\Mayura;

use App\Enums\DutyRoleEnum;
use App\Enums\EducationEnum;
use App\Enums\OccupationEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\FeedbackReminderMail;
use App\Mail\ServiceRequestCreatedMail;
use App\Mail\ServiceRequestStatusUpdatedMail;
use App\Models\DutySchedule;
use App\Models\Holiday;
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
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ServiceHoursAndNotificationWindowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_admin_can_configure_walk_in_service_hours_and_validation_rejects_invalid_range(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'service_start_time' => '08:00',
            'service_end_time' => '16:00',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        $this->actingAs($admin)
            ->get(route('master-settings.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('master-settings/index')
                ->where('settings.service_start_time', '08:00')
                ->where('settings.service_end_time', '16:00'),
            );

        // End time before/equal to start time must fail validation
        $this->actingAs($admin)
            ->patch(route('master-settings.update'), [
                'app_name' => 'MAYURA',
                'name' => 'BPS Kota Mataram',
                'address' => 'Jl. Jend. Sudirman',
                'service_start_time' => '15:00',
                'service_end_time' => '08:00',
            ])
            ->assertSessionHasErrors('service_end_time');

        // Valid custom service hours (08:30 - 15:00)
        $this->actingAs($admin)
            ->patch(route('master-settings.update'), [
                'app_name' => 'MAYURA',
                'name' => 'BPS Kota Mataram',
                'address' => 'Jl. Jend. Sudirman',
                'service_start_time' => '08:30',
                'service_end_time' => '15:00',
            ])
            ->assertRedirect(route('master-settings.edit'));

        $satker->refresh();
        $this->assertSame('08:30', $satker->service_start_time);
        $this->assertSame('15:00', $satker->service_end_time);
    }

    public function test_walk_in_visits_are_restricted_to_configured_weekday_service_hours(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'service_start_time' => '08:30',
            'service_end_time' => '15:00',
        ]);
        Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        $payload = [
            'phone_wa' => '081234561001',
            'full_name' => 'Tamu Jam Layanan',
            'gender' => 'L',
            'education' => EducationEnum::SARJANA->value,
            'occupation' => OccupationEnum::ASN->value,
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Konsultasi data',
        ];

        // Monday 07:45 (before 08:30) -> blocked, reopen_date is TODAY (2026-07-06)
        $this->travelTo(Carbon::create(2026, 7, 6, 7, 45, 0));
        $this->get(route('public.guestbook.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('officeStatus.is_open', false)
                ->where('officeStatus.is_before_open', true)
                ->where('officeStatus.is_outside_service_hours', true)
                ->where('officeStatus.service_start_time', '08:30')
                ->where('officeStatus.service_end_time', '15:00')
                ->where('officeStatus.reopen_date', '2026-07-06')
                ->where('officeStatus.reopen_label', fn (string $label): bool => str_contains($label, '06 Juli 2026') && str_contains($label, '08:30')),
            );
        $this->post(route('public.guestbook.store', $satker), $payload)
            ->assertSessionHasErrors('office_closed');
        $this->actingAs($operator)
            ->post(route('visits.store'), $payload)
            ->assertSessionHasErrors('office_closed');

        // Monday 15:15 (after 15:00) -> blocked, reopen_date is NEXT working day (Tuesday 2026-07-07)
        $this->travelTo(Carbon::create(2026, 7, 6, 15, 15, 0));
        $this->get(route('public.guestbook.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('officeStatus.is_open', false)
                ->where('officeStatus.is_before_open', false)
                ->where('officeStatus.is_outside_service_hours', true)
                ->where('officeStatus.reopen_date', '2026-07-07')
                ->where('officeStatus.reopen_label', fn (string $label): bool => str_contains($label, '07 Juli 2026') && str_contains($label, '08:30')),
            );
        $this->post(route('public.guestbook.store', $satker), $payload)
            ->assertSessionHasErrors('office_closed');

        // Monday 10:00 (within 08:30 - 15:00) -> allowed!
        $this->travelTo(Carbon::create(2026, 7, 6, 10, 0, 0));
        $this->post(route('public.guestbook.store', $satker), $payload)
            ->assertRedirect(route('public.guestbook.create', $satker))
            ->assertSessionHasNoErrors();

        $this->assertSame(1, Visit::withoutGlobalScopes()->count());
    }

    public function test_online_request_notifies_applicant_and_pst_officer_only_during_working_days_and_service_hours(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'service_start_time' => '08:00',
            'service_end_time' => '15:30',
        ]);
        $pstUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $pstOfficer = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'unit_id' => $pstUnit->id,
            'phone_wa' => '081900005555',
        ]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Permintaan Data Mikro',
            'sla_days' => 3,
            'requires_document' => false,
        ]);

        // Schedule PST officer on Wednesday 2026-07-08
        DutySchedule::query()->create([
            'satker_id' => $satker->id,
            'duty_date' => '2026-07-08',
            'duty_role' => DutyRoleEnum::PST,
            'slot_number' => 1,
            'user_id' => $pstOfficer->id,
        ]);

        // 1. Outside service hours (Wednesday 18:00 > 15:30): request is saved, NO notifications sent
        $this->travelTo(Carbon::create(2026, 7, 8, 18, 0, 0));
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '081234562001',
            'full_name' => 'Pemohon Malam',
            'email' => 'malam@example.id',
            'service_type_id' => $pstService->id,
            'subject' => 'Data Inflasi Malam',
            'description' => 'Diajukan di luar jam layanan.',
        ])->assertRedirect(route('public.requests.create', $satker));

        $this->assertSame(1, ServiceRequest::withoutGlobalScopes()->count());
        $this->assertSame(0, WaNotificationLog::withoutGlobalScopes()->count());
        Mail::assertNothingSent();

        // 2. Weekend (Saturday 10:00): request is saved, NO notifications sent
        $this->travelTo(Carbon::create(2026, 7, 11, 10, 0, 0));
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '081234562002',
            'full_name' => 'Pemohon Sabtu',
            'email' => 'sabtu@example.id',
            'service_type_id' => $pstService->id,
            'subject' => 'Data Inflasi Sabtu',
            'description' => 'Diajukan pada akhir pekan.',
        ])->assertRedirect(route('public.requests.create', $satker));

        $this->assertSame(2, ServiceRequest::withoutGlobalScopes()->count());
        $this->assertSame(0, WaNotificationLog::withoutGlobalScopes()->count());
        Mail::assertNothingSent();

        // 3. Working day Holiday (Thursday 2026-07-09 registered holiday, 10:00): NO notifications sent
        Holiday::factory()->create([
            'satker_id' => $satker->id,
            'holiday_date' => '2026-07-09',
            'name' => 'Hari Libur Nasional',
            'is_national' => true,
        ]);
        $this->travelTo(Carbon::create(2026, 7, 9, 10, 0, 0));
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '081234562003',
            'full_name' => 'Pemohon Libur',
            'email' => 'libur@example.id',
            'service_type_id' => $pstService->id,
            'subject' => 'Data Inflasi Libur',
            'description' => 'Diajukan pada hari libur.',
        ])->assertRedirect(route('public.requests.create', $satker));

        $this->assertSame(3, ServiceRequest::withoutGlobalScopes()->count());
        $this->assertSame(0, WaNotificationLog::withoutGlobalScopes()->count());
        Mail::assertNothingSent();

        // 4. Working day & within service hours (Wednesday 2026-07-08, 10:00): sends BOTH applicant TIKET_BARU & officer PERMINTAAN_ONLINE_BARU
        $this->travelTo(Carbon::create(2026, 7, 8, 10, 0, 0));
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '081234562004',
            'full_name' => 'Pemohon Jam Kerja',
            'email' => 'jamkerja@example.id',
            'service_type_id' => $pstService->id,
            'subject' => 'Data Susenas Jam Kerja',
            'description' => 'Diajukan pada hari kerja dan jam layanan.',
        ])->assertRedirect(route('public.requests.create', $satker));

        $applicantLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::TIKET_BARU)
            ->where('recipient_phone', '081234562004')
            ->first();
        $this->assertNotNull($applicantLog);
        $this->assertSame(WaLogStatusEnum::SENT, $applicantLog->status);

        $officerLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::PERMINTAAN_ONLINE_BARU)
            ->where('recipient_phone', '081900005555')
            ->first();
        $this->assertNotNull($officerLog);
        $this->assertSame(WaLogStatusEnum::SENT, $officerLog->status);
        $this->assertStringContainsString('Pemohon Jam Kerja', $officerLog->message_body);
        $this->assertStringContainsString('Data Susenas Jam Kerja', $officerLog->message_body);

        Mail::assertSent(ServiceRequestCreatedMail::class, 1);
        Mail::assertSent(ServiceRequestCreatedMail::class, fn (ServiceRequestCreatedMail $mail): bool => $mail->hasTo('jamkerja@example.id'));
    }

    public function test_automatic_completion_and_status_notifications_are_suppressed_outside_service_hours(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'service_start_time' => '08:00',
            'service_end_time' => '15:30',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'phone_wa' => '081234563001',
            'email' => 'pengunjung@example.id',
        ]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        $visit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $pstService->id,
            'status' => VisitStatusEnum::DILAYANI,
        ]);

        $ticket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $pstService->id,
            'current_status' => RequestStatusEnum::DIPROSES,
        ]);

        // Outside service hours (Wednesday 17:30 > 15:30):
        // - Visit completion suppresses automatic feedback WA/Email
        // - Ticket status update ALWAYS dispatches WA & Email status notification immediately
        $this->travelTo(Carbon::create(2026, 7, 8, 17, 30, 0));

        $this->actingAs($admin)
            ->patch(route('visits.update-status', $visit), ['status' => VisitStatusEnum::SELESAI->value])
            ->assertRedirect();

        $this->actingAs($admin)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::SELESAI->value,
                'public_note' => 'Selesai di luar jam kerja.',
            ])
            ->assertRedirect();

        $visit->refresh();
        $ticket->refresh();
        $this->assertSame(VisitStatusEnum::SELESAI, $visit->status);
        $this->assertNull($visit->feedback_reminded_at);
        $this->assertSame(RequestStatusEnum::SELESAI, $ticket->current_status);

        $this->assertSame(
            1,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::UPDATE_STATUS)
                ->where('recipient_phone', '081234563001')
                ->count(),
        );
        $this->assertSame(
            0,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::PENGINGAT_SURVEI)
                ->count(),
        );
        Mail::assertNotSent(FeedbackReminderMail::class);
        Mail::assertSent(ServiceRequestStatusUpdatedMail::class, 1);
    }
}
