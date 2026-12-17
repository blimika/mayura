<?php

use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\Auth\ForcePasswordChangeController;
use App\Http\Controllers\Auth\WhatsAppPasswordResetController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentationController;
use App\Http\Controllers\DutyScheduleController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\FeedbackController;
use App\Http\Controllers\HolidayController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\InvitationController;
use App\Http\Controllers\InvitationVerificationController;
use App\Http\Controllers\InvitationVisitController;
use App\Http\Controllers\MasterSettingsController;
use App\Http\Controllers\MessageTemplateController;
use App\Http\Controllers\NotificationLogController;
use App\Http\Controllers\PublicAboutController;
use App\Http\Controllers\PublicEventCheckinController;
use App\Http\Controllers\PublicEventConfirmationController;
use App\Http\Controllers\PublicGuestbookController;
use App\Http\Controllers\PublicQueueDisplayController;
use App\Http\Controllers\PublicRequestController;
use App\Http\Controllers\PublicShortcutController;
use App\Http\Controllers\PublicTrackingController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\SatkerContextController;
use App\Http\Controllers\SatkerController;
use App\Http\Controllers\ServiceRequestController;
use App\Http\Controllers\ServiceTypeController;
use App\Http\Controllers\SkdRespondentController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\VisitController;
use App\Http\Controllers\VisitorController;
use App\Http\Controllers\VisitorOptionController;
use Illuminate\Support\Facades\Route;

Route::get('/', HomeController::class)->name('home');

Route::get('panduan', [DocumentationController::class, 'guide'])->name('guide.index');
Route::get('panduan/pdf', [DocumentationController::class, 'guidePdf'])->name('guide.pdf');

Route::post('forgot-password/whatsapp', [WhatsAppPasswordResetController::class, 'store'])
    ->middleware(['guest', 'throttle:5,1'])
    ->name('password.whatsapp');

Route::middleware(['auth'])->group(function () {
    Route::get('force-password-change', [ForcePasswordChangeController::class, 'show'])
        ->name('password.force-change');
    Route::put('force-password-change', [ForcePasswordChangeController::class, 'update'])
        ->name('password.force-change.update');
});

