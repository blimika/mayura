<?php

namespace Tests\Feature\Mayura;

use App\Enums\RoleEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\EventInvitationMail;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\MessageTemplate;
use App\Models\Satker;
use App\Models\User;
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

        // Admin views template page (6 WA + 1 Email = 7 templates)
        $this->actingAs($admin)
            ->get(route('message-templates.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('message-templates/index')
                ->where('satker.code', '5271')
                ->has('templates', 7),
            );

        // Customize WhatsApp UNDANGAN template
        $customWaBody = "Halo {{invitee_name}}! Undangan KHUSUS untuk acara {{event_title}} di {{event_location}}. Kode: {{invite_code}}.";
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
}
