<?php

namespace Tests\Feature\Mayura;

use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\SkdSurveyMail;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SkdSurveyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_admin_can_configure_skd_survey_url_and_bps_website_url_in_settings(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        $this->actingAs($admin)
            ->patch(route('master-settings.update'), [
                'app_name' => 'MAYURA',
                'name' => 'BPS Kota Mataram',
                'address' => 'Jl. Majapahit No. 1, Mataram',
                'email' => 'bps5271@bps.go.id',
                'phone' => '0370-621234',
                'skd_survey_url' => 'https://skd.bps.go.id/SKD2026/web/5271',
                'bps_website_url' => 'https://mataramkota.bps.go.id',
            ])
            ->assertRedirect(route('master-settings.edit'));

        $satker->refresh();
        $this->assertSame('https://skd.bps.go.id/SKD2026/web/5271', $satker->skd_survey_url);
        $this->assertSame('https://mataramkota.bps.go.id', $satker->bps_website_url);

        $this->actingAs($admin)
            ->get(route('master-settings.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('master-settings/index')
                ->where('settings.skd_survey_url', 'https://skd.bps.go.id/SKD2026/web/5271')
                ->where('settings.bps_website_url', 'https://mataramkota.bps.go.id'),
            );
    }

    public function test_operator_can_send_skd_link_via_wa_and_email_for_completed_visit_and_request(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'skd_survey_url' => 'https://skd.bps.go.id/SKD2026/web/5271',
            'bps_website_url' => 'https://mataramkota.bps.go.id',
        ]);

        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $serviceType = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Siti Rahmawati',
            'phone_wa' => '081234560001',
            'email' => 'siti@example.id',
        ]);

        $completedVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::SELESAI,
            'checkout_at' => now(),
        ]);

        $ongoingVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::DILAYANI,
        ]);

        $completedRequest = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'completed_at' => now(),
        ]);

        $openRequest = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::DIPROSES,
        ]);

        // Ongoing visit & open request cannot receive SKD link
        $this->actingAs($operator)
            ->post(route('visits.send-skd', $ongoingVisit))
            ->assertSessionHasErrors('visit');

        $this->actingAs($operator)
            ->post(route('requests.send-skd', $openRequest))
            ->assertSessionHasErrors('service_request');

        // Viewer is forbidden from sending SKD
        $this->actingAs($viewer)
            ->post(route('visits.send-skd', $completedVisit))
            ->assertForbidden();
        $this->actingAs($viewer)
            ->post(route('requests.send-skd', $completedRequest))
            ->assertForbidden();

        // Operator sends SKD for completed visit
        $this->actingAs($operator)
            ->post(route('visits.send-skd', $completedVisit))
            ->assertRedirect()
            ->assertSessionHas('success');

        $completedVisit->refresh();
        $this->assertTrue($completedVisit->is_skd_respondent);
        $this->assertNotNull($completedVisit->skd_sent_at);
        $this->assertSame(1, $completedVisit->skd_sent_count);
        $this->assertSame($operator->id, $completedVisit->skd_flagged_by);

        $visitWaLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::SURVEI_SKD)
            ->latest('id')
            ->first();
        $this->assertNotNull($visitWaLog);
        $this->assertStringContainsString('https://skd.bps.go.id/SKD2026/web/5271', $visitWaLog->message_body);
        $this->assertStringContainsString('https://mataramkota.bps.go.id', $visitWaLog->message_body);

        // Operator sends SKD for completed service request
        $this->actingAs($operator)
            ->post(route('requests.send-skd', $completedRequest))
            ->assertRedirect()
            ->assertSessionHas('success');

        $completedRequest->refresh();
        $this->assertTrue($completedRequest->is_skd_respondent);
        $this->assertNotNull($completedRequest->skd_sent_at);
        $this->assertSame(1, $completedRequest->skd_sent_count);
        $this->assertSame($operator->id, $completedRequest->skd_flagged_by);

        Mail::assertSent(SkdSurveyMail::class, 2);
        Mail::assertSent(SkdSurveyMail::class, function (SkdSurveyMail $mail) use ($completedRequest): bool {
            $html = $mail->render();

            return $mail->hasTo('siti@example.id')
                && $mail->referenceCode === $completedRequest->ticket_number
                && str_contains($html, 'https://skd.bps.go.id/SKD2026/web/5271')
                && str_contains($html, 'https://mataramkota.bps.go.id');
        });

        // Responden SKD menu lists both flagged visit and flagged service request
        $this->actingAs($viewer)
            ->get(route('skd-respondents.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('skd-respondents/index')
                ->where('stats.totalRespondents', 2)
                ->where('stats.fromVisits', 1)
                ->where('stats.fromRequests', 1)
                ->has('respondents.data', 2),
            );

        // Filter by source VISIT
        $this->actingAs($operator)
            ->get(route('skd-respondents.index', ['source' => 'VISIT']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('respondents.data', 1)
                ->where('respondents.data.0.source', 'VISIT')
                ->where('respondents.data.0.reference_code', $completedVisit->visit_code),
            );

        // Export Excel works
        $this->actingAs($operator)
            ->get(route('skd-respondents.export'))
            ->assertOk();

        // Unflagging removes the visit from SKD list without deleting the visit
        $this->actingAs($operator)
            ->delete(route('skd-respondents.unflag', ['source' => 'VISIT', 'id' => $completedVisit->id]))
            ->assertRedirect()
            ->assertSessionHas('success');

        $completedVisit->refresh();
        $this->assertFalse($completedVisit->is_skd_respondent);
        $this->assertNull($completedVisit->skd_sent_at);
        $this->assertSame(0, $completedVisit->skd_sent_count);
    }

    public function test_operator_can_pick_random_candidates_and_send_batch_skd_links(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'skd_survey_url' => 'https://skd.bps.go.id/SKD2026/web/5271',
            'bps_website_url' => 'https://mataramkota.bps.go.id',
        ]);

        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $serviceType = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Permintaan Data',
        ]);

        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Lalu Pratama',
            'phone_wa' => '081234560099',
            'email' => 'lalu@example.id',
        ]);

        $visit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::SELESAI,
            'checkout_at' => now(),
        ]);

        $request = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'current_status' => RequestStatusEnum::SELESAI,
            'completed_at' => now(),
        ]);

        // Fetch random candidates
        $response = $this->actingAs($operator)
            ->getJson(route('skd-respondents.random-candidates', ['count' => 5]))
            ->assertOk();

        $candidates = $response->json('candidates');
        $this->assertCount(2, $candidates);

        // Send batch SKD to selected candidates
        $this->actingAs($operator)
            ->post(route('skd-respondents.send-batch'), [
                'items' => [
                    ['source' => 'VISIT', 'id' => $visit->id],
                    ['source' => 'SERVICE_REQUEST', 'id' => $request->id],
                ],
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $visit->refresh();
        $request->refresh();
        $this->assertTrue($visit->is_skd_respondent);
        $this->assertTrue($request->is_skd_respondent);

        // Random candidates should now be empty since both are flagged
        $this->actingAs($operator)
            ->getJson(route('skd-respondents.random-candidates', ['count' => 5]))
            ->assertOk()
            ->assertExactJson(['candidates' => []]);
    }

    public function test_sending_skd_fails_with_clear_error_when_skd_url_is_not_configured(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'skd_survey_url' => null,
        ]);

        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create(['satker_id' => $satker->id]);
        $visit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'status' => VisitStatusEnum::SELESAI,
            'checkout_at' => now(),
        ]);

        $this->actingAs($operator)
            ->post(route('visits.send-skd', $visit))
            ->assertSessionHasErrors('skd_survey_url');

        $this->assertFalse($visit->fresh()->is_skd_respondent);
    }
}