Route::middleware(['auth', 'verified', 'password.changed', 'satker.context'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::get('presentasi', [DocumentationController::class, 'presentation'])->name('presentation.index');
    Route::get('presentasi/pdf', [DocumentationController::class, 'presentationPdf'])->name('presentation.pdf');
    Route::get('presentasi/pptx', [DocumentationController::class, 'presentationPptx'])->name('presentation.pptx');

    Route::middleware('multi.satker')->group(function () {
        Route::post('satker-context', [SatkerContextController::class, 'update'])
            ->name('satker-context.update');

        Route::resource('satkers', SatkerController::class)->except(['create', 'show', 'edit']);
    });
    Route::resource('service-types', ServiceTypeController::class)->except(['create', 'show', 'edit']);
    Route::get('users/import-template', [UserController::class, 'downloadTemplate'])
        ->name('users.import-template');
    Route::post('users/import', [UserController::class, 'import'])
        ->name('users.import');
    Route::resource('users', UserController::class)->except(['create', 'show', 'edit']);
    Route::get('master-settings', [MasterSettingsController::class, 'edit'])
        ->name('master-settings.edit');
    Route::patch('master-settings', [MasterSettingsController::class, 'update'])
        ->name('master-settings.update');
    Route::post('master-settings/test-wa', [MasterSettingsController::class, 'testWhatsApp'])
        ->name('master-settings.test-wa');

    Route::get('message-templates', [MessageTemplateController::class, 'index'])
        ->name('message-templates.index');
    Route::put('message-templates/{channel}/{templateKey}', [MessageTemplateController::class, 'update'])
        ->whereIn('channel', ['whatsapp', 'email'])
        ->name('message-templates.update');
    Route::delete('message-templates/{channel}/{templateKey}', [MessageTemplateController::class, 'reset'])
        ->whereIn('channel', ['whatsapp', 'email'])
        ->name('message-templates.reset');

    Route::get('profile-options', [VisitorOptionController::class, 'index'])
        ->name('profile-options.index');
    Route::put('profile-options', [VisitorOptionController::class, 'update'])
        ->name('profile-options.update');
    Route::delete('profile-options/{group}', [VisitorOptionController::class, 'reset'])
        ->whereIn('group', ['occupations', 'educations'])
        ->name('profile-options.reset');

    Route::get('holidays', [HolidayController::class, 'index'])
        ->name('holidays.index');
    Route::post('holidays', [HolidayController::class, 'store'])
        ->name('holidays.store');
    Route::post('holidays/load-presets', [HolidayController::class, 'loadPresets'])
        ->name('holidays.load-presets');
    Route::put('holidays/{holiday}', [HolidayController::class, 'update'])
        ->whereNumber('holiday')
        ->name('holidays.update');
    Route::delete('holidays/{holiday}', [HolidayController::class, 'destroy'])
        ->whereNumber('holiday')
        ->name('holidays.destroy');

    Route::prefix('dashboard')->group(function () {
        Route::get('visitors/lookup', [VisitorController::class, 'internalLookup'])
            ->name('visitors.lookup');
        Route::get('visitors', [VisitorController::class, 'index'])
            ->name('visitors.index');
        Route::get('visitors/{visitor}', [VisitorController::class, 'show'])
            ->whereNumber('visitor')
            ->name('visitors.show');
        Route::put('visitors/{visitor}', [VisitorController::class, 'update'])
            ->whereNumber('visitor')
            ->name('visitors.update');
        Route::delete('visitors/{visitor}', [VisitorController::class, 'destroy'])
            ->whereNumber('visitor')
            ->name('visitors.destroy');

        Route::get('visits', [VisitController::class, 'index'])
            ->name('visits.index');
        Route::post('visits', [VisitController::class, 'store'])
            ->name('visits.store');
        Route::patch('visits/{visit}/status', [VisitController::class, 'updateStatus'])
            ->name('visits.update-status');
        Route::patch('visits/{visit}/follow-up', [VisitController::class, 'updateFollowUp'])
            ->whereNumber('visit')
            ->name('visits.update-follow-up');
        Route::post('visits/{visit}/recall', [VisitController::class, 'recall'])
            ->whereNumber('visit')
            ->name('visits.recall');
        Route::post('visits/{visit}/remind-feedback', [VisitController::class, 'remindFeedback'])
            ->whereNumber('visit')
            ->name('visits.remind-feedback');
        Route::post('visits/{visit}/send-skd', [VisitController::class, 'sendSkd'])
            ->whereNumber('visit')
            ->name('visits.send-skd');
        Route::post('visits/{visit}/escalate', [VisitController::class, 'escalate'])
            ->name('visits.escalate');
        Route::delete('visits/{visit}', [VisitController::class, 'destroy'])
            ->whereNumber('visit')
            ->name('visits.destroy');

        Route::get('duty-schedules', [DutyScheduleController::class, 'index'])
            ->name('duty-schedules.index');
        Route::get('duty-schedules/import-template', [DutyScheduleController::class, 'downloadTemplate'])
            ->name('duty-schedules.import-template');
        Route::post('duty-schedules/import', [DutyScheduleController::class, 'import'])
            ->name('duty-schedules.import');
        Route::post('duty-schedules', [DutyScheduleController::class, 'store'])
            ->name('duty-schedules.store');
        Route::patch('duty-schedules/reminder-time', [DutyScheduleController::class, 'updateReminderTime'])
            ->name('duty-schedules.reminder-time.update');
        Route::delete('duty-schedules/{dutyDate}', [DutyScheduleController::class, 'destroy'])
            ->where('dutyDate', '\d{4}-\d{2}-\d{2}')
            ->name('duty-schedules.destroy');
        Route::post('duty-schedules/{dutyDate}/notify', [DutyScheduleController::class, 'notify'])
            ->where('dutyDate', '\d{4}-\d{2}-\d{2}')
            ->name('duty-schedules.notify');
        Route::post('duty-schedules/{dutyDate}/holiday', [DutyScheduleController::class, 'markHoliday'])
            ->where('dutyDate', '\d{4}-\d{2}-\d{2}')
            ->name('duty-schedules.holiday.store');
        Route::delete('duty-schedules/{dutyDate}/holiday', [DutyScheduleController::class, 'cancelHoliday'])
            ->where('dutyDate', '\d{4}-\d{2}-\d{2}')
            ->name('duty-schedules.holiday.destroy');

        Route::get('events', [EventController::class, 'index'])
            ->name('events.index');
        Route::get('events/invitation-visits', InvitationVisitController::class)
            ->name('events.invitation-visits');
        Route::post('events', [EventController::class, 'store'])
            ->name('events.store');
        Route::get('events/{event}', [EventController::class, 'show'])
            ->whereNumber('event')
            ->name('events.show');
        Route::put('events/{event}', [EventController::class, 'update'])
            ->whereNumber('event')
            ->name('events.update');
        Route::delete('events/{event}', [EventController::class, 'destroy'])
            ->whereNumber('event')
            ->name('events.destroy');
        Route::get('events/{event}/attendance-pdf', [EventController::class, 'attendancePdf'])
            ->whereNumber('event')
            ->name('events.attendance-pdf');
        Route::post('events/{event}/complete', [EventController::class, 'complete'])
            ->whereNumber('event')
            ->name('events.complete');
        Route::post('events/{event}/verify', [InvitationVerificationController::class, 'verifyForEvent'])
            ->whereNumber('event')
            ->name('events.verify');
        Route::post('events/{event}/institution-quotas', [EventController::class, 'storeInstitutionQuota'])
            ->whereNumber('event')
            ->name('events.institution-quotas.store');
        Route::delete('events/{event}/institution-quotas/{quota}', [EventController::class, 'destroyInstitutionQuota'])
            ->whereNumber('event')
            ->whereNumber('quota')
            ->name('events.institution-quotas.destroy');
        Route::patch('events/{event}/institution-lock', [EventController::class, 'toggleInstitutionLock'])
            ->whereNumber('event')
            ->name('events.institution-lock.toggle');
        Route::patch('events/{event}/pdf-columns', [EventController::class, 'updateAttendancePdfColumns'])
            ->whereNumber('event')
            ->name('events.pdf-columns.update');
        Route::get('events/{event}/list-maker-signature', [EventController::class, 'showListMakerSignature'])
            ->whereNumber('event')
            ->name('events.list-maker-signature.show');
        Route::post('events/{event}/list-maker-signature', [EventController::class, 'storeListMakerSignature'])
            ->whereNumber('event')
            ->name('events.list-maker-signature.store');
        Route::delete('events/{event}/list-maker-signature', [EventController::class, 'destroyListMakerSignature'])
            ->whereNumber('event')
            ->name('events.list-maker-signature.destroy');

        Route::post('events/{event}/requirements', [EventController::class, 'storeRequirement'])
            ->whereNumber('event')
            ->name('events.requirements.store');
        Route::post('events/{event}/requirements/{requirement}/upload', [EventController::class, 'uploadRequirement'])
            ->whereNumber('event')
            ->whereNumber('requirement')
            ->name('events.requirements.upload');
        Route::get('events/{event}/requirements/{requirement}/download', [EventController::class, 'downloadRequirement'])
            ->whereNumber('event')
            ->whereNumber('requirement')
            ->name('events.requirements.download');
        Route::get('events/{event}/requirements/{requirement}/files/{requirementFile}', [EventController::class, 'downloadRequirementFile'])
            ->whereNumber('event')
            ->whereNumber('requirement')
            ->whereNumber('requirementFile')
            ->name('events.requirements.files.download');
        Route::delete('events/{event}/requirements/{requirement}/files/{requirementFile}', [EventController::class, 'destroyRequirementFileItem'])
            ->whereNumber('event')
            ->whereNumber('requirement')
            ->whereNumber('requirementFile')
            ->name('events.requirements.files.destroy');
        Route::delete('events/{event}/requirements/{requirement}/file', [EventController::class, 'deleteRequirementFile'])
            ->whereNumber('event')
            ->whereNumber('requirement')
            ->name('events.requirements.delete-file');
        Route::delete('events/{event}/requirements/{requirement}', [EventController::class, 'destroyRequirement'])
            ->whereNumber('event')
            ->whereNumber('requirement')
            ->name('events.requirements.destroy');

        Route::post('events/{event}/invitations', [InvitationController::class, 'store'])
            ->whereNumber('event')
            ->name('events.invitations.store');
        Route::post('events/{event}/invitations/import', [InvitationController::class, 'import'])
            ->whereNumber('event')
            ->name('events.invitations.import');
        Route::post('events/{event}/invitations/queue-wa-all', [InvitationController::class, 'queueAllWa'])
            ->whereNumber('event')
            ->name('events.invitations.queue-wa-all');

        Route::get('invitations/verify', [InvitationVerificationController::class, 'index'])
            ->name('invitations.verify');
        Route::post('invitations/verify', [InvitationVerificationController::class, 'store'])
            ->name('invitations.verify.store');
        Route::get('invitations/import-template', [InvitationController::class, 'downloadTemplate'])
            ->name('invitations.import-template');

        Route::get('invitations/{invitation}/qr', [InvitationController::class, 'qr'])
            ->whereNumber('invitation')
            ->name('invitations.qr');
        Route::post('invitations/{invitation}/queue-wa', [InvitationController::class, 'queueWa'])
            ->whereNumber('invitation')
            ->name('invitations.queue-wa');
        Route::get('invitations/{invitation}/signature', [InvitationController::class, 'showSignature'])
            ->whereNumber('invitation')
            ->name('invitations.signature.show');
        Route::post('invitations/{invitation}/signature', [InvitationController::class, 'storeSignature'])
            ->whereNumber('invitation')
            ->name('invitations.signature.store');
        Route::delete('invitations/{invitation}', [InvitationController::class, 'destroy'])
            ->whereNumber('invitation')
            ->name('invitations.destroy');

        Route::get('requests', [ServiceRequestController::class, 'index'])
            ->name('requests.index');
        Route::get('requests/{serviceRequest}', [ServiceRequestController::class, 'show'])
            ->whereNumber('serviceRequest')
            ->name('requests.show');
        Route::patch('requests/{serviceRequest}/assign', [ServiceRequestController::class, 'assign'])
            ->whereNumber('serviceRequest')
            ->name('requests.assign');
        Route::post('requests/{serviceRequest}/claim', [ServiceRequestController::class, 'claim'])
            ->whereNumber('serviceRequest')
            ->name('requests.claim');
        Route::post('requests/{serviceRequest}/status', [ServiceRequestController::class, 'updateStatus'])
            ->whereNumber('serviceRequest')
            ->name('requests.update-status');
        Route::post('requests/{serviceRequest}/send-skd', [ServiceRequestController::class, 'sendSkd'])
            ->whereNumber('serviceRequest')
            ->name('requests.send-skd');
        Route::post('requests/{serviceRequest}/remind-feedback', [ServiceRequestController::class, 'remindFeedback'])
            ->whereNumber('serviceRequest')
            ->name('requests.remind-feedback');
        Route::get('requests/{serviceRequest}/files/{type}', [ServiceRequestController::class, 'downloadFile'])
            ->whereNumber('serviceRequest')
            ->whereIn('type', ['attachment', 'result'])
            ->name('requests.file');
        Route::delete('requests/{serviceRequest}', [ServiceRequestController::class, 'destroy'])
            ->whereNumber('serviceRequest')
            ->name('requests.destroy');

        Route::get('skd-respondents', [SkdRespondentController::class, 'index'])
            ->name('skd-respondents.index');
        Route::get('skd-respondents/random-candidates', [SkdRespondentController::class, 'randomCandidates'])
            ->name('skd-respondents.random-candidates');
        Route::post('skd-respondents/send-batch', [SkdRespondentController::class, 'sendBatch'])
            ->name('skd-respondents.send-batch');
        Route::get('skd-respondents/export', [SkdRespondentController::class, 'export'])
            ->name('skd-respondents.export');
        Route::delete('skd-respondents/{source}/{id}', [SkdRespondentController::class, 'unflag'])
            ->whereIn('source', ['VISIT', 'SERVICE_REQUEST'])
            ->whereNumber('id')
            ->name('skd-respondents.unflag');

        Route::get('notifications', [NotificationLogController::class, 'index'])
            ->name('notifications.index');
        Route::post('notifications/{waNotificationLog}/retry', [NotificationLogController::class, 'retry'])
            ->whereNumber('waNotificationLog')
            ->name('notifications.retry');

        Route::get('audit-logs', [AuditLogController::class, 'index'])
            ->name('audit-logs.index');

        Route::get('reports', [ReportController::class, 'index'])
            ->name('reports.index');
        Route::get('reports/export', [ReportController::class, 'export'])
            ->name('reports.export');
    });
});

