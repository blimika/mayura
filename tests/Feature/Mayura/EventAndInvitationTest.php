<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaSentStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\EventInvitationMail;
use App\Models\Event;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\Unit;
use App\Models\User;
use App\Models\WaNotificationLog;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EventAndInvitationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_event_crud_and_role_permissions(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $unit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'IPDS']);

        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        // Viewer is read-only
        $this->actingAs($viewer)->get(route('events.index'))->assertOk();
        $this->actingAs($viewer)->post(route('events.store'), [
            'title' => 'Blocked Event',
            'event_date' => now()->toDateString(),
            'start_time' => '09:00',
            'location' => 'Aula',
            'status' => 'ACTIVE',
        ])->assertForbidden();

        // Operator can create event
        $this->actingAs($operator)
            ->post(route('events.store'), [
                'title' => 'FGD Mataram Dalam Angka 2026',
                'event_date' => '2026-12-15',
                'start_time' => '09:00',
                'end_time' => '12:00',
                'location' => 'Aula BPS Kota Mataram',
                'unit_id' => $unit->id,
                'status' => EventStatusEnum::ACTIVE->value,
            ])
            ->assertRedirect();

        $event = Event::withoutGlobalScopes()->firstOrFail();
        $this->assertSame('EVT-5271-2026-001', $event->event_code);

        // Operator cannot delete event, Admin can
        $this->actingAs($operator)->delete(route('events.destroy', $event))->assertForbidden();
        $this->actingAs($admin)->delete(route('events.destroy', $event))->assertRedirect(route('events.index'));
        $this->assertDatabaseMissing('events', ['id' => $event->id]);
    }

    public function test_invitation_creation_bulk_csv_import_template_qr_wa_queue_and_pdf_export(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_code' => 'EVT-5271-2026-001',
            'title' => 'Sosialisasi Sensus Ekonomi',
            'created_by' => $operator->id,
        ]);

        // Download Excel template
        $this->actingAs($operator)
            ->get(route('invitations.import-template'))
            ->assertOk()
            ->assertHeader('content-disposition', 'attachment; filename=template-impor-undangan.xlsx');

        // Add single participant
        $this->actingAs($operator)
            ->post(route('events.invitations.store', $event), [
                'invitee_name' => 'Lalu Muhammad',
                'invitee_gender' => 'L',
                'invitee_institution' => 'Bappeda Kota Mataram',
                'invitee_position' => 'Kepala Bidang',
                'invitee_phone_wa' => '+6281234567001',
                'invitee_email' => 'lalu@bappeda.mataramkota.go.id',
            ])
            ->assertRedirect();

        $single = Invitation::withoutGlobalScopes()->where('event_id', $event->id)->firstOrFail();
        $this->assertSame('L', $single->invitee_gender);
        $this->assertSame('Kepala Bidang', $single->invitee_position);
        $this->assertSame('lalu@bappeda.mataramkota.go.id', $single->invitee_email);
        $this->assertSame('081234567001', $single->invitee_phone_wa);
        $this->assertSame(40, strlen($single->qr_token));
        $this->assertMatchesRegularExpression('/^[A-Z2-9]{3}-[2-9A-HJ-KM-NP-Z]{4}$/', $single->invite_code);
        $this->assertDoesNotMatchRegularExpression('/[01OIL]/', $single->invite_code);

        // Bulk import CSV (1 duplicate phone skipped, 2 new rows added)
        $csvContent = implode("\n", [
            'invitee_name,invitee_gender,invitee_institution,invitee_position,invitee_phone_wa,invitee_email',
            'Lalu Muhammad,L,Bappeda Kota Mataram,Kepala Bidang,081234567001,lalu@bappeda.mataramkota.go.id',
            'Baiq Kartika,P,Dinas Kominfo,Pranata Humas,081234567002,baiq@kominfo.go.id',
            'I Wayan Sudiarta,L,Universitas Mataram,Dosen,6281234567003,',
        ]);
        $csvFile = UploadedFile::fake()->createWithContent('peserta.csv', $csvContent);

        $this->actingAs($operator)
            ->post(route('events.invitations.import', $event), [
                'file' => $csvFile,
            ])
            ->assertRedirect();

        $this->assertSame(3, Invitation::withoutGlobalScopes()->where('event_id', $event->id)->count());

        // QR Code SVG & PNG endpoints
        $svgResponse = $this->actingAs($operator)
            ->get(route('invitations.qr', ['invitation' => $single, 'format' => 'svg']));
        $svgResponse->assertOk();
        $this->assertStringContainsString('<svg', (string) $svgResponse->getContent());

        $pngResponse = $this->actingAs($operator)
            ->get(route('invitations.qr', ['invitation' => $single, 'format' => 'png']));
        $pngResponse->assertOk();
        $this->assertStringStartsWith("\x89PNG", (string) $pngResponse->getContent());

        // Public QR PNG endpoint works without authentication so WA Gateway can fetch it
        $publicQrPngUrl = route('public.invitations.qr-png', ['token' => $single->qr_token]);
        $this->assertStringEndsWith('.png', $publicQrPngUrl);

        auth()->logout();
        $publicPngResponse = $this->get($publicQrPngUrl);
        $publicPngResponse->assertOk();
        $publicPngResponse->assertHeader('Content-Type', 'image/png');
        $this->assertStringStartsWith("\x89PNG", (string) $publicPngResponse->getContent());

        // Queue WhatsApp notification saves QR Code PNG to storage, sends as binary multipart file,
        // and also emails the participant because invitee_email is filled
        Storage::fake('local');
        Mail::fake();
        $satker->update([
            'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
            'wa_gateway_api_key' => 'secret-invitation-key',
        ]);
        Http::fake([
            'https://simawa.statsntb.id/*' => Http::response(['success' => true], 200),
        ]);

        $this->actingAs($operator)
            ->post(route('invitations.queue-wa', $single))
            ->assertRedirect();

        $single->refresh();
        $this->assertSame(WaSentStatusEnum::SENT, $single->wa_sent_status);
        $this->assertNotNull($single->wa_sent_at);
        $this->assertNotNull($single->email_sent_at);

        Mail::assertSent(EventInvitationMail::class, function (EventInvitationMail $mail) use ($single): bool {
            return $mail->hasTo($single->invitee_email)
                && $mail->invitation->id === $single->id
                && count($mail->attachments()) === 1;
        });

        $expectedQrPath = "invitations/qr/event-{$event->id}/qr-{$single->invite_code}.png";
        Storage::disk('local')->assertExists($expectedQrPath);
        $this->assertStringStartsWith("\x89PNG", (string) Storage::disk('local')->get($expectedQrPath));

        $waLog = WaNotificationLog::withoutGlobalScopes()->where('recipient_phone', '081234567001')->firstOrFail();
        $this->assertSame(WaTemplateTypeEnum::UNDANGAN, $waLog->template_type);
        $this->assertSame(WaLogStatusEnum::SENT, $waLog->status);
        $this->assertNotNull($waLog->sent_at);
        $this->assertNull($waLog->file_url);
        $this->assertSame($expectedQrPath, $waLog->file_path);
        $this->assertStringContainsString($single->invite_code, $waLog->message_body);
        $this->assertStringNotContainsString('QR Check-In:', $waLog->message_body);
        $this->assertStringNotContainsString('http', $waLog->message_body);

        Http::assertSent(function ($request) use ($single): bool {
            if (
                $request->url() !== 'https://simawa.statsntb.id/api/send'
                || ! $request->isMultipart()
                || ! $request->hasHeader('X-API-KEY', 'secret-invitation-key')
                || ! $request->hasHeader('Accept', 'application/json')
            ) {
                return false;
            }

            $parts = collect($request->data())->keyBy('name');

            return ($parts->get('number')['contents'] ?? null) === '6281234567001'
                && ($parts->get('type')['contents'] ?? null) === 'file'
                && str_contains((string) ($parts->get('message')['contents'] ?? ''), $single->invite_code)
                && ($parts->get('file')['filename'] ?? null) === "qr-{$single->invite_code}.png"
                && str_starts_with((string) ($parts->get('file')['contents'] ?? ''), "\x89PNG");
        });

        // Mark one participant HADIR so PDF splits HADIR & BELUM_HADIR
        $single->update([
            'checkin_status' => CheckinStatusEnum::HADIR,
            'checkin_at' => now(),
            'verified_by' => $operator->id,
        ]);

        // Event show page renders Inertia props cleanly
        $this->actingAs($viewer)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->where('summary.total', 3)
                ->where('summary.hadir', 1)
                ->where('summary.belumHadir', 2),
            );

        // Attendance PDF export works for viewer & staff
        $pdfResponse = $this->actingAs($viewer)
            ->get(route('events.attendance-pdf', $event));
        $pdfResponse->assertOk();
        $this->assertStringStartsWith('%PDF-', (string) $pdfResponse->getContent());
    }
}
