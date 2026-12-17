<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventInvitationModeEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Models\Event;
use App\Models\EventRequirement;
use App\Models\Feedback;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EventSelfCheckinAndEditTest extends TestCase
{
    use RefreshDatabase;

    private const TINY_PNG_DATA_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_event_show_exposes_self_checkin_urls_and_edit_options(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $unit = Unit::factory()->create(['satker_id' => $satker->id, 'is_active' => true]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'unit_id' => $unit->id,
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $this->actingAs($operator)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->where('event.self_checkin_url', route('public.event-checkin.show', ['eventCode' => $event->event_code]))
                ->where('event.self_checkin_qr_url', route('public.event-checkin.qr', ['eventCode' => $event->event_code]))
                ->has('statuses', 4)
                ->has('units', 1),
            );
    }

    public function test_event_update_from_detail_page_preserves_existing_requirements(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'Judul Lama',
            'location' => 'Ruang Lama',
            'status' => EventStatusEnum::ACTIVE,
            'requires_signature' => true,
            'created_by' => $operator->id,
        ]);

        EventRequirement::query()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'title' => 'KAK Kegiatan',
            'category' => 'KAK',
            'stage' => 'PRE_EVENT',
            'is_required' => true,
        ]);

        $this->actingAs($operator)
            ->from(route('events.show', $event))
            ->put(route('events.update', $event), [
                'title' => 'Judul Baru Kegiatan',
                'description' => 'Deskripsi diperbarui',
                'event_date' => $event->event_date->format('Y-m-d'),
                'start_time' => '08:30',
                'end_time' => '11:30',
                'location' => 'Aula Utama Lt. 3',
                'status' => EventStatusEnum::ACTIVE->value,
                'invitation_mode' => EventInvitationModeEnum::DIRECT->value,
                'requires_signature' => false,
            ])
            ->assertRedirect(route('events.show', $event));

        $event->refresh();
        $this->assertSame('Judul Baru Kegiatan', $event->title);
        $this->assertSame('Aula Utama Lt. 3', $event->location);
        $this->assertFalse($event->requires_signature);
        $this->assertSame(1, $event->requirements()->count());
    }

    public function test_public_self_checkin_requires_visitor_signature_and_saves_drawn_signature(): void
    {
        Storage::fake('local');

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'Sosialisasi Sensus Ekonomi 2026',
            'status' => EventStatusEnum::ACTIVE,
            'requires_signature' => true,
            'created_by' => $operator->id,
        ]);

        $invitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invitee_name' => 'Budi Santoso',
            'invitee_institution' => 'Bappeda Kota Mataram',
            'invitee_phone_wa' => '081234567890',
            'invite_code' => 'MTR-8K2P',
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        // Public page loads without authentication
        $this->get(route('public.event-checkin.show', ['eventCode' => $event->event_code]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/event-checkin')
                ->where('event.event_code', $event->event_code)
                ->where('event.is_open', true)
                ->where('event.requires_signature', true),
            );

        // Step 1: Submit self-check-in using lowercase reservation code (trimmed & uppercased)
        $response = $this->post(route('public.event-checkin.store', ['eventCode' => $event->event_code]), [
            'code' => ' mtr-8k2p ',
        ]);

        $response->assertRedirect(route('public.event-checkin.show', ['eventCode' => $event->event_code]));
        $response->assertSessionHas('checkinResult.outcome', 'VERIFIED');
        $response->assertSessionHas('checkinResult.needs_signature', true);
        $response->assertSessionHas('checkinResult.signature_token', $invitation->qr_token);

        $invitation->refresh();
        $this->assertSame(CheckinStatusEnum::HADIR, $invitation->checkin_status);
        $this->assertNotNull($invitation->checkin_at);
        $this->assertNull($invitation->verified_by);
        // Signature must NOT be auto-generated; visitor must draw it themselves
        $this->assertFalse($invitation->hasSignature());
        $this->assertNull($invitation->signed_at);

        // Corresponding UNDANGAN visit is created
        $visit = Visit::withoutGlobalScopes()->where('invitation_id', $invitation->id)->first();
        $this->assertNotNull($visit);
        $this->assertSame(VisitCategoryEnum::UNDANGAN, $visit->visit_category);
        $this->assertNull($visit->handled_by);

        // If visitor re-submits code before signing, they are still prompted to sign
        $this->post(route('public.event-checkin.store', ['eventCode' => $event->event_code]), [
            'code' => 'MTR-8K2P',
        ])
            ->assertRedirect(route('public.event-checkin.show', ['eventCode' => $event->event_code]))
            ->assertSessionHas('checkinResult.outcome', 'ALREADY_CHECKED_IN')
            ->assertSessionHas('checkinResult.needs_signature', true)
            ->assertSessionHas('checkinResult.signature_token', $invitation->qr_token);

        // Step 2: Visitor draws & submits their signature on their gadget
        $signResponse = $this->post(route('public.event-checkin.signature', ['eventCode' => $event->event_code]), [
            'token' => $invitation->qr_token,
            'signature_data' => self::TINY_PNG_DATA_URI,
        ]);

        $signResponse->assertRedirect(route('public.event-checkin.show', ['eventCode' => $event->event_code]));
        $signResponse->assertSessionHas('checkinResult.outcome', 'SIGNED');
        $signResponse->assertSessionHas('checkinResult.needs_signature', false);

        $invitation->refresh();
        $this->assertTrue($invitation->hasSignature());
        $this->assertNotNull($invitation->signed_at);
        Storage::disk('local')->assertExists((string) $invitation->signature_path);
        $pngBinary = Storage::disk('local')->get((string) $invitation->signature_path);
        $this->assertIsString($pngBinary);
        $this->assertStringStartsWith("\x89PNG", $pngBinary);

        // Subsequent check-in attempt shows ALREADY_CHECKED_IN with needs_signature = false
        $this->post(route('public.event-checkin.store', ['eventCode' => $event->event_code]), [
            'code' => 'MTR-8K2P',
        ])
            ->assertRedirect(route('public.event-checkin.show', ['eventCode' => $event->event_code]))
            ->assertSessionHas('checkinResult.outcome', 'ALREADY_CHECKED_IN')
            ->assertSessionHas('checkinResult.needs_signature', false);
    }

    public function test_public_self_checkin_skips_signature_when_not_required(): void
    {
        Storage::fake('local');

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'status' => EventStatusEnum::ACTIVE,
            'requires_signature' => false,
            'created_by' => $operator->id,
        ]);

        $invitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invite_code' => 'MTR-9Z4W',
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        $this->post(route('public.event-checkin.store', ['eventCode' => $event->event_code]), [
            'code' => 'MTR-9Z4W',
        ])
            ->assertRedirect(route('public.event-checkin.show', ['eventCode' => $event->event_code]))
            ->assertSessionHas('checkinResult.outcome', 'VERIFIED')
            ->assertSessionHas('checkinResult.needs_signature', false);

        $invitation->refresh();
        $this->assertSame(CheckinStatusEnum::HADIR, $invitation->checkin_status);
        $this->assertFalse($invitation->hasSignature());
        $this->assertNull($invitation->signed_at);
    }

    public function test_public_self_checkin_rejects_wrong_event_unknown_code_and_inactive_event(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $eventA = Event::factory()->create([
            'satker_id' => $satker->id,
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);
        $eventB = Event::factory()->create([
            'satker_id' => $satker->id,
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);
        $closedEvent = Event::factory()->create([
            'satker_id' => $satker->id,
            'status' => EventStatusEnum::COMPLETED,
            'created_by' => $operator->id,
        ]);

        $invitationB = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $eventB->id,
            'invite_code' => 'MTR-7B2C',
        ]);

        // Wrong event
        $this->post(route('public.event-checkin.store', ['eventCode' => $eventA->event_code]), [
            'code' => $invitationB->invite_code,
        ])->assertSessionHas('checkinResult.outcome', 'WRONG_EVENT');

        // Unknown code
        $this->post(route('public.event-checkin.store', ['eventCode' => $eventA->event_code]), [
            'code' => 'MTR-XXXX',
        ])->assertSessionHas('checkinResult.outcome', 'NOT_FOUND');

        // Inactive event
        $this->post(route('public.event-checkin.store', ['eventCode' => $closedEvent->event_code]), [
            'code' => $invitationB->invite_code,
        ])->assertSessionHas('checkinResult.outcome', 'EVENT_INACTIVE');
    }

    public function test_public_self_checkin_qr_endpoint_renders_svg_and_png(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $this->get(route('public.event-checkin.qr', ['eventCode' => $event->event_code]))
            ->assertOk()
            ->assertHeader('Content-Type', 'image/svg+xml');

        $this->get(route('public.event-checkin.qr', ['eventCode' => $event->event_code, 'format' => 'png', 'download' => 1]))
            ->assertOk()
            ->assertHeader('Content-Type', 'image/png');
    }

    public function test_invitation_visits_shows_feedback_status_filters_and_allows_reminding_pending_completed_event(): void
    {
        Mail::fake();
        Http::fake(['*' => Http::response(['status' => true], 200)]);

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'wa_gateway_url' => 'https://wa.example.test/send',
            'wa_gateway_api_key' => 'test-token',
        ]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $completedEvent = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'Rakor Evaluasi Selesai',
            'status' => EventStatusEnum::COMPLETED,
            'created_by' => $operator->id,
        ]);

        $activeEvent = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'Sosialisasi Masih Aktif',
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $visitorSubmitted = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Peserta Sudah SKM',
            'phone_wa' => '081234560011',
        ]);
        $invSubmitted = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $completedEvent->id,
            'visitor_id' => $visitorSubmitted->id,
            'invitee_name' => $visitorSubmitted->full_name,
            'invitee_phone_wa' => $visitorSubmitted->phone_wa,
            'checkin_status' => CheckinStatusEnum::HADIR,
            'checkin_at' => now()->subHour(),
        ]);
        $visitSubmitted = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitorSubmitted->id,
            'visit_category' => VisitCategoryEnum::UNDANGAN,
            'invitation_id' => $invSubmitted->id,
            'status' => VisitStatusEnum::SELESAI,
            'checkin_at' => now()->subHour(),
        ]);
        Feedback::query()->create([
            'satker_id' => $satker->id,
            'visit_id' => $visitSubmitted->id,
            'visitor_id' => $visitorSubmitted->id,
            'rating' => 5,
            'comment' => 'Kegiatan sangat bermanfaat',
        ]);

        $visitorPending = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Peserta Belum SKM',
            'phone_wa' => '081234560022',
            'email' => 'belum@example.test',
        ]);
        $invPending = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $completedEvent->id,
            'visitor_id' => $visitorPending->id,
            'invitee_name' => $visitorPending->full_name,
            'invitee_phone_wa' => $visitorPending->phone_wa,
            'checkin_status' => CheckinStatusEnum::HADIR,
            'checkin_at' => now()->subMinutes(30),
        ]);
        $visitPending = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitorPending->id,
            'visit_category' => VisitCategoryEnum::UNDANGAN,
            'invitation_id' => $invPending->id,
            'status' => VisitStatusEnum::SELESAI,
            'checkin_at' => now()->subMinutes(30),
        ]);

        $visitorActive = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Peserta Event Aktif',
            'phone_wa' => '081234560033',
        ]);
        $invActive = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $activeEvent->id,
            'visitor_id' => $visitorActive->id,
            'invitee_name' => $visitorActive->full_name,
            'invitee_phone_wa' => $visitorActive->phone_wa,
            'checkin_status' => CheckinStatusEnum::HADIR,
            'checkin_at' => now()->subMinutes(10),
        ]);
        Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitorActive->id,
            'visit_category' => VisitCategoryEnum::UNDANGAN,
            'invitation_id' => $invActive->id,
            'status' => VisitStatusEnum::SELESAI,
            'checkin_at' => now()->subMinutes(10),
        ]);

        // Overview stats & full listing
        $this->actingAs($operator)
            ->get(route('events.invitation-visits'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/invitation-visits')
                ->where('stats.total', 3)
                ->where('stats.feedbackSubmitted', 1)
                ->where('stats.feedbackPending', 1)
                ->has('visits.data', 3),
            );

        // Filter: SUBMITTED
        $this->actingAs($operator)
            ->get(route('events.invitation-visits', ['feedback_status' => 'SUBMITTED']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('visits.data', 1)
                ->where('visits.data.0.id', $visitSubmitted->id)
                ->where('visits.data.0.has_feedback', true)
                ->where('visits.data.0.feedback.rating', 5)
                ->where('visits.data.0.event.status', EventStatusEnum::COMPLETED->value),
            );

        // Filter: PENDING_COMPLETED
        $this->actingAs($operator)
            ->get(route('events.invitation-visits', ['feedback_status' => 'PENDING_COMPLETED']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('visits.data', 1)
                ->where('visits.data.0.id', $visitPending->id)
                ->where('visits.data.0.has_feedback', false)
                ->where('visits.data.0.event.status', EventStatusEnum::COMPLETED->value),
            );

        // Remind pending visitor on completed event
        $this->actingAs($operator)
            ->from(route('events.invitation-visits'))
            ->post(route('visits.remind-feedback', $visitPending))
            ->assertRedirect(route('events.invitation-visits'))
            ->assertSessionHas('success');

        $visitPending->refresh();
        $this->assertNotNull($visitPending->feedback_reminded_at);
    }
}
