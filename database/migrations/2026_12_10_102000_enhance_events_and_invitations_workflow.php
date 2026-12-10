<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->unsignedInteger('max_participants')->nullable()->after('unit_id');
            $table->string('invitation_mode', 20)->default('DIRECT')->after('max_participants');
            $table->boolean('lock_institutions')->default(true)->after('invitation_mode');
            $table->json('attendance_pdf_columns')->nullable()->after('lock_institutions');
        });

        Schema::create('event_institution_quotas', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('institution_name', 255);
            $table->unsignedInteger('quota')->default(1);
            $table->timestamps();

            $table->unique(['event_id', 'institution_name']);
            $table->index('event_id');
        });

        Schema::table('invitations', function (Blueprint $table): void {
            $table->foreignId('event_institution_quota_id')
                ->nullable()
                ->after('event_id')
                ->constrained('event_institution_quotas')
                ->nullOnDelete();
            $table->string('invitee_gender', 1)->nullable()->after('invitee_name');
            $table->string('invitee_position', 150)->nullable()->after('invitee_institution');
            $table->string('invitee_email', 150)->nullable()->after('invitee_phone_wa');
            $table->timestamp('email_sent_at')->nullable()->after('wa_sent_at');
            $table->timestamp('confirmed_at')->nullable()->after('email_sent_at');
            $table->string('signature_path', 255)->nullable()->after('verified_by');
            $table->timestamp('signed_at')->nullable()->after('signature_path');
        });
    }

    public function down(): void
    {
        Schema::table('invitations', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('event_institution_quota_id');
            $table->dropColumn([
                'invitee_gender',
                'invitee_position',
                'invitee_email',
                'email_sent_at',
                'confirmed_at',
                'signature_path',
                'signed_at',
            ]);
        });

        Schema::dropIfExists('event_institution_quotas');

        Schema::table('events', function (Blueprint $table): void {
            $table->dropColumn([
                'max_participants',
                'invitation_mode',
                'lock_institutions',
                'attendance_pdf_columns',
            ]);
        });
    }
};