Route::get('undangan/qr/{token}.png', [InvitationController::class, 'publicQrPng'])
    ->where('token', '[A-Za-z0-9]{40}')
    ->name('public.invitations.qr-png');
Route::get('undangan/dokumen/{token}', [InvitationController::class, 'publicOfficialDocument'])
    ->where('token', '[A-Za-z0-9]{40}')
    ->name('public.invitations.official-document');
Route::get('undangan/konfirmasi/{eventCode}', [PublicEventConfirmationController::class, 'show'])
    ->name('public.event-confirmation.show');
Route::post('undangan/konfirmasi/{eventCode}', [PublicEventConfirmationController::class, 'store'])
    ->middleware('throttle:20,1')
    ->name('public.event-confirmation.store');
Route::get('undangan/presensi/{eventCode}', [PublicEventCheckinController::class, 'show'])
    ->name('public.event-checkin.show');
Route::post('undangan/presensi/{eventCode}', [PublicEventCheckinController::class, 'store'])
    ->middleware('throttle:30,1')
    ->name('public.event-checkin.store');
Route::post('undangan/presensi/{eventCode}/signature', [PublicEventCheckinController::class, 'storeSignature'])
    ->middleware('throttle:30,1')
    ->name('public.event-checkin.signature');
Route::get('undangan/presensi/{eventCode}/qr', [PublicEventCheckinController::class, 'qr'])
    ->name('public.event-checkin.qr');

