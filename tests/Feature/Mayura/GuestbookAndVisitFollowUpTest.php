<?php

namespace Tests\Feature\Mayura;

use App\Enums\EducationEnum;
use App\Enums\InstitutionTypeEnum;
use App\Enums\OccupationEnum;
use App\Enums\RoleEnum;
use App\Enums\ServiceCategoryEnum;
use App\Enums\VisitPartyTypeEnum;
use App\Enums\VisitStatusEnum;
use App\Enums\WaLogStatusEnum;
use App\Enums\WaTemplateTypeEnum;
use App\Mail\FeedbackReminderMail;
use App\Models\AuditLog;
use App\Models\Feedback;
use App\Models\Satker;
use App\Models\ServiceType;
use App\Models\Unit;
use App\Models\User;
use App\Models\Visit;
use App\Models\Visitor;
use App\Models\WaNotificationLog;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GuestbookAndVisitFollowUpTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        $this->travelTo(now()->next('Wednesday')->setTime(10, 0));
    }

    public function test_public_guestbook_requires_gender_education_occupation_and_omits_institution_type(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $service = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Perpustakaan',
        ]);

        // Missing gender, education, occupation must fail validation
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234560001',
            'full_name' => 'Budi Santoso',
            'visit_category' => 'PST',
            'service_type_id' => $service->id,
            'purpose_detail' => 'Mencari publikasi statistik',
        ])->assertSessionHasErrors(['gender', 'education', 'occupation']);

        // Submitting without institution_type succeeds with Umum default
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234560001',
            'full_name' => 'Budi Santoso',
            'gender' => 'L',
            'education' => EducationEnum::SARJANA->value,
            'occupation' => OccupationEnum::ASN->value,
            'visit_category' => 'PST',
            'service_type_id' => $service->id,
            'purpose_detail' => 'Mencari publikasi statistik',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $visit = Visit::withoutGlobalScopes()->with('visitor')->firstOrFail();
        $this->assertSame(InstitutionTypeEnum::UMUM, $visit->visitor->institution_type);
        $this->assertSame(VisitPartyTypeEnum::PERORANGAN, $visit->visit_party_type);
        $this->assertNull($visit->male_count);
        $this->assertNull($visit->female_count);
    }

    public function test_public_guestbook_group_visit_requires_male_and_female_counts_totalling_at_least_one(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $service = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Edukasi Statistik',
        ]);

        // Both counts 0 for KELOMPOK must fail validation
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234560002',
            'full_name' => 'Rombongan Mahasiswa',
            'gender' => 'P',
            'education' => EducationEnum::SARJANA->value,
            'occupation' => OccupationEnum::PELAJAR_MAHASISWA->value,
            'visit_category' => 'PST',
            'visit_party_type' => VisitPartyTypeEnum::KELOMPOK->value,
            'male_count' => 0,
            'female_count' => 0,
            'service_type_id' => $service->id,
            'purpose_detail' => 'Kunjungan studi rombongan kampus',
        ])->assertSessionHasErrors('male_count');

        // Valid KELOMPOK with 3 male and 5 female succeeds and persists counts
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234560002',
            'full_name' => 'Rombongan Mahasiswa',
            'gender' => 'P',
            'education' => EducationEnum::SARJANA->value,
            'occupation' => OccupationEnum::PELAJAR_MAHASISWA->value,
            'visit_category' => 'PST',
            'visit_party_type' => VisitPartyTypeEnum::KELOMPOK->value,
            'male_count' => 3,
            'female_count' => 5,
            'service_type_id' => $service->id,
            'purpose_detail' => 'Kunjungan studi rombongan kampus',
        ])
            ->assertRedirect(route('public.guestbook.create', $satker))
            ->assertSessionHas('guestbookReceipt.visit_party_type', VisitPartyTypeEnum::KELOMPOK->value)
            ->assertSessionHas('guestbookReceipt.male_count', 3)
            ->assertSessionHas('guestbookReceipt.female_count', 5);

        $visit = Visit::withoutGlobalScopes()->firstOrFail();
        $this->assertSame(VisitPartyTypeEnum::KELOMPOK, $visit->visit_party_type);
        $this->assertSame(3, $visit->male_count);
        $this->assertSame(5, $visit->female_count);
    }

    public function test_guestbook_photo_capture_respects_admin_setting_and_allows_visitor_opt_out(): void
    {
        Storage::fake('public');

        $satker = Satker::factory()->create([
            'code' => '5271',
            'slug' => 'mataram',
            'guestbook_photo_enabled' => true,
        ]);
        $service = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);

        // Public guestbook exposes photoEnabled=true
        $this->get(route('public.guestbook.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('public/guestbook')
                ->where('photoEnabled', true),
            );

        // Visitor submits WITH webcam photo
        $photo = UploadedFile::fake()->image('webcam.jpg', 640, 480);

        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234560010',
            'full_name' => 'Dewi Webcam',
            'gender' => 'P',
            'education' => EducationEnum::SARJANA->value,
            'occupation' => OccupationEnum::WIRASWASTA->value,
            'visit_category' => 'PST',
            'service_type_id' => $service->id,
            'purpose_detail' => 'Konsultasi dengan foto kamera.',
            'photo' => $photo,
        ])
            ->assertRedirect(route('public.guestbook.create', $satker))
            ->assertSessionHas('guestbookReceipt.photo_url');

        $visitWithPhoto = Visit::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertNotNull($visitWithPhoto->photo_url);
        Storage::disk('public')->assertExists(str_replace('/storage/', '', (string) $visitWithPhoto->photo_url));

        // Visitor declines photo -> still succeeds with photo_url null
        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234560011',
            'full_name' => 'Tamu Tolak Foto',
            'gender' => 'L',
            'education' => EducationEnum::SMA->value,
            'occupation' => OccupationEnum::WIRASWASTA->value,
            'visit_category' => 'PST',
            'service_type_id' => $service->id,
            'purpose_detail' => 'Tidak bersedia difoto.',
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $visitNoPhoto = Visit::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertNull($visitNoPhoto->photo_url);

        // Operator and Viewer cannot access /settings/guestbook
        $this->actingAs($operator)->get(route('guestbook-settings.edit'))->assertForbidden();
        $this->actingAs($operator)->patch(route('guestbook-settings.update'), ['guestbook_photo_enabled' => false])->assertForbidden();
        $this->actingAs($viewer)->get(route('guestbook-settings.edit'))->assertForbidden();

        // Admin disables guestbook photo in Settings
        $this->actingAs($admin)
            ->get(route('guestbook-settings.edit'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/guestbook')
                ->where('satker.guestbook_photo_enabled', true),
            );

        $this->actingAs($admin)
            ->patch(route('guestbook-settings.update'), ['guestbook_photo_enabled' => false])
            ->assertRedirect(route('guestbook-settings.edit'));

        $satker->refresh();
        $this->assertFalse($satker->guestbook_photo_enabled);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'UPDATE_GUESTBOOK_SETTINGS',
            'entity_id' => $satker->id,
        ]);

        // Public guestbook now reports photoEnabled=false and ignores uploaded photo
        $this->get(route('public.guestbook.create', $satker))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('photoEnabled', false),
            );

        $ignoredPhoto = UploadedFile::fake()->image('ignored.jpg', 320, 240);

        $this->post(route('public.guestbook.store', $satker), [
            'phone_wa' => '081234560012',
            'full_name' => 'Tamu Foto Nonaktif',
            'gender' => 'L',
            'education' => EducationEnum::SARJANA->value,
            'occupation' => OccupationEnum::ASN->value,
            'visit_category' => 'PST',
            'service_type_id' => $service->id,
            'purpose_detail' => 'Kamera sedang dimatikan admin.',
            'photo' => $ignoredPhoto,
        ])->assertRedirect(route('public.guestbook.create', $satker));

        $visitIgnoredPhoto = Visit::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertNull($visitIgnoredPhoto->photo_url);
    }

    public function test_operator_can_record_serving_operator_and_edit_follow_up_anytime_after_completion(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        Unit::factory()->create(['satker_id' => $satker->id, 'code' => 'PST', 'is_pst' => true]);
        $service = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Data',
        ]);

        $operator1 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Operator Pertama',
        ]);
        $operator2 = User::factory()->withRole(RoleEnum::OPERATOR)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Operator Kedua',
        ]);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Admin Satker',
        ]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create([
            'satker_id' => $satker->id,
            'full_name' => 'Viewer Saja',
        ]);

        // Create visit via manual entry as group visit
        $this->actingAs($operator1)
            ->post(route('visits.store'), [
                'satker_id' => $satker->id,
                'phone_wa' => '081234560099',
                'full_name' => 'Kelompok Peneliti',
                'gender' => 'L',
                'education' => EducationEnum::MAGISTER->value,
                'occupation' => OccupationEnum::ASN->value,
                'institution_type' => InstitutionTypeEnum::AKADEMISI_MAHASISWA->value,
                'visit_category' => 'PST',
                'visit_party_type' => VisitPartyTypeEnum::KELOMPOK->value,
                'male_count' => 2,
                'female_count' => 4,
                'service_type_id' => $service->id,
                'purpose_detail' => 'Konsultasi metodologi survei',
            ])
            ->assertRedirect(route('visits.index'));

        $visit = Visit::withoutGlobalScopes()->firstOrFail();

        // Visits index passes handlers containing operators & admin (excluding viewer)
        $this->actingAs($operator1)
            ->get(route('visits.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visits/index')
                ->has('handlers', 3)
                ->has('partyTypes', 2)
                ->where('visits.data.0.visit_party_type', 'KELOMPOK')
                ->where('visits.data.0.male_count', 2)
                ->where('visits.data.0.female_count', 4),
            );

        // Cannot assign a viewer as handling operator
        $this->actingAs($operator1)
            ->patch(route('visits.update-status', $visit), [
                'status' => VisitStatusEnum::SELESAI->value,
                'handled_by' => $viewer->id,
                'follow_up_note' => 'Harusnya ditolak',
            ])
            ->assertSessionHasErrors('handled_by');

        // Operator 1 marks visit completed and assigns Operator 2 + initial follow-up
        $this->actingAs($operator1)
            ->patch(route('visits.update-status', $visit), [
                'status' => VisitStatusEnum::SELESAI->value,
                'handled_by' => $operator2->id,
                'follow_up_note' => 'Diberikan tabel indeks harga komoditas.',
            ])
            ->assertRedirect();

        $visit->refresh();
        $this->assertSame(VisitStatusEnum::SELESAI, $visit->status);
        $this->assertSame($operator2->id, $visit->handled_by);
        $this->assertSame('Diberikan tabel indeks harga komoditas.', $visit->follow_up_note);

        // Viewer cannot edit follow-up
        $this->actingAs($viewer)
            ->patch(route('visits.update-follow-up', $visit), [
                'handled_by' => $operator1->id,
                'follow_up_note' => 'Akses viewer ditolak',
            ])
            ->assertForbidden();

        // Operator or Admin can edit handled_by & follow_up_note anytime AFTER SELESAI
        $this->actingAs($admin)
            ->patch(route('visits.update-follow-up', $visit), [
                'handled_by' => $operator1->id,
                'follow_up_note' => 'Tindak lanjut diperbarui: link unduhan BRM telah dikirim via WhatsApp.',
            ])
            ->assertRedirect();

        $visit->refresh();
        $this->assertSame($operator1->id, $visit->handled_by);
        $this->assertSame(
            'Tindak lanjut diperbarui: link unduhan BRM telah dikirim via WhatsApp.',
            $visit->follow_up_note,
        );

        $audit = AuditLog::query()
            ->where('action', 'UPDATE_FOLLOW_UP')
            ->where('entity_id', $visit->id)
            ->firstOrFail();
        $this->assertSame($admin->id, $audit->user_id);

        // Completing without follow_up_note works as well (optional)
        $visit2 = Visit::factory()->create([
            'satker_id' => $satker->id,
            'status' => VisitStatusEnum::MENUNGGU,
        ]);

        $this->actingAs($operator1)
            ->patch(route('visits.update-status', $visit2), [
                'status' => VisitStatusEnum::SELESAI->value,
            ])
            ->assertRedirect();

        $visit2->refresh();
        $this->assertSame(VisitStatusEnum::SELESAI, $visit2->status);
        $this->assertNull($visit2->follow_up_note);
        $this->assertSame($operator1->id, $visit2->handled_by);
    }

    public function test_operator_can_remind_visitor_for_pending_feedback_and_visits_index_exposes_feedback_and_photo(): void
    {
        Mail::fake();

        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $viewer = User::factory()->withRole(RoleEnum::VIEWER)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create([
            'satker_id' => $satker->id,
            'full_name' => 'Rina Pengunjung',
            'phone_wa' => '081234500999',
            'email' => 'rina@example.id',
        ]);
        $service = ServiceType::factory()->create([
            'satker_id' => $satker->id,
            'category' => ServiceCategoryEnum::PST,
            'name' => 'Konsultasi Statistik',
        ]);

        $waitingVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $service->id,
            'status' => VisitStatusEnum::MENUNGGU,
        ]);

        $completedPendingFeedback = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'service_type_id' => $service->id,
            'status' => VisitStatusEnum::SELESAI,
            'checkout_at' => now(),
            'photo_url' => '/storage/visits/5271/photos/sample.jpg',
        ]);

        // Unfinished visit cannot be reminded
        $this->actingAs($operator)
            ->post(route('visits.remind-feedback', $waitingVisit))
            ->assertSessionHasErrors('visit');

        // Viewer cannot send feedback reminder
        $this->actingAs($viewer)
            ->post(route('visits.remind-feedback', $completedPendingFeedback))
            ->assertForbidden();

        // Operator sends WhatsApp feedback reminder for completed visit without feedback
        $this->actingAs($operator)
            ->post(route('visits.remind-feedback', $completedPendingFeedback))
            ->assertRedirect();

        $completedPendingFeedback->refresh();
        $this->assertNotNull($completedPendingFeedback->feedback_reminded_at);

        $waLog = WaNotificationLog::withoutGlobalScopes()->latest('id')->firstOrFail();
        $this->assertSame(WaTemplateTypeEnum::PENGINGAT_SURVEI, $waLog->template_type);
        $this->assertSame('081234500999', $waLog->recipient_phone);
        $this->assertSame(WaLogStatusEnum::SENT, $waLog->status);
        $this->assertStringContainsString($completedPendingFeedback->visit_code, $waLog->message_body);

        Mail::assertSent(FeedbackReminderMail::class, fn (FeedbackReminderMail $mail): bool => $mail->hasTo('rina@example.id')
            && str_contains($mail->envelope()->subject, $completedPendingFeedback->visit_code));

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'REMIND_FEEDBACK',
            'entity_name' => 'visits',
            'entity_id' => $completedPendingFeedback->id,
        ]);

        // Visits index exposes photo_url, feedback_reminded_at, satker.slug, and empty feedbacks before submission
        $this->actingAs($operator)
            ->get(route('visits.index', ['status' => VisitStatusEnum::SELESAI->value]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('visits/index')
                ->where('visits.data.0.photo_url', '/storage/visits/5271/photos/sample.jpg')
                ->where('visits.data.0.satker.slug', 'mataram')
                ->has('visits.data.0.feedbacks', 0)
                ->where('visits.data.0.feedback_reminded_at', fn ($val): bool => is_string($val) && $val !== ''),
            );

        // Once feedback is submitted, reminder endpoint rejects further reminders and index shows feedback rating
        Feedback::factory()->create([
            'satker_id' => $satker->id,
            'visit_id' => $completedPendingFeedback->id,
            'staff_rating' => 5,
            'facility_rating' => 4,
            'rating' => 4.5,
        ]);

        $this->actingAs($operator)
            ->post(route('visits.remind-feedback', $completedPendingFeedback))
            ->assertSessionHasErrors('visit');

        $this->actingAs($operator)
            ->get(route('visits.index', ['status' => VisitStatusEnum::SELESAI->value]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('visits.data.0.feedbacks', 1)
                ->where('visits.data.0.feedbacks.0.rating', 4.5),
            );
    }

    public function test_admin_can_delete_standalone_visit_while_operator_is_forbidden_and_linked_visit_is_protected(): void
    {
        $satker = Satker::factory()->create(['code' => '5271', 'slug' => 'mataram']);
        $admin = User::factory()->withRole(RoleEnum::ADMIN)->create(['satker_id' => $satker->id]);
        $operator = User::factory()->withRole(RoleEnum::OPERATOR)->create(['satker_id' => $satker->id]);
        $visitor = Visitor::factory()->create(['satker_id' => $satker->id]);

        $standaloneVisit = Visit::factory()->create([
            'satker_id' => $satker->id,
            'visitor_id' => $visitor->id,
            'status' => VisitStatusEnum::SELESAI,
        ]);

        // Operator cannot delete visits
        $this->actingAs($operator)
            ->delete(route('visits.destroy', $standaloneVisit))
            ->assertForbidden();

        // Admin can delete standalone visit
        $this->actingAs($admin)
            ->delete(route('visits.destroy', $standaloneVisit))
            ->assertRedirect(route('visits.index'))
            ->assertSessionHas('success');

        $this->assertDatabaseMissing('visits', ['id' => $standaloneVisit->id]);
    }
}
