<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('duty_schedules', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->date('duty_date');
            $table->string('duty_role', 30);
            $table->unsignedTinyInteger('slot_number')->default(1);
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('notes', 255)->nullable();
            $table->timestamp('notified_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['satker_id', 'duty_date', 'duty_role', 'slot_number'], 'duty_schedules_satker_date_role_slot_unique');
            $table->unique(['satker_id', 'duty_date', 'user_id'], 'duty_schedules_satker_date_user_unique');
            $table->index(['satker_id', 'duty_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('duty_schedules');
    }
};
