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

    public function test_institution_can_share_one_whatsapp_and_email_across_its_quota_with_distinct_qr_codes_and_one_wa_per_institution(): void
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

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'Sosialisasi Sensus Ekonomi 2026',
            'status' => EventStatusEnum::ACTIVE,
            'invitation_mode' => EventInvitationModeEnum::CONFIRMATION,
            'lock_institutions' => true,
            'max_participants' => 10,
            'created_by' => $operator->id,
        ]);

        $kominfoQuota = EventInstitutionQuota::query()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'institution_name' => 'Dinas Kominfo',
            'quota' => 3,
        ]);

        $bappedaQuota = EventInstitutionQuota::query()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'institution_name' => 'Bappeda Kota Mataram',
            'quota' => 2,
        ]);

        // 1. Batch submit 2 different participants from Dinas Kominfo using 1 shared WA & 1 shared Email
        $response = $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $kominfoQuota->id,
            'invitee_phone_wa' => '081234567777',
            'invitee_email' => 'pic@kominfo.go.id',
            'participants' => [
                ['invitee_name' => 'Lalu Ahmad', 'invitee_gender' => 'L', 'invitee_position' => 'Kabid'],
                ['invitee_name' => 'Baiq Sari', 'invitee_gender' => 'P', 'invitee_position' => 'Staf'],
            ],
        ]);

        $response->assertRedirect(route('public.event-confirmation.show', $event->event_code));
        $response->assertSessionHas('confirmedTickets');
        $confirmedTickets = session('confirmedTickets');
        $this->assertCount(2, $confirmedTickets);
        $this->assertNotSame($confirmedTickets[0]['invite_code'], $confirmedTickets[1]['invite_code']);
        $this->assertNotSame($confirmedTickets[0]['qr_png_url'], $confirmedTickets[1]['qr_png_url']);

        // 2. Duplicate name within the same institution must be rejected
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $kominfoQuota->id,
            'invitee_phone_wa' => '081234567777',
            'invitee_email' => 'pic@kominfo.go.id',
            'participants' => [
                ['invitee_name' => 'lalu ahmad', 'invitee_gender' => 'L'],
            ],
        ])->assertSessionHasErrors('participants.0.invitee_name');

        // 3. Third different name from the SAME institution using their OWN different WA & Email also succeeds (fills quota 3/3)
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $kominfoQuota->id,
            'invitee_phone_wa' => '081234567777',
            'invitee_email' => 'pic@kominfo.go.id',
            'participants' => [
                [
                    'invitee_name' => 'Made Putra',
                    'invitee_gender' => 'L',
                    'invitee_position' => 'Pranata',
                    'invitee_phone_wa' => '081234567799',
                    'invitee_email' => 'made@kominfo.go.id',
                ],
            ],
        ])->assertRedirect(route('public.event-confirmation.show', $event->event_code));

        $kominfoInvitations = Invitation::withoutGlobalScopes()
            ->where('event_id', $event->id)
            ->where('event_institution_quota_id', $kominfoQuota->id)
            ->orderBy('id')
            ->get();

        $this->assertCount(3, $kominfoInvitations);
        $this->assertSame(3, $kominfoInvitations->pluck('invite_code')->unique()->count());
        $this->assertSame(3, $kominfoInvitations->pluck('qr_token')->unique()->count());
        $this->assertSame(
            ['081234567777', '081234567777', '081234567799'],
            $kominfoInvitations->pluck('invitee_phone_wa')->values()->all(),
        );
        $this->assertSame(
            ['pic@kominfo.go.id', 'pic@kominfo.go.id', 'made@kominfo.go.id'],
            $kominfoInvitations->pluck('invitee_email')->values()->all(),
        );

        Mail::assertSent(EventInvitationMail::class, 3);
        Mail::assertSent(EventInvitationMail::class, fn (EventInvitationMail $mail) => $mail->hasTo('made@kominfo.go.id'));

        // 4. Fourth participant for Dinas Kominfo exceeds quota (3) -> rejected
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $kominfoQuota->id,
            'invitee_phone_wa' => '081234567777',
            'participants' => [
                ['invitee_name' => 'Peserta Keempat', 'invitee_gender' => 'P'],
            ],
        ])->assertSessionHasErrors('event_institution_quota_id');

        // 5. Using either the PIC WA (081234567777) OR a participant's WA (081234567799) for a DIFFERENT institution (Bappeda) -> REJECTED!
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $bappedaQuota->id,
            'invitee_phone_wa' => '081234567777',
            'participants' => [
                ['invitee_name' => 'Rudi Bappeda', 'invitee_gender' => 'L'],
            ],
        ])->assertSessionHasErrors('invitee_phone_wa');

        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $bappedaQuota->id,
            'invitee_phone_wa' => '081234568888',
            'participants' => [
                [
                    'invitee_name' => 'Rudi Bappeda',
                    'invitee_gender' => 'L',
                    'invitee_phone_wa' => '081234567799',
                ],
            ],
        ])->assertSessionHasErrors('participants.0.invitee_phone_wa');

        // 6. Bappeda with its OWN WhatsApp number succeeds
        $this->post(route('public.event-confirmation.store', $event->event_code), [
            'event_institution_quota_id' => $bappedaQuota->id,
            'invitee_phone_wa' => '081234568888',
            'participants' => [
                ['invitee_name' => 'Rudi Bappeda', 'invitee_gender' => 'L'],
            ],
        ])->assertRedirect(route('public.event-confirmation.show', $event->event_code));
    }

    public function test_event_can_be_created_without_signature_requirement_and_skips_ttd_prompt_on_checkin(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $this->actingAs($operator)
            ->post(route('events.store'), [
                'title' => 'Webinar Tanpa Tanda Tangan',
                'event_date' => now()->toDateString(),
                'start_time' => '09:00',
                'end_time' => '11:00',
                'location' => 'Zoom Meeting',
                'status' => EventStatusEnum::ACTIVE->value,
                'invitation_mode' => EventInvitationModeEnum::DIRECT->value,
                'requires_signature' => false,
            ])
            ->assertRedirect();

        $event = Event::withoutGlobalScopes()->where('title', 'Webinar Tanpa Tanda Tangan')->firstOrFail();
        $this->assertFalse($event->requires_signature);
        $this->assertNotContains('signature', $event->resolvedAttendancePdfColumns());

        $invitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invitee_name' => 'Peserta Tanpa TTD',
            'invitee_phone_wa' => '081234569111',
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        $this->actingAs($operator)
            ->post(route('events.verify', $event), [
                'code' => $invitation->invite_code,
            ])
            ->assertRedirect()
            ->assertSessionHas('verificationResult.outcome', 'VERIFIED')
            ->assertSessionHas('verificationResult.invitation.event.requires_signature', false)
            ->assertSessionHas('verificationResult.message', fn (string $msg): bool => ! str_contains(strtolower($msg), 'tanda tangan'));
    }

    public function test_event_list_maker_defaults_to_operator_can_be_selected_and_renders_name_and_nip_on_pdf(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $otherSatker = Satker::factory()->create(['code' => '5272', 'slug' => 'bima']);

        $operatorA = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'I Putu Operator Pertama',
            'nip' => '199001012015031001',
        ]);
        $operatorB = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Ni Made Operator Kedua',
            'nip' => '199205122018012002',
        ]);
        $operatorNoNip = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Lalu Operator Tanpa NIP',
            'nip' => null,
        ]);
        $otherSatkerOperator = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $otherSatker->id,
            'full_name' => 'Operator Satker Lain',
            'nip' => '198801012012011009',
        ]);

        // 1. Creating an event without list_maker_id defaults to the logged-in operator
        $this->actingAs($operatorA)
            ->post(route('events.store'), [
                'title' => 'Rapat Evaluasi Statistik',
                'event_date' => now()->toDateString(),
                'start_time' => '09:00',
                'end_time' => '11:00',
                'location' => 'Aula BPS Mataram',
                'status' => EventStatusEnum::ACTIVE->value,
                'invitation_mode' => EventInvitationModeEnum::DIRECT->value,
            ])
            ->assertRedirect();

        $event = Event::withoutGlobalScopes()->where('title', 'Rapat Evaluasi Statistik')->firstOrFail();
        $this->assertSame($operatorA->id, $event->list_maker_id);

        // 2. Events index and show pages expose operators list and list_maker
        $this->actingAs($operatorA)
            ->get(route('events.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/index')
                ->has('operators', 3)
                ->where('events.data.0.list_maker_id', $operatorA->id)
                ->where('events.data.0.list_maker.full_name', 'I Putu Operator Pertama')
                ->where('events.data.0.list_maker.nip', '199001012015031001'),
            );

        $this->actingAs($operatorA)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->has('operators', 3)
                ->where('event.list_maker_id', $operatorA->id)
                ->where('event.list_maker.full_name', 'I Putu Operator Pertama'),
            );

        // 3. Reject selecting an operator from another satker
        $this->actingAs($operatorA)
            ->patch(route('events.pdf-columns.update', $event), [
                'columns' => ['institution', 'signature'],
                'list_maker_id' => $otherSatkerOperator->id,
            ])
            ->assertSessionHasErrors(['list_maker_id']);

        // 4. Update list_maker_id to Operator B via PDF settings modal endpoint
        $this->actingAs($operatorA)
            ->patch(route('events.pdf-columns.update', $event), [
                'columns' => ['institution', 'signature'],
                'list_maker_id' => $operatorB->id,
            ])
            ->assertRedirect();

        $event->refresh()->load(['satker', 'unit', 'listMaker']);
        $this->assertSame($operatorB->id, $event->list_maker_id);

        // 5. Render PDF view with Operator B (has NIP) -> displays name and NIP
        $htmlWithNip = view('pdf.event-attendance', [
            'event' => $event,
            'satker' => $event->satker,
            'attended' => collect(),
            'absent' => collect(),
            'selectedColumns' => $event->resolvedAttendancePdfColumns(),
            'columnLabels' => Event::ATTENDANCE_PDF_COLUMN_LABELS,
            'signatureDataUris' => [],
            'listMaker' => $event->listMaker,
            'generatedAt' => now(),
        ])->render();

        $this->assertStringContainsString('Pembuat Daftar,', $htmlWithNip);
        $this->assertStringContainsString('Ni Made Operator Kedua', $htmlWithNip);
        $this->assertStringContainsString('NIP. 199205122018012002', $htmlWithNip);
        $this->assertStringNotContainsString('( ___________________________ )', $htmlWithNip);

        // 6. Render PDF view with Operator without NIP -> displays name without NIP line
        $htmlWithoutNip = view('pdf.event-attendance', [
            'event' => $event,
            'satker' => $event->satker,
            'attended' => collect(),
            'absent' => collect(),
            'selectedColumns' => $event->resolvedAttendancePdfColumns(),
            'columnLabels' => Event::ATTENDANCE_PDF_COLUMN_LABELS,
            'signatureDataUris' => [],
            'listMaker' => $operatorNoNip,
            'generatedAt' => now(),
        ])->render();

        $this->assertStringContainsString('Lalu Operator Tanpa NIP', $htmlWithoutNip);
        $this->assertStringNotContainsString('NIP.', $htmlWithoutNip);

        // 7. Attendance PDF HTTP endpoint succeeds
        $this->actingAs($operatorA)
            ->get(route('events.attendance-pdf', $event))
            ->assertOk();
    }

    public function test_attendance_pdf_renders_configured_place_and_date_instead_of_printed_timestamp(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'I Made Operator',
            'nip' => '199102032016041001',
        ]);

        // 1. Create event with attendance_pdf_place and attendance_pdf_date
        $this->actingAs($operator)
            ->post(route('events.store'), [
                'title' => 'Rapat Koordinasi Statistik',
                'event_date' => '2026-12-10',
                'start_time' => '09:00',
                'end_time' => '11:00',
                'location' => 'Aula BPS Mataram',
                'status' => EventStatusEnum::ACTIVE->value,
                'invitation_mode' => EventInvitationModeEnum::DIRECT->value,
                'attendance_pdf_place' => 'Mataram',
                'attendance_pdf_date' => '2026-12-16',
            ])
            ->assertRedirect();

        $event = Event::withoutGlobalScopes()->where('title', 'Rapat Koordinasi Statistik')->firstOrFail();
        $this->assertSame('Mataram', $event->attendance_pdf_place);
        $this->assertSame('2026-12-16', $event->attendance_pdf_date?->format('Y-m-d'));

        // 2. Index and show expose attendance_pdf_place and attendance_pdf_date
        $this->actingAs($operator)
            ->get(route('events.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/index')
                ->where('events.data.0.attendance_pdf_place', 'Mataram')
                ->where('events.data.0.attendance_pdf_date', '2026-12-16'),
            );

        $this->actingAs($operator)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->where('event.attendance_pdf_place', 'Mataram')
                ->where('event.attendance_pdf_date', '2026-12-16'),
            );

        // 3. Render PDF view -> shows "Mataram, 16 Desember 2026" and NOT "Dicetak pada"
        $event->load(['satker', 'unit', 'listMaker']);
        $html = view('pdf.event-attendance', [
            'event' => $event,
            'satker' => $event->satker,
            'attended' => collect(),
            'absent' => collect(),
            'selectedColumns' => $event->resolvedAttendancePdfColumns(),
            'columnLabels' => Event::ATTENDANCE_PDF_COLUMN_LABELS,
            'signatureDataUris' => [],
            'listMaker' => $event->listMaker,
            'generatedAt' => now(),
        ])->render();

        $this->assertStringContainsString('Mataram, 16 Desember 2026', $html);
        $this->assertStringNotContainsString('Dicetak pada', $html);

        // 4. Update place and date via PDF settings modal endpoint
        $this->actingAs($operator)
            ->patch(route('events.pdf-columns.update', $event), [
                'columns' => ['institution', 'signature'],
                'list_maker_id' => $operator->id,
                'attendance_pdf_place' => 'Praya',
                'attendance_pdf_date' => '2026-08-05',
            ])
            ->assertRedirect();

        $event->refresh()->load(['satker', 'unit', 'listMaker']);
        $this->assertSame('Praya, 5 Agustus 2026', $event->resolvedAttendancePdfDateLine());

        // 5. Fallback when place and date are cleared -> uses event_date without leading comma
        $this->actingAs($operator)
            ->patch(route('events.pdf-columns.update', $event), [
                'columns' => ['institution', 'signature'],
                'list_maker_id' => $operator->id,
                'attendance_pdf_place' => '',
                'attendance_pdf_date' => null,
            ])
            ->assertRedirect();

        $event->refresh();
        $this->assertNull($event->attendance_pdf_place);
        $this->assertNull($event->attendance_pdf_date);
        $this->assertSame('10 Desember 2026', $event->resolvedAttendancePdfDateLine());
    }

    public function test_list_maker_signature_can_be_set_via_canvas_or_upload_embedded_in_pdf_and_cleared(): void
    {
        Storage::fake('local');

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Lalu Operator, S.ST',
            'nip' => '199102032015031001',
        ]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'title' => 'FGD Data Statistik Sektoral',
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
            'list_maker_id' => $operator->id,
        ]);

        // 1. Default state: no list maker signature, PDF renders cleanly with blank space
        $this->assertFalse($event->hasListMakerSignature());

        $this->actingAs($operator)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->where('event.has_list_maker_signature', false)
                ->where('event.list_maker_signature_url', null),
            );

        $this->actingAs($operator)
            ->get(route('events.list-maker-signature.show', $event))
            ->assertNotFound();

        $emptyHtml = view('pdf.event-attendance', [
            'event' => $event->load(['satker', 'unit', 'listMaker']),
            'satker' => $event->satker,
            'attended' => collect(),
            'absent' => collect(),
            'selectedColumns' => $event->resolvedAttendancePdfColumns(),
            'columnLabels' => Event::ATTENDANCE_PDF_COLUMN_LABELS,
            'signatureDataUris' => [],
            'listMaker' => $event->listMaker,
            'listMakerSignatureDataUri' => null,
            'generatedAt' => now(),
        ])->render();

        $this->assertStringContainsString('Pembuat Daftar,', $emptyHtml);
        $this->assertStringNotContainsString('alt="TTD Pembuat Daftar"', $emptyHtml);

        // 2. RBAC: Viewer cannot upload or delete list maker signature
        $this->actingAs($viewer)
            ->post(route('events.list-maker-signature.store', $event), [
                'signature_data' => self::TINY_PNG_DATA_URI,
            ])
            ->assertForbidden();

        $this->actingAs($viewer)
            ->delete(route('events.list-maker-signature.destroy', $event))
            ->assertForbidden();

        // 3. Save signature via canvas base64 PNG
        $this->actingAs($operator)
            ->post(route('events.list-maker-signature.store', $event), [
                'signature_data' => self::TINY_PNG_DATA_URI,
            ])
            ->assertRedirect();

        $event->refresh();
        $this->assertTrue($event->hasListMakerSignature());
        Storage::disk('local')->assertExists((string) $event->list_maker_signature_path);

        // Signature endpoint streams PNG image
        $sigResponse = $this->actingAs($operator)
            ->get(route('events.list-maker-signature.show', $event));
        $sigResponse->assertOk();
        $sigResponse->assertHeader('Content-Type', 'image/png');
        $this->assertStringStartsWith("\x89PNG", (string) $sigResponse->getContent());

        // Inertia events.show exposes signature flags
        $this->actingAs($operator)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->where('event.has_list_maker_signature', true)
                ->where('event.list_maker_signature_url', fn ($url): bool => is_string($url) && str_contains($url, '/list-maker-signature')),
            );

        // Attendance PDF renders cleanly with list maker signature embedded
        $pdfResponse = $this->actingAs($operator)
            ->get(route('events.attendance-pdf', $event));
        $pdfResponse->assertOk();
        $this->assertStringStartsWith('%PDF-', (string) $pdfResponse->getContent());

        $signedHtml = view('pdf.event-attendance', [
            'event' => $event->load(['satker', 'unit', 'listMaker']),
            'satker' => $event->satker,
            'attended' => collect(),
            'absent' => collect(),
            'selectedColumns' => $event->resolvedAttendancePdfColumns(),
            'columnLabels' => Event::ATTENDANCE_PDF_COLUMN_LABELS,
            'signatureDataUris' => [],
            'listMaker' => $event->listMaker,
            'listMakerSignatureDataUri' => self::TINY_PNG_DATA_URI,
            'generatedAt' => now(),
        ])->render();

        $this->assertStringContainsString('alt="TTD Pembuat Daftar"', $signedHtml);
        $this->assertStringContainsString('Lalu Operator, S.ST', $signedHtml);

        // 4. Replace signature via uploaded image file
        $pngBinary = base64_decode(explode(',', self::TINY_PNG_DATA_URI, 2)[1]);
        $uploadFile = UploadedFile::fake()->createWithContent('ttd-operator.png', (string) $pngBinary);

        $this->actingAs($operator)
            ->post(route('events.list-maker-signature.store', $event), [
                'signature_file' => $uploadFile,
            ])
            ->assertRedirect();

        $event->refresh();
        $this->assertTrue($event->hasListMakerSignature());
        Storage::disk('local')->assertExists((string) $event->list_maker_signature_path);

        // 5. Clear/delete signature so it can be left blank again
        $oldPath = (string) $event->list_maker_signature_path;
        $this->actingAs($operator)
            ->delete(route('events.list-maker-signature.destroy', $event))
            ->assertRedirect();

        $event->refresh();
        $this->assertFalse($event->hasListMakerSignature());
        Storage::disk('local')->assertMissing($oldPath);
    }
}