Route::get('display-antrian', [PublicShortcutController::class, 'queueDisplay'])
    ->name('public.shortcut.queue-display');
Route::get('buku-tamu', [PublicShortcutController::class, 'guestbook'])
    ->name('public.shortcut.guestbook');
Route::get('permintaan', [PublicShortcutController::class, 'requests'])
    ->name('public.shortcut.requests');
Route::get('lacak', [PublicShortcutController::class, 'tracking'])
    ->name('public.shortcut.tracking');
Route::get('survei', [PublicShortcutController::class, 'feedback'])
    ->name('public.shortcut.feedback');
Route::get('tentang', [PublicShortcutController::class, 'about'])
    ->name('public.shortcut.about');

Route::prefix('{satker:slug}')->middleware('satker.public')->group(function () {
    Route::get('api/visitors/lookup', [VisitorController::class, 'lookup'])
        ->middleware('throttle:60,1')
        ->name('public.visitors.lookup');

    Route::get('display-antrian', [PublicQueueDisplayController::class, 'show'])
        ->name('public.queue-display.show');
    Route::get('api/queue-status', [PublicQueueDisplayController::class, 'status'])
        ->middleware('throttle:120,1')
        ->name('public.queue-display.status');

    Route::get('buku-tamu', [PublicGuestbookController::class, 'create'])
        ->name('public.guestbook.create');
    Route::post('buku-tamu', [PublicGuestbookController::class, 'store'])
        ->name('public.guestbook.store');

    Route::get('permintaan', [PublicRequestController::class, 'create'])
        ->name('public.requests.create');
    Route::post('permintaan', [PublicRequestController::class, 'store'])
        ->middleware('throttle:20,1')
        ->name('public.requests.store');

    Route::get('lacak', [PublicTrackingController::class, 'index'])
        ->name('public.tracking.index');
    Route::post('lacak', [PublicTrackingController::class, 'lookup'])
        ->middleware('throttle:20,1')
        ->name('public.tracking.lookup');
    Route::post('lacak/revisi', [PublicTrackingController::class, 'submitRevision'])
        ->middleware('throttle:15,1')
        ->name('public.tracking.revision');
    Route::get('lacak/unduh', [PublicTrackingController::class, 'downloadResult'])
        ->name('public.tracking.download');

    Route::get('survei', [FeedbackController::class, 'create'])
        ->name('public.feedback.create');
    Route::post('survei', [FeedbackController::class, 'store'])
        ->middleware('throttle:20,1')
        ->name('public.feedback.store');
    Route::put('survei', [FeedbackController::class, 'update'])
        ->middleware('throttle:20,1')
        ->name('public.feedback.update');

    Route::get('tentang', [PublicAboutController::class, 'show'])
        ->name('public.about.show');
});

require __DIR__.'/settings.php';
