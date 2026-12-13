<?php

namespace Tests\Feature\Mayura;

use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Enums\RequestChannelEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\ServiceRequestCreatedMail;
use App\Models\RequestTrackingLog;
use App\Models\Satker;
use App\Models\ServiceRequest;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use App\Services\WorkingDayService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PublicRequestAndTrackingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_public_request_submission_requires_document_when_configured_and_generates_ticket_and_wa_queue(): void
    {
        Storage::fake('public');
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram', 'name' => 'BPS Kota Mataram']);
        $requiredService = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Permintaan Data Mikro & Publikasi',
            'sla_days' => 4,
            'requires_document' => true,
        ]);

        $this->get(route('public.requests.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/request')
                ->where('satker.code', '5271')
                ->has('pstServices', 1),
            );

        // Missing required attachment must fail validation
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '+6281234567890',
            'full_name' => 'Siti Aminah',
            'email' => 'siti@bappeda.mataramkota.go.id',
            'gender' => 'P',
            'institution_type' => InstitutionTypeEnum::OPD_PEMERINTAH->value,
            'institution_name' => 'Bappeda Kota Mataram',
            'occupation' => OccupationEnum::ASN->value,
            'service_type_id' => $requiredService->id,
            'subject' => 'Permintaan Data Kemiskinan 2025',
            'description' => 'Mohon data kemiskinan makro tahun 2020-2025.',
        ])->assertSessionHasErrors('attachment');

        $docFile = UploadedFile::fake()->create('surat-permohonan.pdf', 250, 'application/pdf');

        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '+6281234567890',
            'full_name' => 'Siti Aminah',
            'email' => 'siti@bappeda.mataramkota.go.id',
            'gender' => 'P',
            'institution_type' => InstitutionTypeEnum::OPD_PEMERINTAH->value,
            'institution_name' => 'Bappeda Kota Mataram',
            'occupation' => OccupationEnum::ASN->value,
            'service_type_id' => $requiredService->id,
            'subject' => 'Permintaan Data Kemiskinan 2025',
            'description' => 'Mohon data kemiskinan makro tahun 2020-2025.',
            'attachment' => $docFile,
        ])
            ->assertRedirect(route('public.requests.create', $satker))
            ->assertSessionHas('requestReceipt.tracking_pin', '7890');

        $ticket1 = ServiceRequest::withoutGlobalScopes()->firstOrFail();
        $this->assertSame('PST-5271-'.now()->format('Y').'-00001', $ticket1->ticket_number);
        $this->assertSame('7890', $ticket1->tracking_pin);
        $this->assertSame(RequestChannelEnum::ONLINE, $ticket1->channel);
        $this->assertSame(RequestStatusEnum::DIAJUKAN, $ticket1->current_status);
        $expectedDueDate = app(WorkingDayService::class)
            ->addWorkingDays($satker, now(), 4)
            ->toDateString();
        $this->assertSame($expectedDueDate, $ticket1->due_date?->toDateString());
        $this->assertNotNull($ticket1->attachment_url);

        $storedRelative = str_replace('/storage/', '', (string) $ticket1->attachment_url);
        Storage::disk('public')->assertExists($storedRelative);

        // Initial tracking log check
        $initialLog = RequestTrackingLog::query()->where('request_id', $ticket1->id)->firstOrFail();
        $this->assertNull($initialLog->status_from);
        $this->assertSame(RequestStatusEnum::DIAJUKAN, $initialLog->status_to);
        $this->assertSame('Permintaan layanan berhasil diterima sistem.', $initialLog->public_note);
        $this->assertTrue($initialLog->is_visible_to_visitor);

        // WA TIKET_BARU notification check (WA_DRIVER=log sends immediately)
        $waLog = WaNotificationLog::withoutGlobalScopes()->firstOrFail();
        $this->assertSame(WaTemplateTypeEnum::TIKET_BARU, $waLog->template_type);
        $this->assertSame(WaLogStatusEnum::SENT, $waLog->status);
        $this->assertNotNull($waLog->sent_at);
        $this->assertSame('081234567890', $waLog->recipient_phone);
        $this->assertStringContainsString($ticket1->ticket_number, $waLog->message_body);
        $this->assertStringContainsString('7890', $waLog->message_body);
        $this->assertStringContainsString('/mataram/lacak', $waLog->message_body);

        // Email TIKET_BARU notification check (visitor provided email)
        Mail::assertSent(ServiceRequestCreatedMail::class, fn (ServiceRequestCreatedMail $mail): bool => $mail->hasTo('siti@bappeda.mataramkota.go.id')
            && str_contains($mail->envelope()->subject, $ticket1->ticket_number));

        // Second submission reuses visitor (upsert) and increments sequence cleanly
        $secondDoc = UploadedFile::fake()->create('surat-kedua.docx', 180, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        $this->post(route('public.requests.store', $satker), [
            'phone_wa' => '081234567890',
            'full_name' => 'Siti Aminah, M.Si',
            'institution_type' => InstitutionTypeEnum::OPD_PEMERINTAH->value,
            'service_type_id' => $requiredService->id,
            'subject' => 'Permintaan Lanjutan PDRB',
            'description' => 'Butuh seri tahunan PDRB.',
            'attachment' => $secondDoc,
        ])->assertRedirect(route('public.requests.create', $satker));

        $this->assertSame(1, Visitor::withoutGlobalScopes()->where('satker_id', $satker->id)->count());
        $ticket2 = ServiceRequest::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertSame('PST-5271-'.now()->format('Y').'-00002', $ticket2->ticket_number);
    }

    public function test_public_tracking_validates_pin_hides_internal_notes_handles_revision_and_downloads_result(): void
    {
        Storage::fake('public');

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $unit = Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'IPDS', 'name' => 'IPDS']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id, 'unit_id' => $unit->id]);
        $visitor = Visitor::factory()->create(['satker_id' => $satker->id, 'full_name' => 'Budi Santoso', 'phone_wa' => '081555119988']);
        $serviceType = ServiceType::factory()->create(['satker_id' => $satker->id, 'category' => ServiceCategoryEnum::PST]);

        $ticket = ServiceRequest::factory()->create([
            'satker_id' => $satker->id,
            'ticket_number' => 'PST-5271-2026-00015',
            'tracking_pin' => '9988',
            'visitor_id' => $visitor->id,
            'service_type_id' => $serviceType->id,
            'assigned_unit_id' => $unit->id,
            'assigned_to' => $operator->id,
            'current_status' => RequestStatusEnum::PERLU_REVISI,
        ]);

        // Public log visible + internal-only log that MUST NOT appear on public tracing
        RequestTrackingLog::factory()->create([
            'request_id' => $ticket->id,
            'status_from' => RequestStatusEnum::VERIFIKASI_BERKAS,
            'status_to' => RequestStatusEnum::PERLU_REVISI,
            'public_note' => 'Mohon unggah surat pengantar bertanda tangan basah.',
            'internal_note' => 'CATATAN RAHASIA PEGAWAI: Pemohon belum melampirkan surat resmi.',
            'is_visible_to_visitor' => true,
            'updated_by' => $operator->id,
        ]);

        RequestTrackingLog::factory()->create([
            'request_id' => $ticket->id,
            'status_from' => RequestStatusEnum::DIAJUKAN,
            'status_to' => RequestStatusEnum::VERIFIKASI_BERKAS,
            'public_note' => 'Catatan internal tersembunyi.',
            'internal_note' => 'Koordinasi internal IPDS rahasia.',
            'is_visible_to_visitor' => false,
            'updated_by' => $operator->id,
        ]);

        // Wrong PIN rejected
        $this->post(route('public.tracking.lookup', $satker), [
            'ticket_number' => 'PST-5271-2026-00015',
            'tracking_pin' => '0000',
        ])
            ->assertRedirect(route('public.tracking.index', $satker))
            ->assertSessionHasErrors('ticket_number');

        // Correct PIN reveals timeline with strictly public logs and zero internal_note
        $this->post(route('public.tracking.lookup', $satker), [
            'ticket_number' => 'pst-5271-2026-00015',
            'tracking_pin' => '9988',
        ])->assertRedirect(route('public.tracking.index', $satker));

        $this->get(route('public.tracking.index', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/tracking')
                ->where('trackedRequest.ticket_number', 'PST-5271-2026-00015')
                ->where('trackedRequest.current_status', 'PERLU_REVISI')
                ->has('trackedRequest.logs', 1)
                ->where('trackedRequest.logs.0.public_note', 'Mohon unggah surat pengantar bertanda tangan basah.')
                ->where('trackedRequest.logs.0.internal_note', null),
            );

        // Result download blocked before SELESAI
        $this->get(route('public.tracking.download', $satker))->assertNotFound();

        // Visitor uploads revision file & note -> transitions back to VERIFIKASI_BERKAS
        $revisionFile = UploadedFile::fake()->create('revisi-surat.pdf', 150, 'application/pdf');
        $this->post(route('public.tracking.revision', $satker), [
            'ticket_number' => 'PST-5271-2026-00015',
            'tracking_pin' => '9988',
            'revision_note' => 'Surat pengantar resmi sudah kami unggah ulang.',
            'attachment' => $revisionFile,
        ])->assertRedirect(route('public.tracking.index', $satker));

        $ticket->refresh();
        $this->assertSame(RequestStatusEnum::VERIFIKASI_BERKAS, $ticket->current_status);
        $this->assertStringContainsString('revisions/', (string) $ticket->attachment_url);
        Storage::disk('public')->assertExists(str_replace('/storage/', '', (string) $ticket->attachment_url));

        $latestLog = RequestTrackingLog::query()->where('request_id', $ticket->id)->latest('id')->firstOrFail();
        $this->assertSame(RequestStatusEnum::PERLU_REVISI, $latestLog->status_from);
        $this->assertSame(RequestStatusEnum::VERIFIKASI_BERKAS, $latestLog->status_to);
        $this->assertSame('Surat pengantar resmi sudah kami unggah ulang.', $latestLog->public_note);

        // Once SELESAI with result file, download endpoint serves file
        $resultPath = 'service-requests/5271/results/output-data.pdf';
        Storage::disk('public')->put($resultPath, '%PDF-1.4 fake result content');

        $ticket->update([
            'current_status' => RequestStatusEnum::SELESAI,
            'result_file_url' => '/storage/'.$resultPath,
            'completed_at' => now(),
        ]);

        $this->get(route('public.tracking.index', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('trackedRequest.current_status', 'SELESAI')
                ->where('trackedRequest.download_result_url', route('public.tracking.download', $satker)),
            );

        $this->get(route('public.tracking.download', $satker))
            ->assertOk()
            ->assertDownload('hasil-PST-5271-2026-00015.pdf');
    }
}
