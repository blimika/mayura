<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_requirements', function (Blueprint $table): void {
            $table->string('external_url', 1000)->nullable()->after('file_size');
        });

        Schema::create('event_requirement_files', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->foreignId('event_requirement_id')->constrained('event_requirements')->cascadeOnDelete();
            $table->string('file_path', 255);
            $table->string('original_filename', 255);
            $table->string('mime_type', 120)->nullable();
            $table->unsignedBigInteger('file_size')->nullable();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('uploaded_at')->nullable();
            $table->timestamps();

            $table->index('event_requirement_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_requirement_files');

        Schema::table('event_requirements', function (Blueprint $table): void {
            $table->dropColumn('external_url');
        });
    }
};
