<?php

namespace Tests\Feature\Mayura;

use App\Enums\EducationEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Models\Holiday;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use App\Services\WorkingDayService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class InternationalWhatsAppAndWorkingDayTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_international_whatsapp_numbers_work_across_guestbook_lookup_requests_and_wa_gateway(): void
    {
        Mail::fake();
        Http::fake([
            'https://wa-gateway.test/send' => Http::response(['success' => true], 200),
        ]);

        // Travel to a regular working day (Wednesday, 2026-07-08)
        $this->travelTo(Carbon::create(2026, 7, 8, 10, 0, 0));

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'wa_gateway_url' => 'https://wa-gateway.test/send',
            'wa_gateway_api_key' => 'test-key',
        ]);
        Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
            'sla_days' => 2,
            'requires_document' => false,
        ]);

        // Visitor from Japan (+81) submits walk-in guestbook on a working day
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '+81 90-1234-5678',
            'full_name' => 'Kenji Takahashi',
            'gender' => 'L',
            'education' => EducationEnum::MAGISTER->value,
            'occupation' => OccupationEnum::PENELITI_DOSEN->value,
            'institution_type' => InstitutionTypeEnum::AKADEMISI_MAHASISWA->value,
            'institution_name' => 'Kyoto University',
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Tourism statistical consultation',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $visitor = Visitor::withoutGlobalScopes()->where('satker_id', $satker->id)->firstOrFail();
        $this->assertSame('+819012345678', $visitor->phone_wa);

        // WA Gateway must receive 819012345678 (NOT 62819012345678!)
        Http::assertSent(fn ($request): bool => $request->url() === 'https://wa-gateway.test/send'
            && $request['number'] === '819012345678');

        // Visitor lookup must find visitor whether queried with +81, 0081, or formatted spaces
        $this->getJson(route('public.visitors.lookup', [
            'satker' => $satker->slug,
            'phone_wa' => '0081 90-1234-5678',
        ]))
            ->assertOk()
            ->assertJson([
                'found' => true,
                'visitor' => [
                    'full_name' => 'Kenji Takahashi',
                    'phone_wa' => '+819012345678',
                ],
            ]);

        // Visitor from Singapore (+65) submits online request and gets valid tracking PIN (last 4 digits)
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '+65 9123 4567',
            'full_name' => 'Tan Wei Ming',
            'gender' => 'L',
            'institution_type' => InstitutionTypeEnum::SWASTA->value,
            'institution_name' => 'ASEAN Research Group',
            'service_type_id' => $pstService->id,
            'subject' => 'Regional Trade Dataset',
            'description' => 'Need NTB trade statistics 2020-2025.',
        ])
            ->assertRedirect(route('public.requests.create', $satker))
            ->assertSessionHas('requestReceipt.tracking_pin', '4567');

        $ticket = ServiceRequest::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertSame('4567', $ticket->tracking_pin);

        $sgLog = WaNotificationLog::withoutGlobalScopes()
            ->where('recipient_phone', '+6591234567')
            ->first();
        $this->assertNotNull($sgLog);

        Http::assertSent(fn ($request): bool => $request->url() === 'https://wa-gateway.test/send'
            && $request['number'] === '6591234567');
    }

    public function test_walk_in_visits_are_blocked_on_saturday_sunday_and_registered_holidays_while_online_requests_remain_open(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
            'sla_days' => 2,
            'requires_document' => false,
        ]);

        // Register a weekday public holiday: Monday 2026-08-17
        Holiday::factory()->create([
            'satker_id' => $satker->id,
            'holiday_date' => '2026-08-17',
            'name' => 'Hari Kemerdekaan Republik Indonesia',
            'is_national' => true,
        ]);

        $walkInPayload = [
            'phone_wa' => '081234567890',
            'full_name' => 'Budi Santoso',
            'gender' => 'L',
            'education' => EducationEnum::SARJANA->value,
            'occupation' => OccupationEnum::ASN->value,
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Konsultasi data',
        ];

        // 1. Saturday (2026-08-15): office closed, next working day skips Sunday AND Monday 17 Aug holiday -> Tuesday 2026-08-18
        $this->travelTo(Carbon::create(2026, 8, 15, 10, 0, 0));

        $this->get(route('public.guestbook.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/guestbook')
                ->where('officeStatus.is_open', false)
                ->where('officeStatus.is_weekend', true)
                ->where('officeStatus.next_working_day', '2026-08-18'),
            );

        $this->post(route('public.guestbook.store', $satker), $walkInPayload)
            ->assertSessionHasErrors('office_closed');

        $this->actingAs($operator)
            ->post(route('visits.store'), $walkInPayload)
            ->assertSessionHasErrors('office_closed');

        $this->assertSame(0, Visit::withoutGlobalScopes()->count());

        // Online request IS STILL ALLOWED on Saturday, and SLA (2 working days) skips Sun 16 + Mon 17 (Holiday) -> Tue 18 (day 1), Wed 19 (day 2)
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '+60 12-345 6789',
            'full_name' => 'Aisyah Malaysia',
            'service_type_id' => $pstService->id,
            'subject' => 'Permohonan Online Akhir Pekan',
            'description' => 'Diajukan pada hari Sabtu.',
        ])->assertRedirect(route('public.requests.create', $satker));

        $weekendTicket = ServiceRequest::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertSame('2026-08-19', $weekendTicket->due_date?->toDateString());

        // 2. Sunday (2026-08-16): office closed
        $this->travelTo(Carbon::create(2026, 8, 16, 10, 0, 0));
        $this->post(route('public.guestbook.store', $satker), $walkInPayload)
            ->assertSessionHasErrors('office_closed');

        // 3. Monday Holiday (2026-08-17): office closed with holiday name
        $this->travelTo(Carbon::create(2026, 8, 17, 10, 0, 0));
        $this->get(route('public.guestbook.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('officeStatus.is_open', false)
                ->where('officeStatus.is_holiday', true)
                ->where('officeStatus.holiday_name', 'Hari Kemerdekaan Republik Indonesia')
                ->where('officeStatus.next_working_day', '2026-08-18'),
            );
        $this->post(route('public.guestbook.store', $satker), $walkInPayload)
            ->assertSessionHasErrors('office_closed');

        // 4. Tuesday (2026-08-18): working day -> walk-in succeeds!
        $this->travelTo(Carbon::create(2026, 8, 18, 9, 30, 0));
        $this->post(route('public.guestbook.store', $satker), $walkInPayload)
            ->assertRedirect(route('public.guestbook.create', $satker))
            ->assertSessionHasNoErrors();

        $this->assertSame(1, Visit::withoutGlobalScopes()->count());
    }

    public function test_sla_due_date_indicator_and_filters_count_working_days_only(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create(['satker_id' => $satker->id]);
        $serviceType = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'sla_days' => 3,
        ]);

        // Holiday on Monday 2026-08-17
        Holiday::factory()->create([
            'satker_id' => $satker->id,
            'holiday_date' => '2026-08-17',
            'name' => 'Hari Kemerdekaan RI',
            'is_national' => true,
        ]);

        // Travel to Friday 2026-08-14
        $this->travelTo(Carbon::create(2026, 8, 14, 9, 0, 0));

        /** @var WorkingDayService $workingDays */
        $workingDays = app(WorkingDayService::class);

        // From Friday 14 Aug + 3 working days:
        // Sat 15 (skip), Sun 16 (skip), Mon 17 (holiday, skip), Tue 18 (1), Wed 19 (2), Thu 20 (3) -> 2026-08-20
        $this->assertSame('2026-08-20', $workingDays->addWorkingDays($satker, now(), 3)->toDateString());

        // Ticket due Tuesday 2026-08-18 (next working day after Friday 14 -> 1 working day left = YELLOW!)
        $yellowTicket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::DIPROSES,
            'due_date' => '2026-08-18',
        ]);

        // Ticket due Wednesday 2026-08-19 (2 working days left = GREEN!)
        $greenTicket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::DIAJUKAN,
            'due_date' => '2026-08-19',
        ]);

        // Ticket due Wednesday 2026-08-12 (2 working days overdue on Friday 14: Thu 13, Fri 14 = RED!)
        $redTicket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::VERIFIKASI_BERKAS,
            'due_date' => '2026-08-12',
        ]);

        $this->assertSame('YELLOW', $yellowTicket->slaIndicator()['level']);
        $this->assertSame(1, $yellowTicket->slaIndicator()['days_remaining']);

        $this->assertSame('GREEN', $greenTicket->slaIndicator()['level']);
        $this->assertSame(2, $greenTicket->slaIndicator()['days_remaining']);

        $this->assertSame('RED', $redTicket->slaIndicator()['level']);
        $this->assertSame(-2, $redTicket->slaIndicator()['days_remaining']);

        // Dashboard requests SLA filters must classify Tuesday 18 Aug as YELLOW (H-1 working day) on Friday 14 Aug
        $this->actingAs($admin)
            ->get(route('requests.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.slaWarning', 1)
                ->where('stats.slaOverdue', 1),
            );

        $this->actingAs($admin)
            ->get(route('requests.index', ['sla' => 'YELLOW']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('requests.data', 1)
                ->where('requests.data.0.id', $yellowTicket->id),
            );
    }

    public function test_admin_can_manage_holidays_and_load_indonesian_national_presets(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        // Operator cannot manage holidays
        $this->actingAs($operator)
            ->get(route('holidays.index'))
            ->assertForbidden();

        // Admin loads 2026 national holiday presets
        $this->actingAs($admin)
            ->post(route('holidays.load-presets'), ['year' => 2026])
            ->assertRedirect(route('holidays.index', ['year' => 2026]));

        $this->assertGreaterThanOrEqual(15, Holiday::withoutGlobalScopes()->where('satker_id', $satker->id)->count());

        // Admin creates a custom regional holiday / cuti bersama
        $this->actingAs($admin)
            ->post(route('holidays.store'), [
                'holiday_date' => '2026-07-22',
                'name' => 'Cuti Bersama Khusus Daerah',
                'is_national' => false,
                'description' => 'Dispensasi daerah',
            ])
            ->assertRedirect(route('holidays.index', ['year' => 2026]));

        $holiday = Holiday::withoutGlobalScopes()
            ->where('satker_id', $satker->id)
            ->whereDate('holiday_date', '2026-07-22')
            ->firstOrFail();

        $this->assertFalse($holiday->is_national);

        // Admin updates the holiday
        $this->actingAs($admin)
            ->put(route('holidays.update', $holiday), [
                'holiday_date' => '2026-07-22',
                'name' => 'Libur Daerah Diperbarui',
                'is_national' => false,
                'description' => 'Diperbarui',
            ])
            ->assertRedirect(route('holidays.index', ['year' => 2026]));

        $this->assertSame('Libur Daerah Diperbarui', $holiday->refresh()->name);

        // Admin deletes the holiday
        $this->actingAs($admin)
            ->delete(route('holidays.destroy', $holiday))
            ->assertRedirect(route('holidays.index', ['year' => 2026]));

        $this->assertDatabaseMissing('holidays', ['id' => $holiday->id]);
    }
}
