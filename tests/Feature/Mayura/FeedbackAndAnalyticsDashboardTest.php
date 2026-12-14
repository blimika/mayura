<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\Event;
use App\Models\Feedback;
use App\Models\Holiday;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Services\DutyScheduleService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class FeedbackAndAnalyticsDashboardTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_public_satisfaction_survey_validates_completion_and_prevents_duplicates(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $visitor = Visitor::factory()->create(['satker_id' => $satker->id]);
        $serviceType = ServiceType::factory()->create(['satker_id' => $satker->id, 'category' => ServiceCategoryEnum::PST]);

        $waitingVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::MENUNGGU,
        ]);

        $doneVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::SELESAI,
            'checkout_at' => now(),
        ]);

        $doneTicket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'completed_at' => now(),
        ]);

        // Unfinished visit cannot be rated
        $this->post(route('public.feedback.store', $satker), [
            'visit_code' => $waitingVisit->visit_code,
            'staff_rating' => 5,
            'facility_rating' => 5,
            'comment' => 'Harusnya ditolak',
        ])->assertSessionHasErrors('visit_code');

        // Missing split ratings must fail validation
        $this->post(route('public.feedback.store', $satker), [
            'visit_code' => $doneVisit->visit_code,
        ])->assertSessionHasErrors(['staff_rating', 'facility_rating']);

        // Completed visit can be rated once with split staff and facility ratings
        $this->get(route('public.feedback.create', ['satker' => $satker, 'visit' => $doneVisit->visit_code]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/feedback')
                ->where('surveyTarget.is_eligible', true)
                ->where('surveyTarget.already_submitted', false),
            );

        $this->post(route('public.feedback.store', $satker), [
            'visit_code' => $doneVisit->visit_code,
            'staff_rating' => 5,
            'facility_rating' => 4,
            'comment' => 'Petugas cepat dan ramah, ruang tunggu nyaman.',
        ])
            ->assertRedirect(route('public.feedback.create', ['satker' => $satker, 'visit' => $doneVisit->visit_code]))
            ->assertSessionHas('feedbackReceipt.staff_rating', 5)
            ->assertSessionHas('feedbackReceipt.facility_rating', 4)
            ->assertSessionHas('feedbackReceipt.rating', 4.5);

        $this->assertDatabaseHas('feedbacks', [
            'satker_id' => $satker->id,
            'visit_id' => $doneVisit->id,
            'staff_rating' => 5,
            'facility_rating' => 4,
            'rating' => 4.5,
        ]);

        // Revisiting survey page shows existing split ratings
        $this->get(route('public.feedback.create', ['satker' => $satker, 'visit' => $doneVisit->visit_code]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('surveyTarget.already_submitted', true)
                ->where('surveyTarget.existing_staff_rating', 5)
                ->where('surveyTarget.existing_facility_rating', 4)
                ->where('surveyTarget.existing_rating', 4.5),
            );

        // Duplicate rating on same visit rejected
        $this->post(route('public.feedback.store', $satker), [
            'visit_code' => $doneVisit->visit_code,
            'staff_rating' => 4,
            'facility_rating' => 4,
        ])->assertSessionHasErrors('visit_code');

        // Completed ticket can also be rated once
        $this->post(route('public.feedback.store', $satker), [
            'ticket_number' => $doneTicket->ticket_number,
            'staff_rating' => 4,
            'facility_rating' => 4,
            'comment' => 'Data lengkap.',
        ])->assertRedirect();

        $this->post(route('public.feedback.store', $satker), [
            'ticket_number' => $doneTicket->ticket_number,
            'staff_rating' => 3,
            'facility_rating' => 3,
        ])->assertSessionHasErrors('ticket_number');

        // Visitor can edit/revise previously submitted feedback for BOTH visit and ticket without creating duplicates
        $this->put(route('public.feedback.update', $satker), [
            'visit_code' => $doneVisit->visit_code,
            'staff_rating' => 5,
            'facility_rating' => 5,
            'comment' => 'Diperbarui: pelayanan sangat memuaskan.',
        ])
            ->assertRedirect(route('public.feedback.create', ['satker' => $satker, 'visit' => $doneVisit->visit_code]))
            ->assertSessionHas('feedbackReceipt.updated', true)
            ->assertSessionHas('feedbackReceipt.rating', 5);

        $this->assertSame(1, Feedback::withoutGlobalScopes()->where('visit_id', $doneVisit->id)->count());
        $this->assertDatabaseHas('feedbacks', [
            'visit_id' => $doneVisit->id,
            'staff_rating' => 5,
            'facility_rating' => 5,
            'rating' => 5,
            'comment' => 'Diperbarui: pelayanan sangat memuaskan.',
        ]);

        $this->put(route('public.feedback.update', $satker), [
            'ticket_number' => $doneTicket->ticket_number,
            'staff_rating' => 5,
            'facility_rating' => 4,
            'comment' => 'Diperbarui: data sangat lengkap.',
        ])
            ->assertRedirect(route('public.feedback.create', ['satker' => $satker, 'ticket' => $doneTicket->ticket_number]))
            ->assertSessionHas('feedbackReceipt.updated', true)
            ->assertSessionHas('feedbackReceipt.rating', 4.5);

        $this->assertSame(1, Feedback::withoutGlobalScopes()->where('request_id', $doneTicket->id)->count());
        $this->assertDatabaseHas('feedbacks', [
            'request_id' => $doneTicket->id,
            'staff_rating' => 5,
            'facility_rating' => 4,
            'rating' => 4.5,
            'comment' => 'Diperbarui: data sangat lengkap.',
        ]);
    }

    public function test_analytics_dashboard_computes_kpis_trends_demographics_sla_and_satker_isolation(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);
        $superAdmin = User::factory()->superAdmin()->create();

        $visitorOpd = Visitor::factory()->create([
            'satker_id' => $satkerA->id,
            'institution_type' => InstitutionTypeEnum::OPD_PEMERINTAH,
        ]);
        $visitorCampus = Visitor::factory()->create([
            'satker_id' => $satkerA->id,
            'institution_type' => InstitutionTypeEnum::AKADEMISI_MAHASISWA,
        ]);
        $visitorB = Visitor::factory()->create([
            'satker_id' => $satkerB->id,
            'institution_type' => InstitutionTypeEnum::SWASTA,
        ]);

        $servicePstA = ServiceType::factory()->create([
            'satker_id' => $satkerA->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Data Mikro',
            'sla_days' => 3,
        ]);

        // Visits in Satker A
        Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorOpd->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::SELESAI,
            'checkin_at' => now(),
        ]);
        Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorCampus->id,
            'visit_category' => VisitCategoryEnum::URUSAN_KANTOR,
            'status' => VisitStatusEnum::MENUNGGU,
            'checkin_at' => now(),
        ]);

        // Isolated Visit in Satker B (must NOT appear for Viewer A)
        Visit::factory()->create([
            'satker_id' => $satkerB->id,
            'visitor_id' => $visitorB->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::SELESAI,
            'checkin_at' => now(),
        ]);

        // Event + Checked-in Invitation in Satker A
        $eventA = Event::factory()->create(['satker_id' => $satkerA->id, 'created_by' => $viewerA->id]);
        Invitation::factory()->create([
            'satker_id' => $satkerA->id,
            'event_id' => $eventA->id,
            'checkin_status' => CheckinStatusEnum::HADIR,
            'checkin_at' => now(),
        ]);

        // SLA Requests in Satker A: 1 on-time, 1 late, 1 active warning (tomorrow)
        ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorOpd->id,
            'service_type_id' => $servicePstA->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'due_date' => now()->addDay()->toDateString(),
            'completed_at' => now(),
        ]);
        ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorCampus->id,
            'service_type_id' => $servicePstA->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'due_date' => now()->subDays(2)->toDateString(),
            'completed_at' => now(),
        ]);
        ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorOpd->id,
            'service_type_id' => $servicePstA->id,
            'current_status' => RequestStatusEnum::DIPROSES,
            'due_date' => now()->addDay()->toDateString(),
        ]);

        // Feedbacks in Satker A (ratings 5 and 3 -> avg 4.0; staff 5 & 4 -> 4.5; facility 5 & 2 -> 3.5)
        Feedback::factory()->create([
            'satker_id' => $satkerA->id,
            'rating' => 5,
            'staff_rating' => 5,
            'facility_rating' => 5,
        ]);
        Feedback::factory()->create([
            'satker_id' => $satkerA->id,
            'rating' => 3,
            'staff_rating' => 4,
            'facility_rating' => 2,
        ]);
        Feedback::factory()->create([
            'satker_id' => $satkerB->id,
            'rating' => 1,
            'staff_rating' => 1,
            'facility_rating' => 1,
        ]);

        $this->actingAs($viewerA)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('stats.todayVisitsCount', 2)
                ->where('stats.monthVisitsCount', 2)
                ->where('stats.openRequestsCount', 1)
                ->where('stats.slaAtRiskCount', 1)
                ->where('stats.todayCheckedInInvitationsCount', 1)
                ->where('stats.avgFeedbackRating', 4)
                ->where('stats.avgStaffRating', 4.5)
                ->where('stats.avgFacilityRating', 3.5)
                ->where('stats.feedbacksCount', 2)
                ->has('dailyTrends', 14)
                ->has('monthlyTrends', 6)
                ->where('dailyTrends.13.PST', 1)
                ->where('dailyTrends.13.URUSAN_KANTOR', 1)
                ->where('slaPerformance.0.completed_total', 2)
                ->where('slaPerformance.0.on_time', 1)
                ->where('slaPerformance.0.late', 1)
                ->where('slaPerformance.0.on_time_rate', 50)
                ->where('slaPerformance.0.in_progress', 1)
                ->has('recentVisits', 2)
                ->has('upcomingEvents', 1)
                ->where('upcomingEvents.0.attended_count', 1)
                ->missing('institutionBreakdown'),
            );

        // Super admin global mode sees combined total across Satker A + Satker B
        $this->actingAs($superAdmin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('stats.todayVisitsCount', 3)
                ->where('stats.feedbacksCount', 3),
            );
    }

    public function test_dashboard_exposes_office_status_duty_coverage_and_upcoming_holidays(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $u1 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'full_name' => 'Ayu Resepsionis']);
        $u2 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'full_name' => 'Budi PST Satu']);
        $u3 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'full_name' => 'Citra PST Dua']);

        Holiday::factory()->create([
            'satker_id' => $satker->id,
            'holiday_date' => '2026-12-25',
            'name' => 'Hari Raya Natal',
            'is_national' => true,
        ]);

        /** @var DutyScheduleService $dutyService */
        $dutyService = app(DutyScheduleService::class);
        // Monday 2026-12-14
        $dutyService->saveDayRoster($satker, '2026-12-14', $u1->id, $u2->id, $u3->id, null, $admin);

        // On Saturday 2026-12-12, office is closed and next working day roster (Monday 2026-12-14) is previewed
        $this->travelTo(Carbon::parse('2026-12-12 10:00:00', DutyScheduleService::DEFAULT_TIMEZONE));

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('officeStatus.is_working_day', false)
                ->where('officeStatus.is_weekend', true)
                ->where('officeStatus.is_open', false)
                ->where('dutyScheduleSummary.holidays_in_month', 1)
                ->where('dutyScheduleSummary.scheduled_workdays', 1)
                ->where('dutyScheduleSummary.workdays_in_month', 22)
                ->where('dutyScheduleSummary.upcoming_holidays.0.name', 'Hari Raya Natal')
                ->where('dutyScheduleSummary.next_working_day_roster.date', '2026-12-14')
                ->where('dutyScheduleSummary.next_working_day_roster.receptionist.full_name', 'Ayu Resepsionis'),
            );

        // On Monday 2026-12-14 09:00, office is open and next_working_day_roster is null
        $this->travelTo(Carbon::parse('2026-12-14 09:00:00', DutyScheduleService::DEFAULT_TIMEZONE));

        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('officeStatus.is_working_day', true)
                ->where('officeStatus.is_open', true)
                ->where('dutyScheduleSummary.next_working_day_roster', null),
            );
    }
}
