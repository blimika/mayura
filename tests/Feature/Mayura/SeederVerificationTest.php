<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use Database\Seeders\DefaultSatkerSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class SeederVerificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_role_permission_and_default_satker_seeders_populate_expected_records(): void
    {
        $this->seed([
            RolePermissionSeeder::class,
            DefaultSatkerSeeder::class,
        ]);

        foreach (RoleEnum::values() as $roleName) {
            $this->assertTrue(Role::query()->where('name', $roleName)->exists());
        }

        $mataram = Satker::query()->where('code', '5271')->first();
        $this->assertNotNull($mataram);
        $this->assertSame('mataram', $mataram->slug);
        $this->assertSame('BPS Kota Mataram', $mataram->name);

        $expectedUnits = ['PST', 'UMUM', 'IPDS', 'SOSIAL', 'PRODUKSI', 'DISTRIBUSI', 'NERACA'];
        foreach ($expectedUnits as $code) {
            $this->assertTrue(
                Unit::withoutGlobalScopes()
                    ->where('satker_id', $mataram->id)
                    ->where('code', $code)
                    ->exists(),
                "Unit {$code} should exist for BPS Kota Mataram.",
            );
        }

        $pstServices = ServiceType::withoutGlobalScopes()
            ->where('satker_id', $mataram->id)
            ->where('category', 'PST')
            ->orderBy('sort_order')
            ->get();

        $this->assertCount(3, $pstServices);
        $this->assertSame(['Perpustakaan', 'Konsultasi Statistik', 'Rekomendasi Statistik'], $pstServices->pluck('name')->all());
        $this->assertSame([1, 2, 3], $pstServices->pluck('sort_order')->all());
        $this->assertSame('judul_publikasi', $pstServices[0]->custom_fields[0]['key'] ?? null);
        $this->assertSame('topik_konsultasi', $pstServices[1]->custom_fields[0]['key'] ?? null);
        $this->assertSame('nama_kegiatan', $pstServices[2]->custom_fields[0]['key'] ?? null);

        $this->assertGreaterThan(0, ServiceType::withoutGlobalScopes()->where('satker_id', $mataram->id)->where('category', 'URUSAN_KANTOR')->count());

        $this->assertTrue(User::query()->where('username', 'superadmin')->where('email', 'superadmin@mayura.bps.go.id')->firstOrFail()->hasRole(RoleEnum::SUPER_ADMIN));
        $this->assertTrue(User::query()->where('username', 'admin5271')->where('email', 'admin5271@bps.go.id')->firstOrFail()->hasRole(RoleEnum::ADMIN));
        $this->assertTrue(User::query()->where('username', 'operator5271')->where('email', 'operator5271@bps.go.id')->firstOrFail()->hasRole(RoleEnum::OPERATOR));
        $this->assertTrue(User::query()->where('username', 'viewer5271')->where('email', 'viewer5271@bps.go.id')->firstOrFail()->hasRole(RoleEnum::VIEWER));
    }
}
