<?php

namespace Tests\Feature\Mayura;

use App\Enums\DutyRoleEnum;
use App\Enums\RoleEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Models\DutySchedule;
use App\Models\Holiday;
use App\Models\Satker;
use App\Models\User;
use App\Models\WaNotificationLog;
use App\Services\DutyScheduleService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DutyScheduleAndReminderTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_admin_manages_three_officer_roster_and_display_antrian_and_dashboard_expose_today_officers(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $receptionist = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Ayu Resepsionis',
            'phone_wa' => '081234561111',
        ]);
        $pst1 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Budi PST Satu',
            'phone_wa' => '081234562222',
        ]);
        $pst2 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Citra PST Dua',
            'phone_wa' => '081234563333',
        ]);

        // Freeze on a Monday so the roster date is always a working day
        $this->travelTo(Carbon::parse('2026-12-14 09:00:00', DutyScheduleService::DEFAULT_TIMEZONE));
        $today = now(DutyScheduleService::DEFAULT_TIMEZONE)->toDateString();

        // Operator and Viewer can view schedule page, but cannot mutate
        $this->actingAs($receptionist)
            ->get(route('duty-schedules.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('duty-schedules/index')
                ->where('canManage', false),
            );
        $this->actingAs($receptionist)->post(route('duty-schedules.store'), [])->assertForbidden();
        $this->actingAs($viewer)->post(route('duty-schedules.notify', $today))->assertForbidden();

        // Duplicate officer across slots is rejected
        $this->actingAs($admin)
            ->post(route('duty-schedules.store'), [
                'duty_date' => $today,
                'receptionist_user_id' => $receptionist->id,
                'pst_officer_1_user_id' => $receptionist->id,
                'pst_officer_2_user_id' => $pst2->id,
            ])
            ->assertSessionHasErrors('pst_officer_1_user_id');

        // Admin saves valid 3-officer roster (1 Resepsionis + 2 Petugas PST)
        $this->actingAs($admin)
            ->post(route('duty-schedules.store'), [
                'duty_date' => $today,
                'receptionist_user_id' => $receptionist->id,
                'pst_officer_1_user_id' => $pst1->id,
                'pst_officer_2_user_id' => $pst2->id,
                'notes' => 'Buka layanan tepat pukul 08.00 WITA',
            ])
            ->assertRedirect();

        $this->assertSame(3, DutySchedule::withoutGlobalScopes()->whereDate('duty_date', $today)->count());
        $this->assertDatabaseHas('duty_schedules', [
            'satker_id' => $satker->id,
            'duty_role' => DutyRoleEnum::RESEPSIONIS->value,
            'slot_number' => 1,
            'user_id' => $receptionist->id,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'SAVE_DUTY_SCHEDULE',
            'entity_name' => 'duty_schedules',
        ]);

        // Public Display Antrian (Inertia + JSON polling) shows all 3 duty officers without leaking phone numbers
        $displayResponse = $this->get(route('public.queue-display.show', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/display-antrian')
                ->where('initialQueueStatus.duty_roster.receptionist.full_name', 'Ayu Resepsionis')
                ->where('initialQueueStatus.duty_roster.pst_officers.0.full_name', 'Budi PST Satu')
                ->where('initialQueueStatus.duty_roster.pst_officers.1.full_name', 'Citra PST Dua'),
            );
        $this->assertStringNotContainsString('081234561111', $displayResponse->getContent());

        $this->getJson(route('public.queue-display.status', $satker))
            ->assertOk()
            ->assertJsonPath('duty_roster.receptionist.full_name', 'Ayu Resepsionis')
            ->assertJsonPath('duty_roster.pst_officers.0.full_name', 'Budi PST Satu')
            ->assertJsonPath('duty_roster.pst_officers.1.full_name', 'Citra PST Dua');

        // Dashboard exposes today's duty roster
        $this->actingAs($admin)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('dashboard')
                ->where('todayDutyRoster.receptionist.full_name', 'Ayu Resepsionis')
                ->has('todayDutyRoster.pst_officers', 2),
            );

        // Manual notify button sends 3 WhatsApp notifications and logs audit
        $this->actingAs($admin)
            ->post(route('duty-schedules.notify', $today))
            ->assertRedirect();

        $this->assertSame(
            3,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::JADWAL_JAGA->value)
                ->where('status', WaLogStatusEnum::SENT->value)
                ->count(),
        );
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'NOTIFY_DUTY_SCHEDULE',
            'entity_name' => 'duty_schedules',
        ]);

        // Admin can delete a date's schedule
        $this->actingAs($admin)
            ->delete(route('duty-schedules.destroy', $today))
            ->assertRedirect();

        $this->assertSame(0, DutySchedule::withoutGlobalScopes()->whereDate('duty_date', $today)->count());
    }

    public function test_roster_cannot_be_saved_on_weekend_or_holiday_and_weekday_can_be_toggled_as_holiday(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $u1 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $u2 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $u3 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $payload = fn (string $date): array => [
            'duty_date' => $date,
            'receptionist_user_id' => $u1->id,
            'pst_officer_1_user_id' => $u2->id,
            'pst_officer_2_user_id' => $u3->id,
        ];

        // Saturday & Sunday are rejected
        $this->actingAs($admin)->post(route('duty-schedules.store'), $payload('2026-12-12'))
            ->assertSessionHasErrors('duty_date');
        $this->actingAs($admin)->post(route('duty-schedules.store'), $payload('2026-12-13'))
            ->assertSessionHasErrors('duty_date');

        // National holiday is rejected
        Holiday::factory()->create([
            'satker_id' => $satker->id,
            'holiday_date' => '2026-12-25',
            'name' => 'Hari Raya Natal',
            'is_national' => true,
        ]);
        $this->actingAs($admin)->post(route('duty-schedules.store'), $payload('2026-12-25'))
            ->assertSessionHasErrors('duty_date');
        $this->assertSame(0, DutySchedule::withoutGlobalScopes()->count());

        // Monthly holidays are exposed to the page
        $this->actingAs($admin)
            ->get(route('duty-schedules.index', ['month' => '2026-12']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('monthlyHolidays', 1)
                ->where('monthlyHolidays.0.date', '2026-12-25')
                ->where('monthlyHolidays.0.name', 'Hari Raya Natal'),
            );

        // Weekday roster saved, then the weekday is flagged as holiday -> roster removed
        $this->actingAs($admin)->post(route('duty-schedules.store'), $payload('2026-12-16'))
            ->assertSessionHasNoErrors();
        $this->assertSame(3, DutySchedule::withoutGlobalScopes()->whereDate('duty_date', '2026-12-16')->count());

        $this->actingAs($operator)->post(route('duty-schedules.holiday.store', '2026-12-16'))->assertForbidden();

        $this->actingAs($admin)
            ->post(route('duty-schedules.holiday.store', '2026-12-16'), ['name' => 'Cuti Bersama'])
            ->assertSessionHas('success');
        $this->assertDatabaseHas('holidays', [
            'satker_id' => $satker->id,
            'name' => 'Cuti Bersama',
            'is_national' => false,
        ]);
        $this->assertSame(0, DutySchedule::withoutGlobalScopes()->whereDate('duty_date', '2026-12-16')->count());

        $this->actingAs($admin)->post(route('duty-schedules.store'), $payload('2026-12-16'))
            ->assertSessionHasErrors('duty_date');

        // Weekend cannot be flagged nor un-flagged
        $this->actingAs($admin)->post(route('duty-schedules.holiday.store', '2026-12-12'))->assertSessionHas('error');
        $this->actingAs($admin)->delete(route('duty-schedules.holiday.destroy', '2026-12-12'))->assertSessionHas('error');

        // Cancel holiday flags (custom and national) -> become working days again
        $this->actingAs($admin)
            ->delete(route('duty-schedules.holiday.destroy', '2026-12-16'))
            ->assertSessionHas('success');
        $this->actingAs($admin)
            ->delete(route('duty-schedules.holiday.destroy', '2026-12-25'))
            ->assertSessionHas('success');
        $this->assertSame(0, Holiday::withoutGlobalScopes()->where('satker_id', $satker->id)->count());

        $this->actingAs($admin)->post(route('duty-schedules.store'), $payload('2026-12-16'))
            ->assertSessionHasNoErrors();
        $this->actingAs($admin)->post(route('duty-schedules.store'), $payload('2026-12-25'))
            ->assertSessionHasNoErrors();
        $this->assertSame(6, DutySchedule::withoutGlobalScopes()->count());
    }

    public function test_weekday_0745_scheduler_is_registered_and_notifies_only_on_weekdays(): void
    {
        // Verify Laravel Scheduler registers weekday every-minute Asia/Makassar cron
        $events = app(Schedule::class)->events();
        $dutyEvent = collect($events)->first(
            fn ($event): bool => str_contains((string) $event->command, 'mayura:notify-duty-roster'),
        );

        $this->assertNotNull($dutyEvent);
        $this->assertSame('* * * * 1-5', $dutyEvent->expression);
        $this->assertSame('Asia/Makassar', $dutyEvent->timezone);

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $u1 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'phone_wa' => '081100001111']);
        $u2 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'phone_wa' => '081100002222']);
        $u3 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'phone_wa' => '081100003333']);

        /** @var DutyScheduleService $service */
        $service = app(DutyScheduleService::class);

        // Monday (weekday): 2026-12-14
        $service->saveDayRoster($satker, '2026-12-14', $u1->id, $u2->id, $u3->id, null, $admin);
        // Saturday (weekend): 2026-12-12
        $service->saveDayRoster($satker, '2026-12-12', $u1->id, $u2->id, $u3->id, null, $admin);

        // Running on weekend without --force skips notifications
        $this->artisan('mayura:notify-duty-roster', ['--date' => '2026-12-12'])
            ->assertSuccessful();
        $this->assertSame(0, WaNotificationLog::withoutGlobalScopes()->count());

        // Running on weekday sends 3 WhatsApp notifications
        $this->artisan('mayura:notify-duty-roster', ['--date' => '2026-12-14'])
            ->assertSuccessful();
        $this->assertSame(
            3,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::JADWAL_JAGA->value)
                ->count(),
        );

        // Running again on the same weekday without --force avoids duplicate sends
        $this->artisan('mayura:notify-duty-roster', ['--date' => '2026-12-14'])
            ->assertSuccessful();
        $this->assertSame(3, WaNotificationLog::withoutGlobalScopes()->count());
    }

    public function test_admin_can_configure_duty_reminder_time_and_scheduled_command_respects_it(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $u1 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'phone_wa' => '081100004444']);
        $u2 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'phone_wa' => '081100005555']);
        $u3 = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'phone_wa' => '081100006666']);

        // Operator cannot change reminder time
        $this->actingAs($operator)
            ->patch(route('duty-schedules.reminder-time.update'), ['duty_reminder_time' => '08:15'])
            ->assertForbidden();

        // Invalid time format is rejected
        $this->actingAs($admin)
            ->patch(route('duty-schedules.reminder-time.update'), ['duty_reminder_time' => '25:99'])
            ->assertSessionHasErrors('duty_reminder_time');

        // Admin updates reminder time to 08:15 WITA
        $this->actingAs($admin)
            ->patch(route('duty-schedules.reminder-time.update'), ['duty_reminder_time' => '08:15'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame('08:15', $satker->fresh()->duty_reminder_time);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'UPDATE_DUTY_REMINDER_TIME',
            'entity_name' => 'satkers',
            'entity_id' => $satker->id,
        ]);

        // Index page exposes the updated dutyReminderTime
        $this->actingAs($admin)
            ->get(route('duty-schedules.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('duty-schedules/index')
                ->where('dutyReminderTime', '08:15'),
            );

        /** @var DutyScheduleService $service */
        $service = app(DutyScheduleService::class);
        $service->saveDayRoster($satker, '2026-12-14', $u1->id, $u2->id, $u3->id, null, $admin);

        // Before configured reminder time (08:14 WITA): scheduled command skips sending
        $this->travelTo(Carbon::parse('2026-12-14 08:14:00', DutyScheduleService::DEFAULT_TIMEZONE));
        $this->artisan('mayura:notify-duty-roster')->assertSuccessful();
        $this->assertSame(0, WaNotificationLog::withoutGlobalScopes()->count());

        // At/after configured reminder time (08:16 WITA): scheduled command sends 3 reminders
        $this->travelTo(Carbon::parse('2026-12-14 08:16:00', DutyScheduleService::DEFAULT_TIMEZONE));
        $this->artisan('mayura:notify-duty-roster')->assertSuccessful();
        $this->assertSame(3, WaNotificationLog::withoutGlobalScopes()->count());

        // Next minute (08:17 WITA): does not duplicate already-notified officers
        $this->travelTo(Carbon::parse('2026-12-14 08:17:00', DutyScheduleService::DEFAULT_TIMEZONE));
        $this->artisan('mayura:notify-duty-roster')->assertSuccessful();
        $this->assertSame(3, WaNotificationLog::withoutGlobalScopes()->count());
    }
}
