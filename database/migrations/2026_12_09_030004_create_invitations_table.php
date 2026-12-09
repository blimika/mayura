<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('invitations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->foreignId('visitor_id')->nullable()->constrained('visitors')->nullOnDelete();
            $table->string('invitee_name', 120);
            $table->string('invitee_institution')->nullable();
            $table->string('invitee_phone_wa', 20);
            $table->string('invite_code', 20)->unique();
            $table->string('qr_token', 64)->unique();
            $table->enum('wa_sent_status', ['PENDING', 'SENT', 'FAILED'])->default('PENDING');
            $table->timestamp('wa_sent_at')->nullable();
            $table->enum('checkin_status', ['BELUM_HADIR', 'HADIR'])->default('BELUM_HADIR');
            $table->timestamp('checkin_at')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('invitations');
    }
};
