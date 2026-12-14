<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MasterDataCrudTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_only_super_admin_can_manage_satkers(): void
    {
        config()->set('mayura.multi_satker', true);

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $superAdmin = User::factory()->superAdmin()->create();
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $this->actingAs($admin)->get(route('satkers.index'))->assertForbidden();
        $this->actingAs($operator)->get(route('satkers.index'))->assertForbidden();

        $this->actingAs($superAdmin)->get(route('satkers.index'))->assertOk();

        $this->actingAs($superAdmin)
            ->post(route('satkers.store'), [
                'code' => '5201',
                'slug' => 'lombok-barat',
                'name' => 'BPS Kabupaten Lombok Barat',
                'address' => 'Jl. Soekarno Hatta, Gerung',
                'phone' => '(0370) 681234',
                'is_active' => true,
            ])
            ->assertRedirect(route('satkers.index'));

        $created = Satker::query()->where('code', '5201')->firstOrFail();
        $this->assertSame('lombok-barat', $created->slug);

        $this->actingAs($superAdmin)
            ->delete(route('satkers.destroy', $created))
            ->assertRedirect(route('satkers.index'));

        $this->assertDatabaseMissing('satkers', ['id' => $created->id]);
    }

    public function test_admin_can_manage_units_and_service_types_for_own_satker(): void
    {
        $satker = Satker::factory()->create();
        $otherSatker = Satker::factory()->create();
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        // Operator can view units & service-types but cannot mutate
        $this->actingAs($operator)->get(route('units.index'))->assertOk();
        $this->actingAs($operator)->post(route('units.store'), [
            'code' => 'PST',
            'name' => 'Pelayanan Statistik Terpadu',
        ])->assertForbidden();

        // Admin creates unit
        $this->actingAs($admin)
            ->post(route('units.store'), [
                'satker_id' => $otherSatker->id, // should be forced to $satker->id
                'code' => 'pst',
                'name' => 'Pelayanan Statistik Terpadu',
                'is_pst' => true,
                'is_active' => true,
            ])
            ->assertRedirect(route('units.index'));

        $unit = Unit::withoutGlobalScopes()->where('code', 'PST')->firstOrFail();
        $this->assertSame($satker->id, $unit->satker_id);

        // Admin creates service type with SLA days
        $this->actingAs($admin)
            ->post(route('service-types.store'), [
                'category' => 'PST',
                'name' => 'Permintaan Data Mikro',
                'sla_days' => 5,
                'requires_document' => true,
                'is_active' => true,
            ])
            ->assertRedirect(route('service-types.index'));

        $serviceType = ServiceType::withoutGlobalScopes()->where('name', 'Permintaan Data Mikro')->firstOrFail();
        $this->assertSame(5, $serviceType->sla_days);
        $this->assertSame($satker->id, $serviceType->satker_id);
    }

    public function test_admin_can_manage_satker_users_but_cannot_manage_other_satker_or_super_admin(): void
    {
        config()->set('mayura.multi_satker', true);

        $satkerA = Satker::factory()->create();
        $satkerB = Satker::factory()->create();
        $unitA = Unit::factory()->create(['satker_id' => $satkerA->id, 'code' => 'PST']);

        $superAdmin = User::factory()->superAdmin()->create();
        $adminA = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satkerA->id]);
        $userB = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerB->id]);
        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id]);
        $operatorA->forceFill([
            'last_login_at' => now()->subMinutes(15),
            'last_login_ip' => '203.0.113.52',
        ])->saveQuietly();

        // Operator cannot access users management
        $this->actingAs($operatorA)->get(route('users.index'))->assertForbidden();

        // Admin A can view users index scoped to Satker A including last login metadata
        $this->actingAs($adminA)
            ->get(route('users.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('users/index')
                ->has('users.data', 2)
                ->where('users.data', fn ($rows) => collect($rows)->contains(
                    fn (array $row): bool => $row['id'] === $operatorA->id
                        && $row['last_login_ip'] === '203.0.113.52'
                        && is_string($row['last_login_at'])
                        && $row['role_label'] === RoleEnum::OPERATOR->label(),
                )),
            );

        // Admin A can search by last login IP
        $this->actingAs($adminA)
            ->get(route('users.index', ['search' => '203.0.113.52']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('users/index')
                ->has('users.data', 1)
                ->where('users.data.0.id', $operatorA->id),
            );

        // Super Admin can view users index and service-types index
        $this->actingAs($superAdmin)
            ->get(route('users.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('users/index')
                ->has('users.data', 4),
            );

        $this->actingAs($superAdmin)
            ->get(route('service-types.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('service-types/index'),
            );

        // Admin A cannot assign super_admin role
        $this->actingAs($adminA)
            ->post(route('users.store'), [
                'role' => RoleEnum::SUPER_ADMIN->value,
                'username' => 'escalate_user',
                'full_name' => 'Escalation Attempt',
                'email' => 'escalate@bps.go.id',
                'phone_wa' => '08123456789',
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
                'is_active' => true,
            ])
            ->assertSessionHasErrors('role');

        // Admin A creates operator in Satker A
        $this->actingAs($adminA)
            ->post(route('users.store'), [
                'role' => RoleEnum::OPERATOR->value,
                'unit_id' => $unitA->id,
                'nip' => '199901012022011001',
                'username' => 'Petugas.Baru',
                'full_name' => 'Petugas Baru',
                'email' => 'petugas.baru@bps.go.id',
                'phone_wa' => '081299998888',
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
                'is_active' => true,
            ])
            ->assertRedirect(route('users.index'));

        $created = User::query()->where('username', 'petugas.baru')->firstOrFail();
        $this->assertSame($satkerA->id, $created->satker_id);
        $this->assertTrue($created->hasRole(RoleEnum::OPERATOR));

        // Duplicate username rejected
        $this->actingAs($adminA)
            ->post(route('users.store'), [
                'role' => RoleEnum::OPERATOR->value,
                'unit_id' => $unitA->id,
                'username' => 'PETUGAS.BARU',
                'full_name' => 'Duplikat',
                'email' => 'duplikat@bps.go.id',
                'phone_wa' => '081299997777',
                'password' => 'Password123!',
                'password_confirmation' => 'Password123!',
                'is_active' => true,
            ])
            ->assertSessionHasErrors('username');

        // Admin A cannot update User B or Super Admin
        $this->actingAs($adminA)
            ->put(route('users.update', $userB), [
                'role' => RoleEnum::OPERATOR->value,
                'username' => $userB->username,
                'full_name' => 'Hacked',
                'email' => $userB->email,
                'phone_wa' => $userB->phone_wa,
                'is_active' => true,
            ])
            ->assertForbidden();

        $this->actingAs($adminA)
            ->put(route('users.update', $superAdmin), [
                'role' => RoleEnum::ADMIN->value,
                'username' => $superAdmin->username,
                'full_name' => 'Hacked',
                'email' => $superAdmin->email,
                'phone_wa' => $superAdmin->phone_wa,
                'is_active' => true,
            ])
            ->assertForbidden();
    }

    public function test_admin_can_configure_service_type_sort_order_and_custom_fields_schema(): void
    {
        $satker = Satker::factory()->create();
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        // Duplicate custom field keys are rejected
        $this->actingAs($admin)
            ->post(route('service-types.store'), [
                'category' => 'PST',
                'name' => 'Layanan Custom Ganda',
                'sla_days' => 2,
                'sort_order' => 4,
                'custom_fields' => [
                    [
                        'key' => 'kode_unik',
                        'label' => 'Pertanyaan A',
                        'type' => 'text',
                        'options' => [],
                        'required' => true,
                    ],
                    [
                        'key' => 'kode_unik',
                        'label' => 'Pertanyaan B',
                        'type' => 'textarea',
                        'options' => [],
                        'required' => false,
                    ],
                ],
                'is_active' => true,
            ])
            ->assertSessionHasErrors('custom_fields.1.key');

        // Select type without options is rejected
        $this->actingAs($admin)
            ->post(route('service-types.store'), [
                'category' => 'PST',
                'name' => 'Layanan Custom Select',
                'sla_days' => 2,
                'sort_order' => 4,
                'custom_fields' => [
                    [
                        'key' => 'format_data',
                        'label' => 'Format Data',
                        'type' => 'select',
                        'options' => [],
                        'required' => true,
                    ],
                ],
                'is_active' => true,
            ])
            ->assertSessionHasErrors('custom_fields.0.options');

        // Valid custom_fields + sort_order stores cleanly
        $this->actingAs($admin)
            ->post(route('service-types.store'), [
                'category' => 'PST',
                'name' => 'Layanan Custom Data',
                'sla_days' => 3,
                'requires_document' => false,
                'sort_order' => 4,
                'custom_fields' => [
                    [
                        'key' => 'Format Data!',
                        'label' => 'Format Data',
                        'type' => 'select',
                        'options' => ['Excel', 'CSV'],
                        'required' => true,
                    ],
                ],
                'is_active' => true,
            ])
            ->assertRedirect(route('service-types.index'));

        $created = ServiceType::withoutGlobalScopes()
            ->where('satker_id', $satker->id)
            ->where('name', 'Layanan Custom Data')
            ->firstOrFail();

        $this->assertSame(4, $created->sort_order);
        $this->assertSame([
            [
                'key' => 'format_data',
                'label' => 'Format Data',
                'type' => 'select',
                'options' => ['Excel', 'CSV'],
                'required' => true,
            ],
        ], $created->custom_fields);
    }

    public function test_admin_can_see_unit_usage_counts_and_delete_unit_with_detach_or_reassignment(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);

        $unusedUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'UNUSED', 'name' => 'Unit Kosong']);
        $targetUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'UMUM', 'name' => 'Subbagian Umum']);
        $unitWithVisit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'SOSIAL', 'name' => 'Statistik Sosial']);
        $unitForReassign = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'DIST', 'name' => 'Statistik Distribusi']);

        $visitor = Visitor::factory()->create(['satker_id' => $satker->id]);
        $visit1 = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'target_unit_id' => $unitWithVisit->id,
        ]);
        $visit2 = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'target_unit_id' => $unitForReassign->id,
        ]);
        $staff = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'unit_id' => $unitForReassign->id,
        ]);

        // 1. Units index includes full relation counts (users, visits, requests, events)
        $this->actingAs($admin)
            ->get(route('units.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('units/index')
                ->has('allUnits', 4),
            );

        // 2. Unused unit deletes cleanly without force
        $this->actingAs($admin)
            ->delete(route('units.destroy', $unusedUnit))
            ->assertRedirect(route('units.index'));
        $this->assertDatabaseMissing('units', ['id' => $unusedUnit->id]);

        // 3. Unit with visits (even with 0 users) without force returns specific error naming visits count
        $this->actingAs($admin)
            ->delete(route('units.destroy', $unitWithVisit))
            ->assertRedirect()
            ->assertSessionHas('error', fn (string $msg): bool => str_contains($msg, '1 kunjungan tamu'));
        $this->assertDatabaseHas('units', ['id' => $unitWithVisit->id]);

        // 4. Force delete without reassignment detaches visit (target_unit_id = null) and deletes unit
        $this->actingAs($admin)
            ->delete(route('units.destroy', $unitWithVisit), ['force' => true])
            ->assertRedirect(route('units.index'))
            ->assertSessionHas('success');
        $this->assertDatabaseMissing('units', ['id' => $unitWithVisit->id]);
        $this->assertNull($visit1->refresh()->target_unit_id);

        // 5. Force delete with reassign_to_unit_id moves linked staff & visits to targetUnit and deletes old unit
        $this->actingAs($admin)
            ->delete(route('units.destroy', $unitForReassign), [
                'force' => true,
                'reassign_to_unit_id' => $targetUnit->id,
            ])
            ->assertRedirect(route('units.index'))
            ->assertSessionHas('success');
        $this->assertDatabaseMissing('units', ['id' => $unitForReassign->id]);
        $this->assertSame($targetUnit->id, $staff->refresh()->unit_id);
        $this->assertSame($targetUnit->id, $visit2->refresh()->target_unit_id);
    }
}
