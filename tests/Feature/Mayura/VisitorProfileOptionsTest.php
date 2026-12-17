<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Visitor;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class VisitorProfileOptionsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_admin_can_customize_and_reset_occupation_and_education_options_and_defaults_include_peneliti_and_bumn(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        // RBAC: Operator & Viewer are forbidden
        $this->actingAs($operator)->get(route('profile-options.index'))->assertForbidden();
        $this->actingAs($viewer)->get(route('profile-options.index'))->assertForbidden();

        // Default list already includes Peneliti/Dosen and Pegawai BUMN/D
        $this->actingAs($admin)
            ->get(route('profile-options.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('profile-options/index')
                ->where('occupations', fn ($items): bool => in_array('Peneliti/Dosen', $items->all(), true)
                    && in_array('Pegawai BUMN/D', $items->all(), true))
                ->where('isCustomOccupations', false)
                ->where('isCustomEducations', false),
            );

        // Admin saves custom occupations & educations
        $this->actingAs($admin)
            ->put(route('profile-options.update'), [
                'occupations' => ['Peneliti/Dosen', 'Pegawai BUMN/D', 'Jurnalis', 'ASN'],
                'educations' => ['SMA/Sederajat', 'D4 / Sarjana Terapan', 'Sarjana', 'Magister'],
            ])
            ->assertRedirect(route('profile-options.index'));

        $satker->refresh();
        $this->assertSame(['Peneliti/Dosen', 'Pegawai BUMN/D', 'Jurnalis', 'ASN'], $satker->occupation_options);
        $this->assertSame(['SMA/Sederajat', 'D4 / Sarjana Terapan', 'Sarjana', 'Magister'], $satker->education_options);

        // Public guestbook & public request expose the custom lists
        $this->get(route('public.guestbook.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('occupations', 4)
                ->where('occupations.2.value', 'Jurnalis')
                ->has('educations', 4)
                ->where('educations.1.value', 'D4 / Sarjana Terapan'),
            );

        $this->get(route('public.requests.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('occupations', 4)
                ->where('occupations.2.value', 'Jurnalis')
                ->has('educations', 4)
                ->where('educations.1.value', 'D4 / Sarjana Terapan'),
            );

        // Visitor can submit guestbook with custom occupation & education
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234567777',
            'full_name' => 'Raka Jurnalis',
            'gender' => 'L',
            'occupation' => 'Jurnalis',
            'education' => 'D4 / Sarjana Terapan',
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Wawancara rilis inflasi.',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $visitor = Visitor::withoutGlobalScopes()->where('phone_wa', '081234567777')->firstOrFail();
        $this->assertSame('Jurnalis', $visitor->occupation);
        $this->assertSame('D4 / Sarjana Terapan', $visitor->education);

        // Internal visitors.show and visitors.index expose the updated custom lists
        $this->actingAs($admin)
            ->get(route('visitors.show', $visitor))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visitors/show')
                ->has('occupations', 4)
                ->where('occupations.2.value', 'Jurnalis')
                ->has('educations', 4)
                ->where('educations.1.value', 'D4 / Sarjana Terapan'),
            );

        $this->actingAs($admin)
            ->get(route('visitors.index', [
                'occupation' => 'Jurnalis',
                'education' => 'D4 / Sarjana Terapan',
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visitors/index')
                ->has('visitors.data', 1)
                ->where('visitors.data.0.id', $visitor->id)
                ->has('occupations', 4)
                ->where('occupations.2.value', 'Jurnalis')
                ->has('educations', 4)
                ->where('educations.1.value', 'D4 / Sarjana Terapan')
                ->has("satkerProfileOptions.{$satker->id}.occupations", 4)
                ->where("satkerProfileOptions.{$satker->id}.occupations.2.value", 'Jurnalis')
                ->has("satkerProfileOptions.{$satker->id}.educations", 4)
                ->where("satkerProfileOptions.{$satker->id}.educations.1.value", 'D4 / Sarjana Terapan'),
            );

        // Unlisted occupation is rejected
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234568888',
            'full_name' => 'Tamu Invalid',
            'gender' => 'L',
            'occupation' => 'Opsi Tidak Terdaftar',
            'education' => 'Sarjana',
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Tes validasi.',
        ])->assertSessionHasErrors('occupation');

        // Reset occupations back to default; historical visitor can still be edited cleanly
        $this->actingAs($admin)
            ->delete(route('profile-options.reset', 'occupations'))
            ->assertRedirect(route('profile-options.index'));

        $satker->refresh();
        $this->assertNull($satker->occupation_options);
        $this->assertNotNull($satker->education_options);

        $this->actingAs($admin)
            ->put(route('visitors.update', $visitor), [
                'full_name' => 'Raka Jurnalis Senior',
                'phone_wa' => $visitor->phone_wa,
                'occupation' => 'Jurnalis',
                'education' => 'D4 / Sarjana Terapan',
            ])
            ->assertRedirect();

        $this->assertSame('Raka Jurnalis Senior', $visitor->refresh()->full_name);
    }
}
