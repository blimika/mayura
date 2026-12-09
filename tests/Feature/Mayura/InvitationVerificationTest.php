<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitCategoryEnum;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InvitationVerificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_verification_via_qr_token_and_invite_code_checks_in_upserts_visitor_and_creates_visit(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $unit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'SOSIAL']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'unit_id' => $unit->id,
            'created_by' => $operator->id,
        ]);

        $invQr = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invitee_name' => 'Tamu QR',
            'invitee_institution' => 'Dinas Pendidikan',
            'invitee_phone_wa' => '081234560001',
            'invite_code' => 'MAT-8492',
            'qr_token' => str_repeat('a', 40),
        ]);

        $invCode = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invitee_name' => 'Tamu Kode WA',
            'invitee_institution' => 'BPS NTB',
            'invitee_phone_wa' => '081234560002',
            'invite_code' => 'MAT-7329',
            'qr_token' => str_repeat('b', 40),
        ]);

        // Verify via 40-char qr_token
        $this->actingAs($operator)
            ->postJson(route('invitations.verify.store'), [
                'code' => $invQr->qr_token,
            ])
            ->assertOk()
            ->assertJsonPath('outcome', 'VERIFIED')
            ->assertJsonPath('invitation.invite_code', 'MAT-8492');

        $invQr->refresh();
        $this->assertSame(CheckinStatusEnum::HADIR, $invQr->checkin_status);
        $this->assertSame($operator->id, $invQr->verified_by);
        $this->assertNotNull($invQr->visitor_id);

        $visitor1 = Visitor::withoutGlobalScopes()->findOrFail($invQr->visitor_id);
        $this->assertSame('081234560001', $visitor1->phone_wa);

        $visit1 = Visit::withoutGlobalScopes()->where('invitation_id', $invQr->id)->firstOrFail();
        $this->assertSame(VisitCategoryEnum::UNDANGAN, $visit1->visit_category);
        $this->assertSame($unit->id, $visit1->target_unit_id);

        // Verify via case-insensitive short invite_code
        $this->actingAs($operator)
            ->postJson(route('invitations.verify.store'), [
                'code' => 'mat-7329',
            ])
            ->assertOk()
            ->assertJsonPath('outcome', 'VERIFIED')
            ->assertJsonPath('invitation.invitee_name', 'Tamu Kode WA');

        $this->assertSame(2, Visit::withoutGlobalScopes()->where('visit_category', VisitCategoryEnum::UNDANGAN->value)->count());
    }

    public function test_double_checkin_is_rejected_with_previous_checkin_details(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $firstOfficer = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Petugas Satu',
        ]);
        $secondOfficer = User::factory()->withRole(RoleEnum::ADMIN)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Petugas Dua',
        ]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $firstOfficer->id,
        ]);

        $invitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invite_code' => 'MAT-9988',
            'qr_token' => str_repeat('c', 40),
        ]);

        // First check-in succeeds
        $this->actingAs($firstOfficer)
            ->postJson(route('invitations.verify.store'), ['code' => 'MAT-9988'])
            ->assertOk();

        // Second check-in via QR token is blocked (409) and reports first officer
        $this->actingAs($secondOfficer)
            ->postJson(route('invitations.verify.store'), ['code' => $invitation->qr_token])
            ->assertStatus(409)
            ->assertJsonPath('outcome', 'ALREADY_CHECKED_IN')
            ->assertJsonPath('previous_checkin.verified_by', 'Petugas Satu');

        $this->assertSame(1, Visit::withoutGlobalScopes()->where('invitation_id', $invitation->id)->count());
    }

    public function test_strict_validation_checks_satker_event_status_and_non_today_date_warning(): void
    {
        $satkerA = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $satkerB = Satker::factory()->create(['code' => '5201', 'slug' => 'lobar']);

        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satkerA->id]);
        $viewerA = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satkerA->id]);

        // Cross-satker invitation owned by Satker B
        $eventB = Event::factory()->create([
            'satker_id' => $satkerB->id,
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operatorA->id,
        ]);
        $invB = Invitation::factory()->create([
            'satker_id' => $satkerB->id,
            'event_id' => $eventB->id,
            'invite_code' => 'LOB-1111',
        ]);

        // Viewer cannot access verification page
        $this->actingAs($viewerA)->get(route('invitations.verify'))->assertForbidden();

        $this->actingAs($operatorA)
            ->postJson(route('invitations.verify.store'), ['code' => 'LOB-1111'])
            ->assertForbidden()
            ->assertJsonPath('outcome', 'WRONG_SATKER');

        // Draft/inactive event is rejected
        $draftEventA = Event::factory()->create([
            'satker_id' => $satkerA->id,
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::DRAFT,
            'created_by' => $operatorA->id,
        ]);
        $invDraft = Invitation::factory()->create([
            'satker_id' => $satkerA->id,
            'event_id' => $draftEventA->id,
            'invite_code' => 'MAT-2222',
        ]);

        $this->actingAs($operatorA)
            ->postJson(route('invitations.verify.store'), ['code' => 'MAT-2222'])
            ->assertStatus(422)
            ->assertJsonPath('outcome', 'EVENT_INACTIVE');

        // Non-today ACTIVE event triggers DATE_WARNING unless confirmed
        $tomorrowEventA = Event::factory()->create([
            'satker_id' => $satkerA->id,
            'event_date' => now()->addDay()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operatorA->id,
        ]);
        $invTomorrow = Invitation::factory()->create([
            'satker_id' => $satkerA->id,
            'event_id' => $tomorrowEventA->id,
            'invite_code' => 'MAT-3333',
        ]);

        $this->actingAs($operatorA)
            ->postJson(route('invitations.verify.store'), ['code' => 'MAT-3333'])
            ->assertStatus(422)
            ->assertJsonPath('outcome', 'DATE_WARNING')
            ->assertJsonPath('requires_confirmation', true);

        // Confirmed check-in succeeds
        $this->actingAs($operatorA)
            ->postJson(route('invitations.verify.store'), [
                'code' => 'MAT-3333',
                'confirm_different_date' => true,
            ])
            ->assertOk()
            ->assertJsonPath('outcome', 'VERIFIED');
    }
}
