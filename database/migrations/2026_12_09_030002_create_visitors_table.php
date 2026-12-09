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
        Schema::create('visitors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->string('full_name', 120);
            $table->string('phone_wa', 20);
            $table->string('email')->nullable();
            $table->enum('gender', ['L', 'P'])->nullable();
            $table->enum('institution_type', [
                'OPD/Pemerintah',
                'Akademisi/Mahasiswa',
                'Swasta',
                'Media',
                'Umum',
            ]);
            $table->string('institution_name')->nullable();
            $table->string('occupation')->nullable();
            $table->timestamps();

            $table->unique(['satker_id', 'phone_wa']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('visitors');
    }
};
