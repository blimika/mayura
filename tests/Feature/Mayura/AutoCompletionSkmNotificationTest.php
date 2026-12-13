<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\FeedbackReminderMail;
use App\Mail\ServiceRequestStatusUpdatedMail;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AutoCompletionSkmNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_completing_walk_in_visit_automatically_sends_thank_you_and_skm_notification(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Siti Rahma',
            'phone_wa' => '081234560101',
            'email' => 'siti@example.id',
        ]);
        $serviceType = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        $visit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::MENUNGGU,
        ]);

        // Transitioning to DILAYANI must NOT send SKM notification
        $this->actingAs($operator)
            ->patch(route('visits.update-status', $visit), ['status' => VisitStatusEnum::DILAYANI->value])
            ->assertRedirect();

        $this->assertSame(
            0,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::PENGINGAT_SURVEI)
                ->count(),
        );
        Mail::assertNothingSent();

        // Transitioning to SELESAI automatically sends WA + Email thank-you & SKM link
        $this->actingAs($operator)
            ->patch(route('visits.update-status', $visit), ['status' => VisitStatusEnum::SELESAI->value])
            ->assertRedirect()
            ->assertSessionHas('success');

        $visit->refresh();
        $this->assertSame(VisitStatusEnum::SELESAI, $visit->status);
        $this->assertNotNull($visit->feedback_reminded_at);

        $expectedSurveyUrl = route('public.feedback.create', [
            'satker' => $satker->slug,
            'visit' => $visit->visit_code,
        ]);

        $waLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::PENGINGAT_SURVEI)
            ->firstOrFail();

        $this->assertSame('081234560101', $waLog->recipient_phone);
        $this->assertSame(WaLogStatusEnum::SENT, $waLog->status);
        $this->assertStringContainsString('Terima kasih', $waLog->message_body);
        $this->assertStringContainsString($visit->visit_code, $waLog->message_body);
        $this->assertStringContainsString($expectedSurveyUrl, $waLog->message_body);

        Mail::assertSent(FeedbackReminderMail::class, function (FeedbackReminderMail $mail) use ($visit, $expectedSurveyUrl): bool {
            $html = $mail->render();

            return $mail->hasTo('siti@example.id')
                && str_contains($mail->envelope()->subject, $visit->visit_code)
                && str_contains($html, $expectedSurveyUrl)
                && str_contains($html, 'Isi Survei Kepuasan Masyarakat');
        });
    }

    public function test_completing_service_request_automatically_sends_thank_you_and_skm_notification(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Lalu Pratama',
            'phone_wa' => '081234560202',
            'email' => 'lalu@example.id',
        ]);
        $serviceType = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Permintaan Data Mikro',
        ]);

        $ticket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'subject' => 'Data Susenas 2025',
            'current_status' => RequestStatusEnum::DIPROSES,
        ]);

        // Intermediate status does NOT trigger SKM notification
        $this->actingAs($admin)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::MENUNGGU_PERSETUJUAN->value,
                'public_note' => 'Menunggu persetujuan pimpinan.',
            ])
            ->assertRedirect();

        $this->assertSame(
            0,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::PENGINGAT_SURVEI)
                ->count(),
        );
        Mail::assertNotSent(FeedbackReminderMail::class);

        // Completing the ticket sends UPDATE_STATUS AND automatic PENGINGAT_SURVEI (WA + Email)
        $this->actingAs($admin)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::SELESAI->value,
                'public_note' => 'Data telah selesai diolah dan siap diunduh.',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $expectedSurveyUrl = route('public.feedback.create', [
            'satker' => $satker->slug,
            'ticket' => $ticket->ticket_number,
        ]);

        $skmWaLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::PENGINGAT_SURVEI)
            ->firstOrFail();

        $this->assertSame('081234560202', $skmWaLog->recipient_phone);
        $this->assertSame(WaLogStatusEnum::SENT, $skmWaLog->status);
        $this->assertStringContainsString('Terima kasih', $skmWaLog->message_body);
        $this->assertStringContainsString($ticket->ticket_number, $skmWaLog->message_body);
        $this->assertStringContainsString($expectedSurveyUrl, $skmWaLog->message_body);

        Mail::assertSent(ServiceRequestStatusUpdatedMail::class, 2);
        Mail::assertSent(FeedbackReminderMail::class, function (FeedbackReminderMail $mail) use ($ticket, $expectedSurveyUrl): bool {
            $html = $mail->render();

            return $mail->hasTo('lalu@example.id')
                && str_contains($mail->envelope()->subject, $ticket->ticket_number)
                && str_contains($html, $ticket->ticket_number)
                && str_contains($html, 'Data Susenas 2025')
                && str_contains($html, $expectedSurveyUrl);
        });
    }

    public function test_escalating_visit_to_ticket_does_not_send_skm_until_ticket_is_completed(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $pstUnit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'unit_id' => $pstUnit->id,
        ]);
        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'phone_wa' => '081234560303',
            'email' => 'eskalasi@example.id',
        ]);
        $serviceType = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Rekomendasi Statistik',
        ]);

        $visit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'visit_category' => VisitCategoryEnum::PST,
            'status' => VisitStatusEnum::DILAYANI,
        ]);

        // Escalate -> should NOT send SKM yet
        $this->actingAs($operator)
            ->post(route('visits.escalate', $visit), [
                'subject' => 'Rekomendasi Kegiatan Statistik',
                'description' => 'Butuh review metadata.',
            ])
            ->assertRedirect();

        $this->assertSame(
            0,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::PENGINGAT_SURVEI)
                ->count(),
        );
        Mail::assertNotSent(FeedbackReminderMail::class);
    }

    public function test_completing_event_automatically_notifies_attended_invitees_once(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'FGD Data Sektoral',
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $attendedVisitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Peserta Hadir',
            'phone_wa' => '081234560404',
            'email' => 'hadir@example.id',
        ]);
        $attendedInvitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'visitor_id' => $attendedVisitor->id,
            'invitee_name' => 'Peserta Hadir',
            'invitee_phone_wa' => '081234560404',
            'invitee_email' => 'hadir@example.id',
            'checkin_status' => CheckinStatusEnum::HADIR,
            'checkin_at' => now(),
        ]);
        $attendedVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $attendedVisitor->id,
            'visit_category' => VisitCategoryEnum::UNDANGAN,
            'invitation_id' => $attendedInvitation->id,
            'status' => VisitStatusEnum::SELESAI,
            'checkout_at' => now(),
            'feedback_reminded_at' => null,
        ]);

        // Unattended invitee (BELUM_HADIR) should NOT be notified
        Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invitee_name' => 'Peserta Tidak Hadir',
            'invitee_phone_wa' => '081234560505',
            'invitee_email' => 'absen@example.id',
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        $this->actingAs($operator)
            ->post(route('events.complete', $event), [])
            ->assertRedirect();

        $attendedVisit->refresh();
        $this->assertNotNull($attendedVisit->feedback_reminded_at);

        $this->assertSame(
            1,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::PENGINGAT_SURVEI)
                ->where('recipient_phone', '081234560404')
                ->count(),
        );
        Mail::assertSent(FeedbackReminderMail::class, 1);
        Mail::assertSent(FeedbackReminderMail::class, fn (FeedbackReminderMail $mail): bool => $mail->hasTo('hadir@example.id'));

        // Calling complete again on an already COMPLETED event must NOT send duplicate notifications
        $this->actingAs($operator)
            ->post(route('events.complete', $event), [])
            ->assertRedirect();

        $this->assertSame(
            1,
            WaNotificationLog::withoutGlobalScopes()
                ->where('template_type', WaTemplateTypeEnum::PENGINGAT_SURVEI)
                ->count(),
        );
        Mail::assertSent(FeedbackReminderMail::class, 1);
    }

    public function test_completing_visit_without_contact_channels_still_succeeds_gracefully(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'phone_wa' => '',
            'email' => null,
        ]);
        $visit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'status' => VisitStatusEnum::MENUNGGU,
        ]);

        $this->actingAs($operator)
            ->patch(route('visits.update-status', $visit), ['status' => VisitStatusEnum::SELESAI->value])
            ->assertRedirect();

        $visit->refresh();
        $this->assertSame(VisitStatusEnum::SELESAI, $visit->status);
        $this->assertNull($visit->feedback_reminded_at);
        $this->assertSame(0, WaNotificationLog::withoutGlobalScopes()->count());
        Mail::assertNothingSent();
    }
}
