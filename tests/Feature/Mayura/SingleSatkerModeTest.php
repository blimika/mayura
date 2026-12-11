<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Support\SatkerContext;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Gate;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SingleSatkerModeTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_multi_satker_is_disabled_by_default_and_resolves_configured_primary_satker(): void
    {
        $this->assertFalse(SatkerContext::isMultiSatkerEnabled());

        $lobar = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar', 'name' => 'BPS Lombok Barat']);
        $mataram = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);

        $resolved = SatkerContext::primarySatker();

        $this->assertNotNull($resolved);
        $this->assertSame($mataram->id, $resolved->id);
        $this->assertNotSame($lobar->id, $resolved->id);
    }

    public function test_satker_crud_and_context_switching_endpoints_are_disabled(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $superAdmin = User::factory()->superAdmin()->create();
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        $this->assertFalse(Gate::forUser($superAdmin)->allows('viewAny', Satker::class));
        $this->assertFalse(Gate::forUser($superAdmin)->allows('create', Satker::class));

        $this->actingAs($superAdmin)->get(route('satkers.index'))->assertNotFound();
        $this->actingAs($superAdmin)->post(route('satkers.store'), [
            'code' => '5201',
            'slug' => 'lobar',
            'name' => 'BPS Lobar',
            'address' => 'Jl. Raya',
            'phone' => '03701234',
            'is_active' => true,
        ])->assertNotFound();
        $this->actingAs($superAdmin)->put(route('satkers.update', $satker), [])->assertNotFound();
        $this->actingAs($superAdmin)->delete(route('satkers.destroy', $satker))->assertNotFound();
        $this->actingAs($superAdmin)->post(route('satker-context.update'), ['satker_id' => $satker->id])->assertNotFound();

        $this->actingAs($admin)->get(route('satkers.index'))->assertNotFound();
        $this->actingAs($admin)->post(route('satker-context.update'), ['satker_id' => $satker->id])->assertNotFound();
    }

    public function test_super_admin_operates_strictly_within_single_primary_satker(): void
    {
        $mataram = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $lobar = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar', 'name' => 'BPS Kabupaten Lombok Barat']);

        $unitMataram = Unit::factory()->create(['satker_id' => $mataram->id, 'code' => 'PST', 'is_pst' => true]);
        Unit::factory()->create(['satker_id' => $lobar->id, 'code' => 'PST', 'is_pst' => true]);

        $serviceMataram = ServiceType::factory()->create([
            'satker_id' => $mataram->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Mataram',
        ]);
        $serviceLobar = ServiceType::factory()->create([
            'satker_id' => $lobar->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Lobar',
        ]);

        $superAdmin = User::factory()->superAdmin()->create();
        $adminMataram = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $mataram->id, 'unit_id' => $unitMataram->id]);
        $adminLobar = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $lobar->id]);

        $visitorMataram = Visitor::factory()->create(['satker_id' => $mataram->id, 'full_name' => 'Tamu Mataram']);
        $visitorLobar = Visitor::factory()->create(['satker_id' => $lobar->id, 'full_name' => 'Tamu Lobar']);

        Visit::factory()->create([
            'satker_id' => $mataram->id,
            'visitor_id' => $visitorMataram->id,
            'service_type_id' => $serviceMataram->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::MENUNGGU,
            'checkin_at' => now(),
        ]);
        Visit::factory()->create([
            'satker_id' => $lobar->id,
            'visitor_id' => $visitorLobar->id,
            'service_type_id' => $serviceLobar->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::MENUNGGU,
            'checkin_at' => now(),
        ]);

        Event::factory()->create(['satker_id' => $mataram->id, 'created_by' => $adminMataram->id, 'title' => 'Event Mataram']);
        Event::factory()->create(['satker_id' => $lobar->id, 'created_by' => $adminLobar->id, 'title' => 'Event Lobar']);

        ServiceRequest::factory()->create([
            'satker_id' => $mataram->id,
            'visitor_id' => $visitorMataram->id,
            'service_type_id' => $serviceMataram->id,
            'subject' => 'Tiket Mataram',
        ]);
        ServiceRequest::factory()->create([
            'satker_id' => $lobar->id,
            'visitor_id' => $visitorLobar->id,
            'service_type_id' => $serviceLobar->id,
            'subject' => 'Tiket Lobar',
        ]);

        AuditLog::factory()->create(['satker_id' => $mataram->id, 'user_id' => $adminMataram->id]);
        AuditLog::factory()->create(['satker_id' => $lobar->id, 'user_id' => $adminLobar->id]);

        // Dashboard reflects strictly 1 satker and hides multi-satker counters/switcher data
        $this->actingAs($superAdmin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('satkerContext.multiSatker', false)
                ->where('satkerContext.activeSatker.id', $mataram->id)
                ->where('satkerContext.activeSatker.code', '5271')
                ->where('satkerContext.availableSatkers', [])
                ->where('stats.satkersCount', null)
                ->where('stats.activeSatkersCount', null)
                ->where('stats.unitsCount', 1)
                ->where('stats.serviceTypesCount', 1)
                ->where('stats.usersCount', 2)
                ->where('stats.visitorsCount', 1)
                ->where('stats.todayVisitsCount', 1)
                ->where('stats.openRequestsCount', 1)
                ->where('slaPerformance.0.satker_code', null),
            );

        // Index pages exclude secondary satker data and do not send satkers dropdown options
        $this->actingAs($superAdmin)
            ->get(route('units.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('units.data', 1)
                ->where('satkers', [])
                ->where('defaultSatkerId', $mataram->id),
            );

        $this->actingAs($superAdmin)
            ->get(route('service-types.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('serviceTypes.data', 1)
                ->where('serviceTypes.data.0.name', 'Konsultasi Mataram')
                ->where('satkers', [])
                ->where('defaultSatkerId', $mataram->id),
            );

        $this->actingAs($superAdmin)
            ->get(route('users.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('users.data', 2)
                ->where('satkers', [])
                ->where('defaultSatkerId', $mataram->id),
            );

        $this->actingAs($superAdmin)
            ->get(route('visits.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('visits.data', 1)
                ->where('satkers', []),
            );

        $this->actingAs($superAdmin)
            ->get(route('visitors.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('visitors.data', 1)
                ->where('visitors.data.0.full_name', 'Tamu Mataram'),
            );

        $this->actingAs($superAdmin)
            ->get(route('events.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('events.data', 1)
                ->where('events.data.0.title', 'Event Mataram')
                ->where('satkers', []),
            );

        $this->actingAs($superAdmin)
            ->get(route('requests.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('requests.data', 1)
                ->where('requests.data.0.subject', 'Tiket Mataram'),
            );

        $this->actingAs($superAdmin)
            ->get(route('audit-logs.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('logs.total', 1),
            );

        // Super admin mutations force primary satker even without satker_id or with tampered satker_id
        $this->actingAs($superAdmin)
            ->post(route('units.store'), [
                'satker_id' => $lobar->id,
                'code' => 'IPDS',
                'name' => 'Fungsi IPDS',
                'is_pst' => false,
                'is_active' => true,
            ])
            ->assertRedirect(route('units.index'));

        $createdUnit = Unit::withoutGlobalScopes()->where('code', 'IPDS')->firstOrFail();
        $this->assertSame($mataram->id, $createdUnit->satker_id);

        $this->actingAs($superAdmin)
            ->post(route('users.store'), [
                'role' => RoleEnum::OPERATOR->value,
                'unit_id' => $unitMataram->id,
                'username' => 'operator.baru',
                'full_name' => 'Operator Baru',
                'email' => 'operator.baru@bps.go.id',
                'phone_wa' => '081234560000',
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
                'is_active' => true,
            ])
            ->assertRedirect(route('users.index'));

        $createdUser = User::query()->where('username', 'operator.baru')->firstOrFail();
        $this->assertSame($mataram->id, $createdUser->satker_id);

        // Super admin cannot mutate secondary satker user in single-satker mode
        $this->actingAs($superAdmin)
            ->put(route('users.update', $adminLobar), [
                'role' => RoleEnum::OPERATOR->value,
                'username' => $adminLobar->username,
                'full_name' => 'Tampered',
                'email' => $adminLobar->email,
                'phone_wa' => $adminLobar->phone_wa,
                'is_active' => true,
            ])
            ->assertForbidden();

        // Super admin PDF export uses primary satker header (5271, not GLOBAL)
        $pdfResponse = $this->actingAs($superAdmin)->get(route('reports.export', [
            'type' => 'visits',
            'format' => 'pdf',
        ]));
        $pdfResponse->assertOk();
        $this->assertStringContainsString('5271', (string) $pdfResponse->headers->get('content-disposition'));
        $this->assertStringStartsWith('%PDF-', (string) $pdfResponse->getContent());
    }

    public function test_non_primary_satker_user_is_blocked_from_internal_portal(): void
    {
        $mataram = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $lobar = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $adminMataram = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $mataram->id]);
        $adminLobar = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $lobar->id]);

        $this->actingAs($adminMataram)->get(route('dashboard'))->assertOk();
        $this->actingAs($adminLobar)->get(route('dashboard'))->assertForbidden();
    }

    public function test_public_routes_allow_only_primary_satker_and_root_shortcuts_redirect(): void
    {
        $mataram = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $lobar = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar', 'name' => 'BPS Kabupaten Lombok Barat']);

        // Welcome page renders single-satker metadata
        $this->get(route('home'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('welcome')
                ->where('defaultSatkerSlug', 'mataram')
                ->where('defaultSatkerCode', '5271')
                ->where('defaultSatkerName', 'BPS Kota Mataram')
                ->where('satkerContext.multiSatker', false),
            );

        // Primary satker public routes work
        $this->get(route('public.guestbook.create', $mataram))->assertOk();
        $this->get(route('public.requests.create', $mataram))->assertOk();
        $this->get(route('public.tracking.index', $mataram))->assertOk();
        $this->get(route('public.feedback.create', $mataram))->assertOk();
        $this->get(route('public.queue-display.show', $mataram))->assertOk();
        $this->getJson(route('public.queue-display.status', $mataram))->assertOk();
        $this->getJson(route('public.visitors.lookup', ['satker' => $mataram->slug, 'phone_wa' => '081234567890']))->assertOk();

        // Secondary satker public routes return 404
        $this->get(route('public.guestbook.create', $lobar))->assertNotFound();
        $this->post(route('public.guestbook.store', $lobar), [])->assertNotFound();
        $this->get(route('public.requests.create', $lobar))->assertNotFound();
        $this->post(route('public.requests.store', $lobar), [])->assertNotFound();
        $this->get(route('public.tracking.index', $lobar))->assertNotFound();
        $this->post(route('public.tracking.lookup', $lobar), [])->assertNotFound();
        $this->get(route('public.feedback.create', $lobar))->assertNotFound();
        $this->post(route('public.feedback.store', $lobar), [])->assertNotFound();
        $this->get(route('public.queue-display.show', $lobar))->assertNotFound();
        $this->getJson(route('public.queue-display.status', $lobar))->assertNotFound();
        $this->getJson(route('public.visitors.lookup', ['satker' => $lobar->slug, 'phone_wa' => '081234567890']))->assertNotFound();

        // Root direct public shortcuts redirect cleanly to primary satker slug routes
        $this->get(route('public.shortcut.guestbook'))
            ->assertRedirect(route('public.guestbook.create', $mataram));
        $this->get(route('public.shortcut.requests'))
            ->assertRedirect(route('public.requests.create', $mataram));
        $this->get(route('public.shortcut.tracking', ['ticket_number' => 'PST-2026-0001']))
            ->assertRedirect(route('public.tracking.index', ['satker' => $mataram->slug, 'ticket_number' => 'PST-2026-0001']));
        $this->get(route('public.shortcut.feedback', ['visit' => 'VIS-20261209-001']))
            ->assertRedirect(route('public.feedback.create', ['satker' => $mataram->slug, 'visit' => 'VIS-20261209-001']));
        $this->get(route('public.shortcut.queue-display'))
            ->assertRedirect(route('public.queue-display.show', $mataram));
    }
}
