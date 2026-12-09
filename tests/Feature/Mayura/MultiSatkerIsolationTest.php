<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MultiSatkerIsolationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_belongs_to_satker_isolates_queries_and_auto_fills_satker_id(): void
    {
        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $unitA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'PST']);
        $unitB = Unit::factory()->create(['satker_id' => $satkerB->id, 'code' => 'PST']);

        $adminA = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id]);

        $this->actingAs($adminA);

        $visibleUnitIds = Unit::query()->pluck('id')->all();
        $this->assertSame([$unitA->id], $visibleUnitIds);
        $this->assertNotContains($unitB->id, $visibleUnitIds);

        // Even if satker_id of another satker is passed, BelongsToSatker enforces the actor's satker_id
        $created = ServiceType::query()->create([
            'satker_id' => $satkerB->id,
            'category' => 'PST',
            'name' => 'Konsultasi Data',
            'sla_days' => 2,
            'requires_document' => false,
            'is_active' => true,
        ]);

        $this->assertSame($satkerA->id, $created->satker_id);
    }

    public function test_super_admin_can_switch_satker_context_via_session(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $unitA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'PST']);
        $unitB = Unit::factory()->create(['satker_id' => $satkerB->id, 'code' => 'IPDS']);

        $superAdmin = User::factory()->superAdmin()->create();

        $this->actingAs($superAdmin);

        // Default global mode shows both satkers
        $this->assertCount(2, Unit::query()->get());

        // Switch context to Satker B
        $this->post(route('satker-context.update'), ['satker_id' => $satkerB->id])
            ->assertRedirect();

        $this->assertSame($satkerB->id, session('active_satker_id'));
        $this->assertSame([$unitB->id], Unit::query()->pluck('id')->all());

        // Auto-fills satker_id from active session context
        $createdUnit = Unit::query()->create([
            'code' => 'UMUM',
            'name' => 'Subbagian Umum',
            'is_pst' => false,
            'is_active' => true,
        ]);
        $this->assertSame($satkerB->id, $createdUnit->satker_id);

        // Switch back to global ("Semua Satker")
        $this->post(route('satker-context.update'), ['satker_id' => null])
            ->assertRedirect();

        $this->assertNull(session('active_satker_id'));
        $this->assertCount(3, Unit::query()->get());
        $this->assertContains($unitA->id, Unit::query()->pluck('id')->all());
    }

    public function test_non_super_admin_cannot_switch_satker_context(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create();
        $satkerB = Satker::factory()->create();
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id]);

        $this->actingAs($admin)
            ->post(route('satker-context.update'), ['satker_id' => $satkerB->id])
            ->assertForbidden();
    }

    public function test_inactive_user_is_logged_out_by_ensure_satker_context(): void
    {
        $satker = Satker::factory()->create();
        $user = User::factory()->withRole(RoleEnum::OPERATOR)->inactive()->create(['satker_id' => $satker->id]);

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertRedirect(route('login'));

        $this->assertGuest();
    }
}
