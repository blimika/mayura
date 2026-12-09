<?php

namespace Database\Seeders;

use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DefaultSatkerSeeder extends Seeder
{
    public function run(): void
    {
        $mataram = Satker::query()->updateOrCreate(
            ['code' => '5271'],
            [
                'slug' => 'mataram',
                'name' => 'BPS Kota Mataram',
                'address' => 'Jl. Raya Pemuda No. 59B, Dasan Agung Baru, Kec. Selaparang, Kota Mataram, NTB 83125',
                'phone' => '(0370) 635785',
                'logo_url' => null,
                'is_active' => true,
            ],
        );

        $unitsData = [
            ['code' => 'PST', 'name' => 'Pelayanan Statistik Terpadu', 'is_pst' => true],
            ['code' => 'UMUM', 'name' => 'Subbagian Umum', 'is_pst' => false],
            ['code' => 'IPDS', 'name' => 'Integrasi Pengolahan dan Diseminasi Statistik', 'is_pst' => false],
            ['code' => 'SOSIAL', 'name' => 'Statistik Sosial', 'is_pst' => false],
            ['code' => 'PRODUKSI', 'name' => 'Statistik Produksi', 'is_pst' => false],
            ['code' => 'DISTRIBUSI', 'name' => 'Statistik Distribusi', 'is_pst' => false],
            ['code' => 'NERACA', 'name' => 'Neraca Wilayah dan Analisis Statistik', 'is_pst' => false],
        ];

        /** @var array<string, Unit> $units */
        $units = [];

        foreach ($unitsData as $unitData) {
            $units[$unitData['code']] = Unit::query()->updateOrCreate(
                [
                    'satker_id' => $mataram->id,
                    'code' => $unitData['code'],
                ],
                [
                    'name' => $unitData['name'],
                    'is_pst' => $unitData['is_pst'],
                    'is_active' => true,
                ],
            );
        }

        $legacyRename = ServiceType::withoutGlobalScopes()
            ->where('satker_id', $mataram->id)
            ->where('category', ServiceCategoryEnum::PST->value)
            ->where('name', 'Rekomendasi Kegiatan Statistik (Romantik)')
            ->first();

        $hasRekomendasi = ServiceType::withoutGlobalScopes()
            ->where('satker_id', $mataram->id)
            ->where('category', ServiceCategoryEnum::PST->value)
            ->where('name', 'Rekomendasi Statistik')
            ->exists();

        if ($legacyRename instanceof ServiceType && ! $hasRekomendasi) {
            $legacyRename->update(['name' => 'Rekomendasi Statistik']);
        }

        foreach (['Permintaan Data Mikro & Publikasi', 'Pembinaan Statistik Sektoral'] as $obsoleteSeedName) {
            $obsoleteService = ServiceType::withoutGlobalScopes()
                ->where('satker_id', $mataram->id)
                ->where('category', ServiceCategoryEnum::PST->value)
                ->where('name', $obsoleteSeedName)
                ->first();

            if (
                $obsoleteService instanceof ServiceType
                && ! $obsoleteService->visits()->withoutGlobalScopes()->exists()
                && ! $obsoleteService->serviceRequests()->withoutGlobalScopes()->exists()
            ) {
                $obsoleteService->delete();
            }
        }

        $serviceTypes = [
            [
                'category' => ServiceCategoryEnum::PST,
                'name' => 'Perpustakaan',
                'sla_days' => 1,
                'requires_document' => false,
                'sort_order' => 1,
                'custom_fields' => [
                    [
                        'key' => 'judul_publikasi',
                        'label' => 'Judul / Topik Publikasi yang Dicari',
                        'type' => 'text',
                        'options' => [],
                        'required' => true,
                    ],
                    [
                        'key' => 'bentuk_layanan',
                        'label' => 'Bentuk Layanan Perpustakaan',
                        'type' => 'select',
                        'options' => [
                            'Baca di Tempat',
                            'Salinan Digital / PDF',
                            'Konsultasi Katalog Publikasi',
                        ],
                        'required' => false,
                    ],
                ],
            ],
            [
                'category' => ServiceCategoryEnum::PST,
                'name' => 'Konsultasi Statistik',
                'sla_days' => 1,
                'requires_document' => false,
                'sort_order' => 2,
                'custom_fields' => [
                    [
                        'key' => 'topik_konsultasi',
                        'label' => 'Indikator atau Variabel yang Dikonsultasikan',
                        'type' => 'textarea',
                        'options' => [],
                        'required' => true,
                    ],
                    [
                        'key' => 'cakupan_data',
                        'label' => 'Cakupan Wilayah & Periode Data',
                        'type' => 'text',
                        'options' => [],
                        'required' => false,
                    ],
                ],
            ],
            [
                'category' => ServiceCategoryEnum::PST,
                'name' => 'Rekomendasi Statistik',
                'sla_days' => 5,
                'requires_document' => true,
                'sort_order' => 3,
                'custom_fields' => [
                    [
                        'key' => 'nama_kegiatan',
                        'label' => 'Nama Kegiatan Statistik & Metode Pengumpulan Data',
                        'type' => 'textarea',
                        'options' => [],
                        'required' => true,
                    ],
                    [
                        'key' => 'status_romantik',
                        'label' => 'Status Pengajuan di Portal Romantik',
                        'type' => 'select',
                        'options' => [
                            'Belum Mengajukan',
                            'Sudah Draft di Romantik',
                            'Perbaikan / Verifikasi',
                        ],
                        'required' => false,
                    ],
                ],
            ],
            [
                'category' => ServiceCategoryEnum::URUSAN_KANTOR,
                'name' => 'Koordinasi / Pertemuan Dinas',
                'sla_days' => 1,
                'requires_document' => false,
                'sort_order' => 1,
                'custom_fields' => null,
            ],
            [
                'category' => ServiceCategoryEnum::URUSAN_KANTOR,
                'name' => 'Pengantaran Surat / Dokumen Resmi',
                'sla_days' => 1,
                'requires_document' => false,
                'sort_order' => 2,
                'custom_fields' => null,
            ],
            [
                'category' => ServiceCategoryEnum::URUSAN_KANTOR,
                'name' => 'Kunjungan Kelembagaan & Kerjasama',
                'sla_days' => 2,
                'requires_document' => true,
                'sort_order' => 3,
                'custom_fields' => null,
            ],
        ];

        foreach ($serviceTypes as $serviceType) {
            ServiceType::query()->updateOrCreate(
                [
                    'satker_id' => $mataram->id,
                    'category' => $serviceType['category']->value,
                    'name' => $serviceType['name'],
                ],
                [
                    'sla_days' => $serviceType['sla_days'],
                    'requires_document' => $serviceType['requires_document'],
                    'sort_order' => $serviceType['sort_order'],
                    'custom_fields' => $serviceType['custom_fields'],
                    'is_active' => true,
                ],
            );
        }

        $defaultPassword = Hash::make('password');

        $demoAccounts = [
            [
                'username' => 'superadmin',
                'email' => 'superadmin@mayura.bps.go.id',
                'nip' => '199001012015031001',
                'full_name' => 'Super Admin MAYURA',
                'phone_wa' => '081139005271',
                'satker_id' => null,
                'unit_id' => null,
                'role' => RoleEnum::SUPER_ADMIN,
            ],
            [
                'username' => 'admin5271',
                'email' => 'admin5271@bps.go.id',
                'nip' => '198805152012121002',
                'full_name' => 'Admin BPS Kota Mataram',
                'phone_wa' => '081239005271',
                'satker_id' => $mataram->id,
                'unit_id' => $units['UMUM']->id,
                'role' => RoleEnum::ADMIN,
            ],
            [
                'username' => 'operator5271',
                'email' => 'operator5271@bps.go.id',
                'nip' => '199508202019032003',
                'full_name' => 'Operator PST Mataram',
                'phone_wa' => '081339005271',
                'satker_id' => $mataram->id,
                'unit_id' => $units['PST']->id,
                'role' => RoleEnum::OPERATOR,
            ],
            [
                'username' => 'viewer5271',
                'email' => 'viewer5271@bps.go.id',
                'nip' => '197803102003121004',
                'full_name' => 'Kepala BPS Kota Mataram',
                'phone_wa' => '081439005271',
                'satker_id' => $mataram->id,
                'unit_id' => null,
                'role' => RoleEnum::VIEWER,
            ],
        ];

        foreach ($demoAccounts as $account) {
            $user = User::query()->updateOrCreate(
                ['email' => $account['email']],
                [
                    'satker_id' => $account['satker_id'],
                    'nip' => $account['nip'],
                    'username' => $account['username'],
                    'full_name' => $account['full_name'],
                    'phone_wa' => $account['phone_wa'],
                    'password' => $defaultPassword,
                    'unit_id' => $account['unit_id'],
                    'is_active' => true,
                    'email_verified_at' => now(),
                ],
            );

            $user->syncRoles([$account['role']->value]);
        }
    }
}
