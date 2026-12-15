<?php

namespace Tests\Feature\Mayura;

use App\Enums\EducationEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class VisitorManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_public_whatsapp_lookup_normalizes_phone_and_isolates_satker(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        Visitor::factory()->create([
            'satker_id' => $satkerA->id,
            'full_name' => 'Budi Santoso',
            'phone_wa' => '081234567890',
            'email' => 'budi@example.com',
            'gender' => 'L',
            'birth_year' => 1990,
            'institution_type' => InstitutionTypeEnum::OPD_PEMERINTAH,
            'institution_name' => 'Diskominfo Mataram',
            'occupation' => OccupationEnum::ASN,
            'education' => EducationEnum::SARJANA,
            'address' => 'Jl. Pejanggik No. 10, Mataram',
        ]);

        // Lookup with +62 format on Satker A succeeds
        $this->getJson(route('public.visitors.lookup', [
            'satker' => $satkerA->slug,
            'phone_wa' => '+62812-3456-7890',
        ]))
            ->assertOk()
            ->assertJson([
                'found' => true,
                'visitor' => [
                    'full_name' => 'Budi Santoso',
                    'phone_wa' => '081234567890',
                    'email' => 'budi@example.com',
                    'gender' => 'L',
                    'birth_year' => 1990,
                    'institution_type' => 'OPD/Pemerintah',
                    'institution_name' => 'Diskominfo Mataram',
                    'occupation' => OccupationEnum::ASN->value,
                    'education' => EducationEnum::SARJANA->value,
                    'address' => 'Jl. Pejanggik No. 10, Mataram',
                ],
            ]);

        // Lookup same phone on Satker B returns not found (isolated per satker)
        $this->getJson(route('public.visitors.lookup', [
            'satker' => $satkerB->slug,
            'phone_wa' => '081234567890',
        ]))
            ->assertOk()
            ->assertJson([
                'found' => false,
                'visitor' => null,
            ]);
    }

    public function test_repeated_guestbook_submissions_upsert_visitor_without_duplication(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081987654321',
            'full_name' => 'Siti Aminah',
            'gender' => 'P',
            'occupation' => OccupationEnum::PELAJAR_MAHASISWA->value,
            'education' => EducationEnum::SARJANA->value,
            'institution_name' => 'Universitas Mataram',
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Konsultasi data kemiskinan',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        // Second submission using +628... updates existing visitor profile
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '+6281987654321',
            'full_name' => 'Siti Aminah, S.Stat.',
            'email' => 'siti@unram.ac.id',
            'gender' => 'P',
            'birth_year' => 1998,
            'institution_name' => 'FEB Universitas Mataram',
            'occupation' => OccupationEnum::PELAJAR_MAHASISWA->value,
            'education' => EducationEnum::MAGISTER->value,
            'address' => 'Jl. Majapahit No. 62, Mataram',
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Konsultasi lanjutan data IPM',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $this->assertSame(1, Visitor::withoutGlobalScopes()->where('satker_id', $satker->id)->count());

        $visitor = Visitor::withoutGlobalScopes()->where('satker_id', $satker->id)->firstOrFail();
        $this->assertSame('081987654321', $visitor->phone_wa);
        $this->assertSame('Siti Aminah, S.Stat.', $visitor->full_name);
        $this->assertSame('FEB Universitas Mataram', $visitor->institution_name);
        $this->assertSame(1998, $visitor->birth_year);
        $this->assertSame(OccupationEnum::PELAJAR_MAHASISWA->value, $visitor->occupation);
        $this->assertSame(EducationEnum::MAGISTER->value, $visitor->education);
        $this->assertSame('Jl. Majapahit No. 62, Mataram', $visitor->address);
        $this->assertSame(2, $visitor->visits()->withoutGlobalScopes()->count());
    }

    public function test_internal_visitors_index_and_history_respect_roles_and_satker_isolation(): void
    {
        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $visitorA = Visitor::factory()->create(['satker_id' => $satkerA->id, 'full_name' => 'Tamu Mataram']);
        $visitorB = Visitor::factory()->create(['satker_id' => $satkerB->id, 'full_name' => 'Tamu Lobar']);

        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);
        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id]);

        // Viewer can view Satker A visitors and detail history, but cannot update
        $this->actingAs($viewerA)
            ->get(route('visitors.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visitors/index')
                ->has('visitors.data', 1)
                ->where('visitors.data.0.full_name', 'Tamu Mataram'),
            );

        $this->actingAs($viewerA)
            ->get(route('visitors.show', $visitorA))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visitors/show')
                ->where('visitor.id', $visitorA->id),
            );

        $this->actingAs($viewerA)
            ->put(route('visitors.update', $visitorA), [
                'full_name' => 'Ubah Nama',
                'phone_wa' => $visitorA->phone_wa,
                'institution_type' => $visitorA->institution_type->value,
            ])
            ->assertForbidden();

        // Operator A can update Satker A visitor without sending institution_type, cannot access Satker B visitor
        $this->actingAs($operatorA)
            ->put(route('visitors.update', $visitorA), [
                'full_name' => 'Tamu Mataram Updated',
                'phone_wa' => $visitorA->phone_wa,
                'institution_name' => 'Dinas Kominfo Mataram',
            ])
            ->assertRedirect();

        $visitorA->refresh();
        $this->assertSame('Tamu Mataram Updated', $visitorA->full_name);
        $this->assertSame('Dinas Kominfo Mataram', $visitorA->institution_name);

        $this->actingAs($operatorA)
            ->get(route('visitors.show', $visitorB))
            ->assertNotFound();
    }

    public function test_admin_can_delete_visitor_and_visits_while_protecting_service_requests_and_roles(): void
    {
        Storage::fake('public');

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $adminA = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id]);
        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id]);
        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);

        $visitorWithVisit = Visitor::factory()->create([
            'satker_id' => $satkerA->id,
            'full_name' => 'Tamu Hapus',
        ]);

        Storage::disk('public')->put('visits/photos/tamu-hapus.jpg', 'fake-jpg');
        $visit = Visit::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorWithVisit->id,
            'photo_url' => '/storage/visits/photos/tamu-hapus.jpg',
        ]);

        $event = Event::factory()->create([
            'satker_id' => $satkerA->id,
            'created_by' => $adminA->id,
        ]);
        $invitation = Invitation::factory()->create([
            'satker_id' => $satkerA->id,
            'event_id' => $event->id,
            'visitor_id' => $visitorWithVisit->id,
        ]);

        $visitorB = Visitor::factory()->create([
            'satker_id' => $satkerB->id,
            'full_name' => 'Tamu Satker Lain',
        ]);

        // Viewer and Operator cannot delete visitors
        $this->actingAs($viewerA)
            ->delete(route('visitors.destroy', $visitorWithVisit))
            ->assertForbidden();

        $this->actingAs($operatorA)
            ->delete(route('visitors.destroy', $visitorWithVisit))
            ->assertForbidden();

        // Admin cannot delete visitor from another satker
        $this->actingAs($adminA)
            ->delete(route('visitors.destroy', $visitorB))
            ->assertNotFound();

        // Admin can delete visitor with visits, cleaning up visits & photos and nullifying invitation.visitor_id
        $this->actingAs($adminA)
            ->delete(route('visitors.destroy', $visitorWithVisit))
            ->assertRedirect(route('visitors.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('visitors', ['id' => $visitorWithVisit->id]);
        $this->assertDatabaseMissing('visits', ['id' => $visit->id]);
        $this->assertNull($invitation->fresh()->visitor_id);
        Storage::disk('public')->assertMissing('visits/photos/tamu-hapus.jpg');
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'DELETE',
            'entity_name' => 'visitors',
            'entity_id' => $visitorWithVisit->id,
        ]);

        // Visitor with linked service request cannot be deleted
        $visitorWithRequest = Visitor::factory()->create([
            'satker_id' => $satkerA->id,
            'full_name' => 'Pemohon Tiket',
        ]);
        $serviceType = ServiceType::factory()->create(['satker_id' => $satkerA->id]);
        ServiceRequest::factory()->create([
            'satker_id' => $satkerA->id,
            'visitor_id' => $visitorWithRequest->id,
            'service_type_id' => $serviceType->id,
        ]);

        $this->actingAs($adminA)
            ->delete(route('visitors.destroy', $visitorWithRequest))
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertDatabaseHas('visitors', ['id' => $visitorWithRequest->id]);
    }
}
