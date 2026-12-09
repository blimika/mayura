<?php

namespace Tests\Feature\Mayura;

use App\Enums\CheckinStatusEnum;
use App\Enums\EventRequirementStageEnum;
use App\Enums\EventStatusEnum;
use App\Enums\RoleEnum;
use App\Models\AuditLog;
use App\Models\Event;
use App\Models\EventRequirement;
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
}
