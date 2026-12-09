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
        Schema::create('service_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->string('ticket_number', 35)->unique();
            $table->string('tracking_pin', 10);
            $table->foreignId('visitor_id')->constrained('visitors')->restrictOnDelete();
            $table->enum('channel', ['ONLINE', 'WALK_IN_PST', 'WHATSAPP']);
            $table->foreignId('service_type_id')->constrained('service_types')->restrictOnDelete();
            $table->string('subject', 200);
            $table->text('description');
            $table->string('attachment_url')->nullable();
            $table->foreignId('assigned_unit_id')->nullable()->constrained('units')->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('current_status', [
                'DIAJUKAN',
                'VERIFIKASI_BERKAS',
                'PERLU_REVISI',
                'DIPROSES',
                'MENUNGGU_PERSETUJUAN',
                'SELESAI',
                'DITOLAK',
            ])->default('DIAJUKAN');
            $table->date('due_date')->nullable();
            $table->string('result_file_url')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('service_requests');
    }
};
