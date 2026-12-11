<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventInvitationModeEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RoleEnum;
use App\Mail\EventInvitationMail;
use App\Models\Event;
use App\Models\EventInstitutionQuota;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EventQuotaConfirmationSignaturePdfTest extends TestCase
{
    use RefreshDatabase;

    private const TINY_PNG_DATA_URI = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_participant_validation_and_event_max_participants_quota_blocks_overflow(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'Rapat Koordinasi Terbatas',
            'status' => EventStatusEnum::ACTIVE,
            'max_participants' => 2,
            'invitation_mode' => EventInvitationModeEnum::DIRECT,
            'created_by' => $operator->id,
        ]);

        // Missing required fields (invitee_gender, invitee_name, invitee_phone_wa)
        $this->actingAs($operator)
            ->post(route('events.invitations.store', $event), [
                'invitee_name' => 'Tanpa Gender',
                'invitee_phone_wa' => '081234560001',
            ])
            ->assertSessionHasErrors(['invitee_gender']);

        // Add first participant
        $this->actingAs($operator)
            ->post(route('events.invitations.store', $event), [
                'invitee_name' => 'Peserta Satu',
                'invitee_gender' => 'L',
                'invitee_institution' => 'BPS NTB',
                'invitee_position' => 'Statistisi',
                'invitee_phone_wa' => '081234560001',
            ])
            ->assertRedirect();

        // Bulk import 2 new rows: only 1 should be imported because max_participants = 2
        $csv = implode("\n", [
            'invitee_name,invitee_gender,invitee_institution,invitee_position,invitee_phone_wa,invitee_email',
            'Peserta Dua,P,BPS Mataram,Pranata Komputer,081234560002,dua@bps.go.id',
            'Peserta Tiga Melebihi Kuota,L,BPS Mataram,Staf,081234560003,tiga@bps.go.id',
        ]);
        $csvFile = UploadedFile::fake()->createWithContent('kuota.csv', $csv);

        $this->actingAs($operator)
            ->post(route('events.invitations.import', $event), ['file' => $csvFile])
            ->assertRedirect();

        $this->assertSame(2, Invitation::withoutGlobalScopes()->where('event_id', $event->id)->count());

        // Adding another participant manually must now fail due to quota full
        $this->actingAs($operator)
            ->post(route('events.invitations.store', $event), [
                'invitee_name' => 'Peserta Empat',
                'invitee_gender' => 'P',
                'invitee_phone_wa' => '081234560004',
            ])
            ->assertSessionHasErrors(['invitee_name']);

        $this->assertSame(2, Invitation::withoutGlobalScopes()->where('event_id', $event->id)->count());
    }

    public function test_confirmation_mode_institution_quotas_lock_and_unlock_workflow(): void
    {
        Storage::fake('local');
        Mail::fake();
        Http::fake(['https://simawa.statsntb.id/*' => Http::response(['success' => true], 200)]);

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'wa_gateway_url' => 'https://simawa.statsntb.id/api/send',
            'wa_gateway_api_key' => 'test-key',
        ]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        // Create CONFIRMATION event with locked institutions and per-institution quota
        $this->actingAs($operator)
            ->post(route('events.store'), [
                'title' => 'Forum Data Daerah',
                'event_date' => now()->toDateString(),
                'start_time' => '09:00',
                'end_time' => '12:00',
                'location' => 'Aula Utama',
                'status' => EventStatusEnum::ACTIVE->value,
                'max_participants' => 3,
                'invitation_mode' => EventInvitationModeEnum::CONFIRMATION->value,
                'lock_institutions' => true,
                'institution_quotas' => [
                    ['institution_name' => 'Bappeda Kota Mataram', 'quota' => 1],
                    ['institution_name' => 'Dinas Kominfo', 'quota' => 2],
                ],
            ])
            ->assertRedirect();

        $event = Event::withoutGlobalScopes()->firstOrFail();
        $this->assertSame(EventInvitationModeEnum::CONFIRMATION, $event->invitation_mode);
        $this->assertTrue($event->lock_institutions);
        $this->assertSame(3, $event->max_participants);

        $bappedaQuota = EventInstitutionQuota::withoutGlobalScopes()
            ->where('event_id', $event->id)
            ->where('institution_name', 'Bappeda Kota Mataram')
            ->firstOrFail();

        // Public confirmation page loads cleanly without login
        auth()->logout();
        $this->get(route('public.event-confirmation.show', $event->event_code))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/event-confirmation')
                ->where('event.invitation_mode', 'CONFIRMATION')
                ->where('event.lock_institutions', true)
                ->has('event.institution_quotas', 2),
            );

        // When locked, submitting an unlisted free-text institution is rejected
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'invitee_name' => 'Tamu Instansi Luar',
            'invitee_gender' => 'L',
            'invitee_institution' => 'Instansi Tidak Terdaftar',
            'invitee_phone_wa' => '081234561111',
        ])->assertSessionHasErrors(['event_institution_quota_id']);

        // Confirm first participant for Bappeda (quota = 1) with email -> triggers WA + Email
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $bappedaQuota->id,
            'invitee_name' => 'Andi Bappeda',
            'invitee_gender' => 'L',
            'invitee_position' => 'Analis Kebijakan',
            'invitee_phone_wa' => '081234561001',
            'invitee_email' => 'andi@bappeda.go.id',
        ])->assertRedirect();

        $firstConfirmed = Invitation::withoutGlobalScopes()
            ->where('event_id', $event->id)
            ->where('invitee_phone_wa', '081234561001')
            ->firstOrFail();
        $this->assertSame($bappedaQuota->id, $firstConfirmed->event_institution_quota_id);
        $this->assertNotNull($firstConfirmed->confirmed_at);
        $this->assertNotNull($firstConfirmed->email_sent_at);

        Mail::assertSent(EventInvitationMail::class, fn (EventInvitationMail $mail) => $mail->hasTo('andi@bappeda.go.id'));

        // Second participant for Bappeda exceeds Bappeda's quota (1) -> rejected
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $bappedaQuota->id,
            'invitee_name' => 'Budi Bappeda Kedua',
            'invitee_gender' => 'L',
            'invitee_phone_wa' => '081234561002',
        ])->assertSessionHasErrors(['event_institution_quota_id']);

        // Operator unlocks institutions so external/free-text institutions can confirm
        $this->actingAs($operator)
            ->patch(route('events.institution-lock.toggle', $event), [
                'lock_institutions' => false,
            ])
            ->assertRedirect();

        $event->refresh();
        $this->assertFalse($event->lock_institutions);

        // Now external institution can confirm via public page
        auth()->logout();
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'invitee_name' => 'Siti Universitas',
            'invitee_gender' => 'P',
            'invitee_institution' => 'Universitas Mataram',
            'invitee_position' => 'Dosen',
            'invitee_phone_wa' => '081234561003',
        ])->assertRedirect();

        $this->assertDatabaseHas('invitations', [
            'event_id' => $event->id,
            'invitee_name' => 'Siti Universitas',
            'invitee_institution' => 'Universitas Mataram',
            'event_institution_quota_id' => null,
        ]);
    }

    public function test_mandatory_signature_after_checkin_and_custom_pdf_columns(): void
    {
        Storage::fake('local');

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'Workshop Statistik Sektoral',
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $invitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invitee_name' => 'Rina Handayani',
            'invitee_gender' => 'P',
            'invitee_institution' => 'Diskominfo Mataram',
            'invitee_position' => 'Pranata Humas',
            'invitee_phone_wa' => '081234562001',
            'invitee_email' => 'rina@mataram.go.id',
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        // Signature must be rejected before check-in
        $this->actingAs($operator)
            ->post(route('invitations.signature.store', $invitation), [
                'signature_data' => self::TINY_PNG_DATA_URI,
            ])
            ->assertSessionHasErrors(['signature_data']);

        // Check in participant via per-event verification
        $this->actingAs($operator)
            ->post(route('events.verify', $event), [
                'code' => $invitation->invite_code,
            ])
            ->assertRedirect();

        $invitation->refresh();
        $this->assertSame(CheckinStatusEnum::HADIR, $invitation->checkin_status);
        $this->assertFalse($invitation->hasSignature());

        // Now saving signature succeeds and stores PNG file
        $this->actingAs($operator)
            ->post(route('invitations.signature.store', $invitation), [
                'signature_data' => self::TINY_PNG_DATA_URI,
            ])
            ->assertRedirect();

        $invitation->refresh();
        $this->assertTrue($invitation->hasSignature());
        $this->assertNotNull($invitation->signed_at);
        Storage::disk('local')->assertExists((string) $invitation->signature_path);

        // Signature PNG can be served cleanly to authenticated staff
        $sigResponse = $this->actingAs($operator)
            ->get(route('invitations.signature.show', $invitation));
        $sigResponse->assertOk();
        $sigResponse->assertHeader('Content-Type', 'image/png');
        $this->assertStringStartsWith("\x89PNG", (string) $sigResponse->getContent());

        // Configure custom PDF columns for this event (No & Nama Lengkap are always mandatory on the left)
        $customColumns = ['gender', 'institution', 'position', 'phone_wa', 'email', 'checkin_at', 'signature'];
        $this->actingAs($operator)
            ->patch(route('events.pdf-columns.update', $event), [
                'columns' => $customColumns,
            ])
            ->assertRedirect();

        $event->refresh();
        $this->assertSame($customColumns, $event->resolvedAttendancePdfColumns());

        // Attendance PDF renders cleanly with custom columns and embedded signature PNG
        $pdfResponse = $this->actingAs($operator)
            ->get(route('events.attendance-pdf', $event));
        $pdfResponse->assertOk();
        $this->assertStringStartsWith('%PDF-', (string) $pdfResponse->getContent());

        // Verify Blade template omits agency kop header, status, unit, and satker name under signature
        $renderedHtml = view('pdf.event-attendance', [
            'event' => $event->load(['satker', 'unit']),
            'satker' => $event->satker,
            'attended' => collect([$invitation->load('verifier')]),
            'absent' => collect(),
            'selectedColumns' => $customColumns,
            'columnLabels' => Event::ATTENDANCE_PDF_COLUMN_LABELS,
            'signatureDataUris' => [],
            'generatedAt' => now(),
        ])->render();

        $this->assertStringContainsString('<div class="doc-title">Daftar Hadir Peserta</div>', $renderedHtml);
        $this->assertStringNotContainsString('Daftar Hadir Peserta Kegiatan (SPJ)', $renderedHtml);
        $this->assertStringNotContainsString('kop-satker', $renderedHtml);
        $this->assertStringNotContainsString('BADAN PUSAT STATISTIK', $renderedHtml);
        $this->assertStringNotContainsString('Status Kegiatan', $renderedHtml);
        $this->assertStringNotContainsString('Unit Penyelenggara', $renderedHtml);
        $this->assertStringContainsString('Pembuat Daftar,', $renderedHtml);
        $this->assertStringNotContainsString('Penanggung Jawab Kegiatan', $renderedHtml);
        $this->assertDoesNotMatchRegularExpression(
            '/<div class="signature-right">.*'.preg_quote($event->satker->name, '/').'/s',
            $renderedHtml,
        );
    }
}
