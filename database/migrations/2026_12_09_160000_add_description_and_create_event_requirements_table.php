<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->text('description')->nullable()->after('title');
        });

        Schema::create('event_requirements', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->foreignId('event_id')->constrained('events')->cascadeOnDelete();
            $table->string('title', 150);
            $table->string('category', 40)->default('CUSTOM');
            $table->string('stage', 20)->default('PRE_EVENT');
            $table->boolean('is_required')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->string('file_path', 255)->nullable();
            $table->string('original_filename', 255)->nullable();
            $table->string('mime_type', 120)->nullable();
            $table->unsignedBigInteger('file_size')->nullable();
            $table->string('notes', 500)->nullable();
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('uploaded_at')->nullable();
            $table->timestamps();

            $table->index(['event_id', 'sort_order']);
            $table->index(['satker_id', 'stage']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_requirements');

        Schema::table('events', function (Blueprint $table): void {
            $table->dropColumn('description');
        });
    }
};
