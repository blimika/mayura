<?php

namespace Tests\Feature\Mayura;

use App\Enums\RequestStatusEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\Feedback;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Visit;
use App\Models\Visitor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class HomePublicInfoTest extends TestCase
{
    use RefreshDatabase;

    public function test_home_page_displays_informative_non_pii_satker_summary_services_and_skm(): void
    {
        $mataram = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'address' => 'Jl. Jend. Sudirman No. 1, Mataram',
            'phone' => '0370-621234',
        ]);
        $lobar = Satker::factory()->create([
            'code' => '5201',
            'slug' => 'lobar',
            'name' => 'BPS Lombok Barat',
        ]);

        $pstActive = ServiceType::factory()->create([
            'satker_id' => $mataram->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Permintaan Data Mikro',
            'sla_days' => 5,
            'requires_document' => true,
            'is_active' => true,
            'sort_order' => 1,
        ]);
        ServiceType::factory()->create([
            'satker_id' => $mataram->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Layanan Nonaktif',
            'is_active' => false,
        ]);
        ServiceType::factory()->create([
            'satker_id' => $mataram->id,
            'category' => ServiceCategoryEnum::URUSAN_KANTOR,
            'name' => 'Koordinasi Dinas',
            'is_active' => true,
        ]);
        ServiceType::factory()->create([
            'satker_id' => $lobar->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Layanan Lobar',
            'is_active' => true,
        ]);

        $visitorMataram = Visitor::factory()->create([
            'satker_id' => $mataram->id,
            'full_name' => 'Rahasia Pengunjung Pribadi',
        ]);
        $visitorLobar = Visitor::factory()->create(['satker_id' => $lobar->id]);

        Visit::factory()->create([
            'satker_id' => $mataram->id,
            'visitor_id' => $visitorMataram->id,
            'service_type_id' => $pstActive->id,
            'visit_category' => VisitCategoryEnum::PST,
            'queue_number' => 'PST-001',
            'status' => VisitStatusEnum::DILAYANI,
            'checkin_at' => now(),
            'called_at' => now(),
        ]);
        Visit::factory()->create([
            'satker_id' => $mataram->id,
            'visitor_id' => $visitorMataram->id,
            'service_type_id' => $pstActive->id,
            'visit_category' => VisitCategoryEnum::PST,
            'queue_number' => 'PST-002',
            'status' => VisitStatusEnum::MENUNGGU,
            'checkin_at' => now(),
        ]);
        Visit::factory()->create([
            'satker_id' => $mataram->id,
            'visitor_id' => $visitorMataram->id,
            'visit_category' => VisitCategoryEnum::URUSAN_KANTOR,
            'queue_number' => 'KTR-001',
            'status' => VisitStatusEnum::MENUNGGU,
            'checkin_at' => now(),
        ]);

        // Isolated visit in secondary satker must not leak into summary
        Visit::factory()->create([
            'satker_id' => $lobar->id,
            'visitor_id' => $visitorLobar->id,
            'visit_category' => VisitCategoryEnum::PST,
            'queue_number' => 'PST-099',
            'status' => VisitStatusEnum::DILAYANI,
            'checkin_at' => now(),
        ]);

        ServiceRequest::factory()->create([
            'satker_id' => $mataram->id,
            'visitor_id' => $visitorMataram->id,
            'service_type_id' => $pstActive->id,
            'current_status' => RequestStatusEnum::SELESAI,
        ]);
        ServiceRequest::factory()->create([
            'satker_id' => $lobar->id,
            'visitor_id' => $visitorLobar->id,
            'current_status' => RequestStatusEnum::SELESAI,
        ]);

        Feedback::factory()->create([
            'satker_id' => $mataram->id,
            'staff_rating' => 5,
            'facility_rating' => 4,
            'rating' => 4.5,
        ]);
        Feedback::factory()->create([
            'satker_id' => $lobar->id,
            'staff_rating' => 1,
            'facility_rating' => 1,
            'rating' => 1.0,
        ]);

        $response = $this->get(route('home'));

        $response->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('welcome')
                ->where('satker.address', 'Jl. Jend. Sudirman No. 1, Mataram')
                ->where('satker.phone', '0370-621234')
                ->has('pstServices', 1)
                ->where('pstServices.0.name', 'Permintaan Data Mikro')
                ->where('pstServices.0.sla_days', 5)
                ->where('pstServices.0.requires_document', true)
                ->has('officeServices', 1)
                ->where('officeServices.0.name', 'Koordinasi Dinas')
                ->where('publicSummary.waitingPstCount', 1)
                ->where('publicSummary.waitingKantorCount', 1)
                ->has('publicSummary.servingPstNumbers', 1)
                ->where('publicSummary.servingPstNumbers.0.queue_number', 'PST-001')
                ->where('publicSummary.servingPstNumbers.0.service_name', 'Permintaan Data Mikro')
                ->where('publicSummary.todayVisitsCount', 3)
                ->where('publicSummary.monthVisitsCount', 3)
                ->where('publicSummary.completedRequestsCount', 1)
                ->where('publicSummary.feedbackCount', 1)
                ->where('publicSummary.avgFeedbackRating', 4.5)
                ->where('publicSummary.avgStaffRating', 5)
                ->where('publicSummary.avgFacilityRating', 4),
            );

        // Verify visitor PII is not exposed on public home page
        $this->assertStringNotContainsString('Rahasia Pengunjung Pribadi', $response->getContent());
    }
}
