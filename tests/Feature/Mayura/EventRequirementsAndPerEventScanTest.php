<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventRequirementStageEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RoleEnum;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\EventRequirement;
use App\Models\EventRequirementFile;
use App\Models\Invitation;
use App\Models\Satker;
use App\Models\User;
use App\Services\EventService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class EventRequirementsAndPerEventScanTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        Storage::fake(EventService::STORAGE_DISK);
    }

    public function test_event_creation_with_dynamic_requirements_upload_download_and_complete_with_notula(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $kakFile = UploadedFile::fake()->create('kak-fgd-2026.pdf', 120, 'application/pdf');

        // 1. Create event with dynamic requirements (KAK with immediate file, Undangan Resmi, Notula POST_EVENT, and custom item)
        $this->actingAs($operator)
            ->post(route('events.store'), [
                'satker_id' => $satker->id,
                'title' => 'FGD Pembinaan Statistik Sektoral',
                'description' => 'Diskusi lintas OPD mengenai satu data kota.',
                'event_date' => now()->toDateString(),
                'start_time' => '09:00',
                'end_time' => '12:00',
                'location' => 'Aula BPS Kota Mataram',
                'status' => EventStatusEnum::ACTIVE->value,
                'requirements' => [
                    [
                        'title' => 'KAK Kegiatan',
                        'category' => 'KAK',
                        'stage' => EventRequirementStageEnum::PRE_EVENT->value,
                        'is_required' => true,
                        'file' => $kakFile,
                    ],
                    [
                        'title' => 'Undangan Resmi',
                        'category' => 'UNDANGAN_RESMI',
                        'stage' => EventRequirementStageEnum::PRE_EVENT->value,
                        'is_required' => true,
                    ],
                    [
                        'title' => 'Notula Kegiatan',
                        'category' => 'NOTULA',
                        'stage' => EventRequirementStageEnum::POST_EVENT->value,
                        'is_required' => true,
                    ],
                    [
                        'title' => 'Daftar Narasumber',
                        'category' => 'CUSTOM',
                        'stage' => EventRequirementStageEnum::EXECUTION->value,
                        'is_required' => false,
                    ],
                ],
            ])
            ->assertRedirect();

        $event = Event::withoutGlobalScopes()->firstOrFail();
        $this->assertSame('Diskusi lintas OPD mengenai satu data kota.', $event->description);
        $this->assertCount(4, $event->requirements);

        $kakReq = $event->requirements()->where('category', 'KAK')->firstOrFail();
        $undanganReq = $event->requirements()->where('category', 'UNDANGAN_RESMI')->firstOrFail();
        $notulaReq = $event->requirements()->where('category', 'NOTULA')->firstOrFail();

        $this->assertTrue($kakReq->isUploaded());
        $this->assertSame('kak-fgd-2026.pdf', $kakReq->original_filename);
        Storage::disk(EventService::STORAGE_DISK)->assertExists((string) $kakReq->file_path);

        // 2. Viewer can view & download uploaded KAK, but cannot upload or modify requirements
        $this->actingAs($viewer)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->where('event.requirements_total', 4)
                ->where('event.requirements_uploaded', 1),
            );

        $this->actingAs($viewer)
            ->get(route('events.requirements.download', [$event, $kakReq]))
            ->assertOk();

        $this->actingAs($viewer)
            ->post(route('events.requirements.upload', [$event, $undanganReq]), [
                'file' => UploadedFile::fake()->create('undangan.pdf', 80, 'application/pdf'),
            ])
            ->assertForbidden();

        // 3. Operator uploads Undangan Resmi (PRE_EVENT allowed while ACTIVE)
        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $undanganReq]), [
                'file' => UploadedFile::fake()->create('undangan-resmi.pdf', 90, 'application/pdf'),
                'notes' => 'Nomor surat 012/BPS/2026',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $undanganReq->refresh();
        $this->assertTrue($undanganReq->isUploaded());
        $this->assertSame('undangan-resmi.pdf', $undanganReq->original_filename);
        $this->assertSame('Nomor surat 012/BPS/2026', $undanganReq->notes);

        // 4. Attempting to upload POST_EVENT (Notula) while event is still ACTIVE is rejected with error flash
        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $notulaReq]), [
                'file' => UploadedFile::fake()->create('notula-awal.pdf', 50, 'application/pdf'),
            ])
            ->assertRedirect()
            ->assertSessionHas('error');

        $notulaReq->refresh();
        $this->assertFalse($notulaReq->isUploaded());

        // 5. Add dynamic requirement directly on event detail page
        $this->actingAs($operator)
            ->post(route('events.requirements.store', $event), [
                'title' => 'Materi Paparan Kepala BPS',
                'category' => 'MATERI',
                'stage' => EventRequirementStageEnum::EXECUTION->value,
                'is_required' => false,
                'file' => UploadedFile::fake()->create('materi.pptx', 200),
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame(5, EventRequirement::withoutGlobalScopes()->where('event_id', $event->id)->count());

        // 6. Complete event & upload Notula Kegiatan in one action
        $this->actingAs($operator)
            ->post(route('events.complete', $event), [
                'files' => [
                    $notulaReq->id => UploadedFile::fake()->create('notula-fgd-final.pdf', 150, 'application/pdf'),
                ],
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $event->refresh();
        $notulaReq->refresh();
        $this->assertSame(EventStatusEnum::COMPLETED, $event->status);
        $this->assertTrue($notulaReq->isUploaded());
        $this->assertSame('notula-fgd-final.pdf', $notulaReq->original_filename);
        Storage::disk(EventService::STORAGE_DISK)->assertExists((string) $notulaReq->file_path);

        $this->assertTrue(
            AuditLog::query()->where('action', 'COMPLETE_EVENT')->where('entity_id', $event->id)->exists(),
        );

        // 7. Operator can replace Notula after event is COMPLETED and remove file / delete custom requirement
        $customReq = $event->requirements()->where('title', 'Daftar Narasumber')->firstOrFail();
        $this->actingAs($operator)
            ->delete(route('events.requirements.destroy', [$event, $customReq]))
            ->assertRedirect();
        $this->assertDatabaseMissing('event_requirements', ['id' => $customReq->id]);
    }

    public function test_per_event_barcode_qr_scan_checks_in_matching_event_and_rejects_other_event_invitations(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);

        $eventA = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_code' => 'EVT-5271-2026-010',
            'title' => 'Rapat Koordinasi A',
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $eventB = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_code' => 'EVT-5271-2026-011',
            'title' => 'Sosialisasi Sensus B',
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $invA = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $eventA->id,
            'invitee_name' => 'Peserta Event A',
            'invite_code' => 'EVA-2345',
            'qr_token' => str_repeat('a', 40),
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        $invB = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $eventB->id,
            'invitee_name' => 'Peserta Event B',
            'invite_code' => 'EVB-6789',
            'qr_token' => str_repeat('b', 40),
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        // 1. Scanning Event B's invitation on Event A's scanner returns WRONG_EVENT and does NOT check in
        $this->actingAs($operator)
            ->postJson(route('events.verify', $eventA), ['code' => $invB->qr_token])
            ->assertStatus(422)
            ->assertJsonPath('outcome', 'WRONG_EVENT');

        $invB->refresh();
        $this->assertSame(CheckinStatusEnum::BELUM_HADIR, $invB->checkin_status);

        // 2. Scanning Event A's invitation on Event A's scanner succeeds
        $this->actingAs($operator)
            ->postJson(route('events.verify', $eventA), ['code' => $invA->invite_code])
            ->assertOk()
            ->assertJsonPath('outcome', 'VERIFIED');

        $invA->refresh();
        $this->assertSame(CheckinStatusEnum::HADIR, $invA->checkin_status);

        // 3. Scanning again returns ALREADY_CHECKED_IN
        $this->actingAs($operator)
            ->postJson(route('events.verify', $eventA), ['code' => $invA->qr_token])
            ->assertStatus(409)
            ->assertJsonPath('outcome', 'ALREADY_CHECKED_IN');

        // 4. After Event B is marked COMPLETED, per-event scan rejects with EVENT_INACTIVE
        $eventB->update(['status' => EventStatusEnum::COMPLETED]);

        $this->actingAs($operator)
            ->postJson(route('events.verify', $eventB), ['code' => $invB->invite_code])
            ->assertStatus(422)
            ->assertJsonPath('outcome', 'EVENT_INACTIVE');
    }

    public function test_photo_documentation_requirement_supports_link_pdf_and_multiple_image_files(): void
    {
        Storage::fake('local');

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_code' => 'EVT-5271-2026-020',
            'title' => 'Workshop Publikasi Statistik',
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::COMPLETED,
            'created_by' => $operator->id,
        ]);

        // 1. Add Dokumentasi Foto requirement
        $this->actingAs($operator)
            ->post(route('events.requirements.store', $event), [
                'title' => 'Dokumentasi Foto / Laporan',
                'category' => 'DOKUMENTASI',
                'stage' => EventRequirementStageEnum::POST_EVENT->value,
                'is_required' => false,
            ])
            ->assertRedirect();

        $docReq = EventRequirement::withoutGlobalScopes()
            ->where('event_id', $event->id)
            ->where('category', 'DOKUMENTASI')
            ->firstOrFail();

        $this->assertTrue($docReq->isDocumentation());
        $this->assertFalse($docReq->isUploaded());

        // 2. Save external link only -> marks requirement uploaded
        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $docReq]), [
                'external_url' => 'https://drive.google.com/drive/folders/album-workshop-2026',
                'notes' => 'Album Google Drive utama',
            ])
            ->assertRedirect();

        $docReq->refresh();
        $this->assertTrue($docReq->isUploaded());
        $this->assertSame('https://drive.google.com/drive/folders/album-workshop-2026', $docReq->external_url);

        // 3. Upload multiple files at once (JPG, PNG, WEBP, and PDF) alongside the link
        $photo1 = UploadedFile::fake()->image('pembukaan.jpg', 300, 200);
        $photo2 = UploadedFile::fake()->image('sesi-diskusi.png', 300, 200);
        $photo3 = UploadedFile::fake()->createWithContent('foto-bersama.webp', "RIFF\x1a\x00\x00\x00WEBPVP8 ");
        $pdfDoc = UploadedFile::fake()->create('kompilasi-dokumentasi.pdf', 120, 'application/pdf');

        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $docReq]), [
                'external_url' => 'https://drive.google.com/drive/folders/album-workshop-2026',
                'files' => [$photo1, $photo2, $photo3, $pdfDoc],
            ])
            ->assertRedirect();

        $docReq->refresh()->load('files');
        $this->assertCount(4, $docReq->files);
        foreach ($docReq->files as $storedFile) {
            Storage::disk('local')->assertExists($storedFile->file_path);
        }

        // 4. Appending another photo keeps previous 4 files (now 5 total)
        $photo4 = UploadedFile::fake()->image('penutupan.jpg', 300, 200);
        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $docReq]), [
                'external_url' => 'https://drive.google.com/drive/folders/album-workshop-2026',
                'files' => [$photo4],
            ])
            ->assertRedirect();

        $docReq->refresh()->load('files');
        $this->assertCount(5, $docReq->files);

        // 5. Disallowed file extension (e.g. .docx) on Dokumentasi Foto is rejected
        $invalidDoc = UploadedFile::fake()->create('invalid.docx', 50, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $docReq]), [
                'files' => [$invalidDoc],
            ])
            ->assertSessionHasErrors('files.0');

        // 6. Viewer can view props, inline-preview image, and download PDF, but cannot delete files
        /** @var EventRequirementFile $firstImage */
        $firstImage = $docReq->files->firstOrFail();
        $this->actingAs($viewer)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->where('event.requirements.0.is_documentation', true)
                ->where('event.requirements.0.external_url', 'https://drive.google.com/drive/folders/album-workshop-2026')
                ->has('event.requirements.0.files', 5),
            );

        $this->actingAs($viewer)
            ->get(route('events.requirements.files.download', [$event, $docReq, $firstImage, 'inline' => 1]))
            ->assertOk();

        $this->actingAs($viewer)
            ->delete(route('events.requirements.files.destroy', [$event, $docReq, $firstImage]))
            ->assertForbidden();

        // 7. Operator can remove a single individual photo while preserving remaining 4 files and link
        $removedPath = $firstImage->file_path;
        $this->actingAs($operator)
            ->delete(route('events.requirements.files.destroy', [$event, $docReq, $firstImage]))
            ->assertRedirect();

        Storage::disk('local')->assertMissing($removedPath);
        $docReq->refresh()->load('files');
        $this->assertCount(4, $docReq->files);
        $this->assertTrue($docReq->isUploaded());
        $this->assertSame('https://drive.google.com/drive/folders/album-workshop-2026', $docReq->external_url);

        // 8. Complete Event modal also accepts multi_files and links for POST_EVENT documentation
        $activeEvent = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_code' => 'EVT-5271-2026-021',
            'title' => 'Rakor Evaluasi Triwulan',
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $postDocReq = EventRequirement::query()->create([
            'satker_id' => $satker->id,
            'event_id' => $activeEvent->id,
            'title' => 'Dokumentasi Foto / Laporan',
            'category' => 'DOKUMENTASI',
            'stage' => EventRequirementStageEnum::POST_EVENT,
            'is_required' => false,
            'sort_order' => 0,
        ]);

        $this->actingAs($operator)
            ->post(route('events.complete', $activeEvent), [
                'links' => [
                    $postDocReq->id => 'https://drive.google.com/drive/folders/rakor-tw',
                ],
                'multi_files' => [
                    $postDocReq->id => [
                        UploadedFile::fake()->image('rakor-1.jpg', 200, 200),
                        UploadedFile::fake()->image('rakor-2.png', 200, 200),
                    ],
                ],
            ])
            ->assertRedirect();

        $postDocReq->refresh()->load('files');
        $this->assertSame('https://drive.google.com/drive/folders/rakor-tw', $postDocReq->external_url);
        $this->assertCount(2, $postDocReq->files);
    }

    public function test_material_requirement_supports_multiple_files_and_cloud_link(): void
    {
        Storage::fake('local');

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_code' => 'EVT-5271-2026-030',
            'title' => 'Sosialisasi Sensus Ekonomi',
            'event_date' => now()->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        // 1. Add Materi / Bahan Paparan requirement
        $this->actingAs($operator)
            ->post(route('events.requirements.store', $event), [
                'title' => 'Materi / Bahan Paparan',
                'category' => 'MATERI',
                'stage' => EventRequirementStageEnum::EXECUTION->value,
                'is_required' => false,
            ])
            ->assertRedirect();

        $materialReq = EventRequirement::withoutGlobalScopes()
            ->where('event_id', $event->id)
            ->where('category', 'MATERI')
            ->firstOrFail();

        $this->assertTrue($materialReq->isMaterial());
        $this->assertFalse($materialReq->isDocumentation());
        $this->assertFalse($materialReq->isUploaded());

        // 2. Submitting empty payload fails validation with material-specific error
        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $materialReq]), [])
            ->assertSessionHasErrors('file');

        // 3. Save Google Drive / cloud link only -> marks requirement uploaded
        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $materialReq]), [
                'external_url' => 'https://drive.google.com/drive/folders/materi-sensus-2026',
                'notes' => 'Folder paparan narasumber',
            ])
            ->assertRedirect();

        $materialReq->refresh();
        $this->assertTrue($materialReq->isUploaded());
        $this->assertSame('https://drive.google.com/drive/folders/materi-sensus-2026', $materialReq->external_url);

        // 4. Upload multiple presentation/document files (PPTX, PDF, DOCX) alongside the cloud link
        $slide1 = UploadedFile::fake()->create('paparan-kepala.pptx', 250, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
        $handoutPdf = UploadedFile::fake()->create('modul-peserta.pdf', 180, 'application/pdf');
        $ringkasanDocx = UploadedFile::fake()->create('ringkasan-materi.docx', 90, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');

        $this->actingAs($operator)
            ->post(route('events.requirements.upload', [$event, $materialReq]), [
                'external_url' => 'https://drive.google.com/drive/folders/materi-sensus-2026',
                'files' => [$slide1, $handoutPdf, $ringkasanDocx],
            ])
            ->assertRedirect();

        $materialReq->refresh()->load('files');
        $this->assertCount(3, $materialReq->files);
        foreach ($materialReq->files as $storedFile) {
            Storage::disk('local')->assertExists($storedFile->file_path);
        }

        // 5. Inertia props expose is_material, external_url, and attached files
        $this->actingAs($viewer)
            ->get(route('events.show', $event))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('events/show')
                ->where('event.requirements.0.is_material', true)
                ->where('event.requirements.0.is_documentation', false)
                ->where('event.requirements.0.external_url', 'https://drive.google.com/drive/folders/materi-sensus-2026')
                ->has('event.requirements.0.files', 3),
            );

        // 6. Operator can remove a single file while preserving remaining files and link
        /** @var EventRequirementFile $firstFile */
        $firstFile = $materialReq->files->firstOrFail();
        $removedPath = $firstFile->file_path;

        $this->actingAs($operator)
            ->delete(route('events.requirements.files.destroy', [$event, $materialReq, $firstFile]))
            ->assertRedirect();

        Storage::disk('local')->assertMissing($removedPath);
        $materialReq->refresh()->load('files');
        $this->assertCount(2, $materialReq->files);
        $this->assertTrue($materialReq->isUploaded());
        $this->assertSame('https://drive.google.com/drive/folders/materi-sensus-2026', $materialReq->external_url);
    }

    public function test_force_checkin_bypasses_qr_scan_and_date_warning_and_records_audit_log(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        $event = Event::factory()->create([
            'satker_id' => $satker->id,
            'event_code' => 'EVT-5271-2026-099',
            'title' => 'Rapat Koordinasi Khusus',
            'event_date' => now()->addDays(2)->toDateString(),
            'status' => EventStatusEnum::ACTIVE,
            'created_by' => $operator->id,
        ]);

        $invitation = Invitation::factory()->create([
            'satker_id' => $satker->id,
            'event_id' => $event->id,
            'invitee_name' => 'Budi Santoso',
            'invite_code' => 'INV-5271-FORCE1',
            'checkin_status' => CheckinStatusEnum::BELUM_HADIR,
        ]);

        // Viewer cannot force check-in
        $this->actingAs($viewer)
            ->post(route('events.verify', $event), [
                'code' => $invitation->invite_code,
                'force_checkin' => true,
            ])
            ->assertForbidden();

        // Operator can force check-in even if event_date is not today
        $this->actingAs($operator)
            ->post(route('events.verify', $event), [
                'code' => $invitation->invite_code,
                'force_checkin' => true,
            ])
            ->assertRedirect()
            ->assertSessionHas('verificationResult.outcome', 'VERIFIED')
            ->assertSessionHas('verificationResult.message', function (string $message): bool {
                return str_contains($message, 'Check-in paksa berhasil');
            });

        $invitation->refresh();
        $this->assertSame(CheckinStatusEnum::HADIR, $invitation->checkin_status);
        $this->assertNotNull($invitation->checkin_at);
        $this->assertSame($operator->id, $invitation->verified_by);

        $auditLog = AuditLog::withoutGlobalScopes()
            ->where('action', 'VERIFY_CHECKIN')
            ->where('entity_id', $invitation->id)
            ->latest('id')
            ->first();

        $this->assertNotNull($auditLog);
        $this->assertTrue((bool) ($auditLog->changes_json['force_checkin'] ?? false));
    }
}
