<?php

namespace Tests\Feature\Mayura;

use App\Enums\EducationEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\EventInvitationMail;
use App\Mail\FeedbackReminderMail;
use App\Mail\ServiceRequestCreatedMail;
use App\Mail\ServiceRequestStatusUpdatedMail;
use App\Mail\VisitConfirmationMail;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\MessageTemplate;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class MessageTemplateTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_admin_can_view_update_and_reset_custom_wa_and_email_templates_with_rbac(): void
    {
        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
            'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
            'wa_gateway_api_key' => 'secret-key',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        // Non-admins are forbidden
        $this->actingAs($operator)->get(route('message-templates.index'))->assertForbidden();
        $this->actingAs($viewer)->get(route('message-templates.index'))->assertForbidden();

        // Admin views template page (10 WA + 6 Email = 16 templates)
        $this->actingAs($admin)
            ->get(route('message-templates.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('message-templates/index')
                ->where('satker.code', '5271')
                ->has('templates', 16),
            );

        // Customize WhatsApp UNDANGAN template
        $customWaBody = 'Halo {{invitee_name}}! Undangan KHUSUS untuk acara {{event_title}} di {{event_location}}. Kode: {{invite_code}}.';
        $this->actingAs($admin)
            ->put(route('message-templates.update', [
                'channel' => 'whatsapp',
                'templateKey' => WaTemplateTypeEnum::UNDANGAN->value,
            ]), [
                'body' => $customWaBody,
            ])
            ->assertRedirect(route('message-templates.index'));

        // Customize Email UNDANGAN template (subject + body)
        $customEmailSubject = 'UNDANGAN VIP {{satker_code}} - {{event_title}}';
        $customEmailBody = 'Kepada Yth. {{invitee_name}}, mohon hadir tepat waktu dengan kode {{invite_code}}.';
        $this->actingAs($admin)
            ->put(route('message-templates.update', [
                'channel' => 'email',
                'templateKey' => WaTemplateTypeEnum::UNDANGAN->value,
            ]), [
                'subject' => $customEmailSubject,
                'body' => $customEmailBody,
            ])
            ->assertRedirect(route('message-templates.index'));

        $this->assertDatabaseHas('message_templates', [
            'satker_id' => $satker->id,
            'channel' => 'whatsapp',
            'template_key' => 'UNDANGAN',
            'body' => $customWaBody,
        ]);
        $this->assertDatabaseHas('message_templates', [
            'satker_id' => $satker->id,
            'channel' => 'email',
            'template_key' => 'UNDANGAN',
            'subject' => $customEmailSubject,
            'body' => $customEmailBody,
        ]);

        // Verify sending invitation actually uses BOTH custom WA and custom Email templates
        Storage::fake('local');
        Mail::fake();
        Http::fake(['https://simawa.statsntb.id/*' => Http::response(['success' => true], 200)]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'Rakor Statistik Sektoral',
            'location' => 'Aula Utama Mataram',
            'created_by' => $admin->id,
        ]);
        $invitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invitee_name' => 'Ahmad Fauzi',
            'invitee_phone_wa' => '081234569999',
            'invitee_email' => 'ahmad@example.go.id',
            'invite_code' => 'MAT-9Z88',
        ]);

        $this->actingAs($admin)
            ->post(route('invitations.queue-wa', $invitation))
            ->assertRedirect();

        $waLog = WaNotificationLog::withoutGlobalScopes()
            ->where('recipient_phone', '081234569999')
            ->latest('id')
            ->firstOrFail();

        $this->assertSame(
            'Halo Ahmad Fauzi! Undangan KHUSUS untuk acara Rakor Statistik Sektoral di Aula Utama Mataram. Kode: MAT-9Z88.',
            $waLog->message_body,
        );

        Mail::assertSent(EventInvitationMail::class, function (EventInvitationMail $mail): bool {
            return $mail->hasTo('ahmad@example.go.id')
                && $mail->envelope()->subject === 'UNDANGAN VIP 5271 - Rakor Statistik Sektoral'
                && str_contains($mail->renderedBody, 'Kepada Yth. Ahmad Fauzi, mohon hadir tepat waktu dengan kode MAT-9Z88.');
        });

        // Reset WA template back to default
        $this->actingAs($admin)
            ->delete(route('message-templates.reset', [
                'channel' => 'whatsapp',
                'templateKey' => WaTemplateTypeEnum::UNDANGAN->value,
            ]))
            ->assertRedirect(route('message-templates.index'));

        $this->assertFalse(
            MessageTemplate::withoutGlobalScopes()
                ->where('satker_id', $satker->id)
                ->where('channel', 'whatsapp')
                ->where('template_key', 'UNDANGAN')
                ->exists(),
        );
    }

    public function test_custom_email_and_wa_templates_apply_to_lobby_visits_and_online_requests(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'name' => 'BPS Kota Mataram',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $pstService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
            'sla_days' => 3,
        ]);

        // Customize WA & Email templates for KUNJUNGAN_BARU, TIKET_BARU, UPDATE_STATUS, PENGINGAT_SURVEI
        $this->actingAs($admin)
            ->put(route('message-templates.update', ['channel' => 'whatsapp', 'templateKey' => WaTemplateTypeEnum::KUNJUNGAN_BARU->value]), [
                'body' => 'WA LOBI {{visitor_name}} antrian {{queue_number}} ({{visit_code}}).',
            ])
            ->assertRedirect(route('message-templates.index'));

        $this->actingAs($admin)
            ->put(route('message-templates.update', ['channel' => 'email', 'templateKey' => WaTemplateTypeEnum::KUNJUNGAN_BARU->value]), [
                'subject' => 'Kunjungan Langsung Custom {{queue_number}}',
                'body' => 'Halo {{visitor_name}}, antrian Anda {{queue_number}} untuk {{service_name}}.',
            ])
            ->assertRedirect(route('message-templates.index'));

        $this->actingAs($admin)
            ->put(route('message-templates.update', ['channel' => 'email', 'templateKey' => WaTemplateTypeEnum::TIKET_BARU->value]), [
                'subject' => 'Tiket Custom {{ticket_number}}',
                'body' => 'Tiket {{ticket_number}} PIN {{tracking_pin}} diterima untuk {{visitor_name}}.',
            ])
            ->assertRedirect(route('message-templates.index'));

        $this->actingAs($admin)
            ->put(route('message-templates.update', ['channel' => 'email', 'templateKey' => WaTemplateTypeEnum::UPDATE_STATUS->value]), [
                'subject' => 'Status Baru {{ticket_number}}: {{status_label}}',
                'body' => 'Halo {{visitor_name}}, status kini {{status_label}}. {{public_note}}',
            ])
            ->assertRedirect(route('message-templates.index'));

        $this->actingAs($admin)
            ->put(route('message-templates.update', ['channel' => 'email', 'templateKey' => WaTemplateTypeEnum::PENGINGAT_SURVEI->value]), [
                'subject' => 'Survei SKM Custom {{visit_code}}',
                'body' => 'Mohon nilai layanan {{service_name}} melalui {{survey_url}}.',
            ])
            ->assertRedirect(route('message-templates.index'));

        // 1. Submit lobby visit WITH email -> sends both custom WA and custom Email
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234561111',
            'full_name' => 'Nadia Putri',
            'email' => 'nadia@example.id',
            'gender' => 'P',
            'education' => EducationEnum::SARJANA->value,
            'occupation' => OccupationEnum::ASN->value,
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Konsultasi data inflasi.',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $visit = Visit::withoutGlobalScopes()->latest('id')->firstOrFail();

        $visitWaLog = WaNotificationLog::withoutGlobalScopes()
            ->where('template_type', WaTemplateTypeEnum::KUNJUNGAN_BARU)
            ->latest('id')
            ->firstOrFail();
        $this->assertSame("WA LOBI Nadia Putri antrian PST-001 ({$visit->visit_code}).", $visitWaLog->message_body);

        Mail::assertSent(VisitConfirmationMail::class, function (VisitConfirmationMail $mail): bool {
            $html = $mail->render();

            return $mail->hasTo('nadia@example.id')
                && $mail->envelope()->subject === 'Kunjungan Langsung Custom PST-001'
                && str_contains($mail->renderedBody, 'Halo Nadia Putri, antrian Anda PST-001 untuk Konsultasi Statistik.')
                && str_contains($html, 'PST-001');
        });

        // 2. Submit lobby visit WITHOUT email -> sends WA only, no additional VisitConfirmationMail
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234562222',
            'full_name' => 'Tanpa Email',
            'gender' => 'L',
            'education' => EducationEnum::SMA->value,
            'occupation' => OccupationEnum::LAINNYA->value,
            'visit_category' => 'PST',
            'service_type_id' => $pstService->id,
            'purpose_detail' => 'Tidak isi email.',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        Mail::assertSent(VisitConfirmationMail::class, 1);

        // 3. Complete visit and send feedback reminder -> sends custom Email & WA
        $visit->update(['status' => VisitStatusEnum::SELESAI, 'checkout_at' => now()]);
        $this->actingAs($admin)
            ->post(route('visits.remind-feedback', $visit))
            ->assertRedirect();

        Mail::assertSent(FeedbackReminderMail::class, function (FeedbackReminderMail $mail) use ($visit): bool {
            $html = $mail->render();

            return $mail->hasTo('nadia@example.id')
                && $mail->envelope()->subject === "Survei SKM Custom {$visit->visit_code}"
                && str_contains($mail->renderedBody, 'Konsultasi Statistik')
                && str_contains($html, 'Isi Survei Kepuasan Masyarakat');
        });

        // 4. Submit online request WITH email -> sends WA & custom Email
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '081234563333',
            'full_name' => 'Bayu Pratama',
            'email' => 'bayu@example.id',
            'institution_type' => InstitutionTypeEnum::OPD_PEMERINTAH->value,
            'institution_name' => 'Dinas Pertanian',
            'service_type_id' => $pstService->id,
            'subject' => 'Data Produksi Padi 2025',
            'description' => 'Mohon data produksi padi per kecamatan.',
        ])->assertRedirect(route('public.requests.create', $satker));

        $ticket = ServiceRequest::withoutGlobalScopes()->latest('id')->firstOrFail();

        Mail::assertSent(ServiceRequestCreatedMail::class, function (ServiceRequestCreatedMail $mail) use ($ticket): bool {
            $html = $mail->render();

            return $mail->hasTo('bayu@example.id')
                && $mail->envelope()->subject === "Tiket Custom {$ticket->ticket_number}"
                && str_contains($mail->renderedBody, "Tiket {$ticket->ticket_number} PIN {$ticket->tracking_pin} diterima untuk Bayu Pratama.")
                && str_contains($html, $ticket->ticket_number);
        });

        // 5. Update online request status -> sends WA & custom Email
        $this->actingAs($admin)
            ->post(route('requests.update-status', $ticket), [
                'status' => RequestStatusEnum::DIPROSES->value,
                'public_note' => 'Sedang diolah tim statistik.',
            ])
            ->assertRedirect();

        Mail::assertSent(ServiceRequestStatusUpdatedMail::class, function (ServiceRequestStatusUpdatedMail $mail) use ($ticket): bool {
            $html = $mail->render();

            return $mail->hasTo('bayu@example.id')
                && $mail->envelope()->subject === "Status Baru {$ticket->ticket_number}: Diproses"
                && str_contains($mail->renderedBody, 'Sedang diolah tim statistik.')
                && str_contains($html, 'Diproses');
        });

        // 6. Online request WITHOUT email -> does NOT send Email
        $visitorNoEmail = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'phone_wa' => '081234564444',
            'email' => null,
        ]);
        $ticketNoEmail = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitorNoEmail->id,
            'service_type_id' => $pstService->id,
            'current_status' => RequestStatusEnum::DIAJUKAN,
        ]);

        $this->actingAs($admin)
            ->post(route('requests.update-status', $ticketNoEmail), [
                'status' => RequestStatusEnum::VERIFIKASI_BERKAS->value,
                'public_note' => 'Diperiksa.',
            ])
            ->assertRedirect();

        Mail::assertSent(ServiceRequestStatusUpdatedMail::class, 1);
    }
}
