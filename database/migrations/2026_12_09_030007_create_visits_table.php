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
        Schema::create('visits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->string('visit_code', 35)->unique();
            $table->foreignId('visitor_id')->constrained('visitors')->restrictOnDelete();
            $table->enum('visit_category', ['PST', 'URUSAN_KANTOR', 'UNDANGAN']);
            $table->foreignId('service_type_id')->nullable()->constrained('service_types')->nullOnDelete();
            $table->foreignId('invitation_id')->nullable()->constrained('invitations')->nullOnDelete();
            $table->foreignId('target_unit_id')->nullable()->constrained('units')->nullOnDelete();
            $table->foreignId('target_employee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->text('purpose_detail')->nullable();
            $table->string('photo_url')->nullable();
            $table->enum('status', ['MENUNGGU', 'DILAYANI', 'SELESAI', 'BATAL'])->default('MENUNGGU');
            $table->foreignId('linked_request_id')->nullable()->constrained('service_requests')->nullOnDelete();
            $table->timestamp('checkin_at')->useCurrent();
            $table->timestamp('checkout_at')->nullable();
            $table->foreignId('handled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('visits');
    }
};
