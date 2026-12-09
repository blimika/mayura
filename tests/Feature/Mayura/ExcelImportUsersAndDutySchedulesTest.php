<?php

namespace Tests\Feature\Mayura;

use App\Enums\DutyRoleEnum;
use App\Enums\RoleEnum;
use App\Exports\DutySchedulesTemplateExport;
use App\Exports\UsersTemplateExport;
use App\Imports\UsersImport;
use App\Models\AuditLog;
use App\Models\DutySchedule;
use App\Models\Satker;
use App\Models\Unit;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Maatwebsite\Excel\Excel as ExcelWriter;
use Maatwebsite\Excel\Facades\Excel;
use Tests\TestCase;

class ExcelImportUsersAndDutySchedulesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_users_excel_template_download_and_rbac(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $this->actingAs($operator)->get(route('users.import-template'))->assertForbidden();
        $this->actingAs($viewer)->get(route('users.import-template'))->assertForbidden();

        $this->actingAs($admin)
            ->get(route('users.import-template'))
            ->assertOk()
            ->assertHeader('content-disposition', 'attachment; filename=template-pegawai-mayura.xlsx');
    }

    public function test_admin_can_import_users_from_csv_and_xlsx_with_validation_and_skip_summary(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $pstUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'name' => 'Pelayanan Statistik Terpadu']);
        $umumUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'UMUM', 'name' => 'Subbagian Umum']);

        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create([
            'satker_id' => $satker->id,
            'username' => 'admin.mataram',
            'email' => 'admin.mataram@bps.go.id',
        ]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        // Operator cannot import users
        $dummyCsv = UploadedFile::fake()->createWithContent('users.csv', "username,full_name,email,phone_wa\n");
        $this->actingAs($operator)
            ->post(route('users.import'), ['file' => $dummyCsv])
            ->assertForbidden();

        $csvContent = implode("\n", [
            'username,full_name,email,phone_wa,nip,unit_code,role,password,is_active',
            'rina.wati,Rina Wati S.ST,rina.wati@bps.go.id,+6281234560001,199301012016022001,PST,operator,Rahasia2026!,1',
            'dedi.kurnia,Dedi Kurniawan,dedi.kurnia@bps.go.id,81345670002,199402022017011002,Subbagian Umum,viewer,,0',
            'admin.mataram,Duplikat Username,dup@bps.go.id,081234560003,,PST,operator,,1',
            'hacker.root,Coba Super Admin,hacker@bps.go.id,081234560004,,PST,super_admin,,1',
            'bad.unit,Unit Salah,bad.unit@bps.go.id,081234560005,,UNIT_TIDAK_ADA,operator,,1',
        ]);

        $response = $this->actingAs($admin)
            ->post(route('users.import'), [
                'file' => UploadedFile::fake()->createWithContent('pegawai.csv', $csvContent),
            ]);

        $response->assertRedirect(route('users.index'))
            ->assertSessionHas('success')
            ->assertSessionHas('importSummary', function (mixed $summary): bool {
                return is_array($summary)
                    && $summary['imported'] === 2
                    && $summary['skipped'] === 3
                    && count($summary['errors']) === 3;
            });

        $rina = User::query()->where('username', 'rina.wati')->firstOrFail();
        $this->assertSame($satker->id, $rina->satker_id);
        $this->assertSame($pstUnit->id, $rina->unit_id);
        $this->assertSame('081234560001', $rina->phone_wa);
        $this->assertSame('199301012016022001', $rina->nip);
        $this->assertTrue($rina->is_active);
        $this->assertTrue($rina->hasRole(RoleEnum::OPERATOR));
        $this->assertTrue(Hash::check('Rahasia2026!', $rina->password));

        $dedi = User::query()->where('username', 'dedi.kurnia')->firstOrFail();
        $this->assertSame($umumUnit->id, $dedi->unit_id);
        $this->assertSame('081345670002', $dedi->phone_wa);
        $this->assertFalse($dedi->is_active);
        $this->assertTrue($dedi->hasRole(RoleEnum::VIEWER));
        $this->assertTrue(Hash::check(UsersImport::DEFAULT_PASSWORD, $dedi->password));

        $this->assertDatabaseMissing('users', ['username' => 'hacker.root']);
        $this->assertDatabaseMissing('users', ['username' => 'bad.unit']);

        $this->assertTrue(
            AuditLog::query()->where('action', 'IMPORT_USERS')->where('entity_name', 'users')->exists(),
        );

        // Also test importing real .xlsx binary generated from UsersTemplateExport
        $xlsxBinary = Excel::raw(new UsersTemplateExport, ExcelWriter::XLSX);
        $xlsxFile = UploadedFile::fake()->createWithContent('template-pegawai.xlsx', $xlsxBinary);

        $this->actingAs($admin)
            ->post(route('users.import'), ['file' => $xlsxFile])
            ->assertRedirect(route('users.index'))
            ->assertSessionHas('importSummary', function (mixed $summary): bool {
                return is_array($summary)
                    && $summary['imported'] === 2
                    && $summary['skipped'] === 0;
            });

        $this->assertDatabaseHas('users', ['username' => 'budi.santoso', 'unit_id' => $pstUnit->id]);
        $this->assertDatabaseHas('users', ['username' => 'siti.rahma', 'unit_id' => $umumUnit->id]);
    }

    public function test_duty_schedules_excel_template_download_and_bulk_import(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator1 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'username' => 'operator1',
            'full_name' => 'Ayu Resepsionis',
            'nip' => '199101012015032001',
        ]);
        $operator2 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'username' => 'operator2',
            'full_name' => 'Budi Petugas PST',
            'email' => 'budi.pst@bps.go.id',
        ]);
        $operator3 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'username' => 'operator3',
            'full_name' => 'Citra Petugas PST',
        ]);

        // RBAC check
        $this->actingAs($operator1)->get(route('duty-schedules.import-template'))->assertForbidden();
        $this->actingAs($operator1)
            ->post(route('duty-schedules.import'), [
                'file' => UploadedFile::fake()->createWithContent('jadwal.csv', "duty_date,receptionist,pst_officer_1,pst_officer_2\n"),
            ])
            ->assertForbidden();

        // Admin can download template
        $this->actingAs($admin)
            ->get(route('duty-schedules.import-template'))
            ->assertOk()
            ->assertHeader('content-disposition', 'attachment; filename=template-jadwal-petugas-jaga.xlsx');

        // Import CSV with mixed identifiers (username, full_name, NIP, email) + DD/MM/YYYY date + invalid rows
        $csvContent = implode("\n", [
            'duty_date,receptionist,pst_officer_1,pst_officer_2,notes',
            '2026-12-16,operator1,Budi Petugas PST,operator3,Shift pagi normal',
            '17/12/2026,199101012015032001,budi.pst@bps.go.id,Citra Petugas PST,Format tanggal ID',
            '2026-12-18,operator1,operator1,operator3,Duplikat orang',
            '2026-12-19,tidak_ada,operator2,operator3,Petugas tidak ditemukan',
            'tanggal-ngawur,operator1,operator2,operator3,Tanggal invalid',
        ]);

        $this->actingAs($admin)
            ->post(route('duty-schedules.import'), [
                'file' => UploadedFile::fake()->createWithContent('jadwal-desember.csv', $csvContent),
            ])
            ->assertRedirect()
            ->assertSessionHas('success')
            ->assertSessionHas('importSummary', function (mixed $summary): bool {
                return is_array($summary)
                    && $summary['imported'] === 2
                    && $summary['skipped'] === 3
                    && count($summary['errors']) === 3;
            });

        $day1Slots = DutySchedule::withoutGlobalScopes()
            ->where('satker_id', $satker->id)
            ->whereDate('duty_date', '2026-12-16')
            ->get();
        $this->assertCount(3, $day1Slots);
        $this->assertSame(
            $operator1->id,
            $day1Slots->firstWhere('duty_role', DutyRoleEnum::RESEPSIONIS)?->user_id,
        );
        $this->assertSame(
            $operator2->id,
            $day1Slots->where('duty_role', DutyRoleEnum::PST)->firstWhere('slot_number', 1)?->user_id,
        );
        $this->assertSame(
            $operator3->id,
            $day1Slots->where('duty_role', DutyRoleEnum::PST)->firstWhere('slot_number', 2)?->user_id,
        );

        $day2Slots = DutySchedule::withoutGlobalScopes()
            ->where('satker_id', $satker->id)
            ->whereDate('duty_date', '2026-12-17')
            ->get();
        $this->assertCount(3, $day2Slots);

        $this->assertTrue(
            AuditLog::query()->where('action', 'IMPORT_DUTY_SCHEDULES')->where('entity_name', 'duty_schedules')->exists(),
        );

        // Also test importing real .xlsx binary generated from DutySchedulesTemplateExport
        $xlsxBinary = Excel::raw(new DutySchedulesTemplateExport, ExcelWriter::XLSX);
        $xlsxFile = UploadedFile::fake()->createWithContent('template-jadwal.xlsx', $xlsxBinary);

        $this->actingAs($admin)
            ->post(route('duty-schedules.import'), ['file' => $xlsxFile])
            ->assertRedirect()
            ->assertSessionHas('importSummary', function (mixed $summary): bool {
                return is_array($summary)
                    && $summary['imported'] === 2
                    && $summary['skipped'] === 0;
            });

        $this->assertSame(
            3,
            DutySchedule::withoutGlobalScopes()
                ->where('satker_id', $satker->id)
                ->whereDate('duty_date', '2026-12-14')
                ->count(),
        );
        $this->assertSame(
            3,
            DutySchedule::withoutGlobalScopes()
                ->where('satker_id', $satker->id)
                ->whereDate('duty_date', '2026-12-15')
                ->count(),
        );
    }
}
