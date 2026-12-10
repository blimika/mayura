<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('message_templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('satker_id')->constrained('satkers')->cascadeOnDelete();
            $table->string('channel', 20);
            $table->string('template_key', 60);
            $table->string('subject', 255)->nullable();
            $table->text('body');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['satker_id', 'channel', 'template_key'], 'message_templates_satker_channel_key_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('message_templates');
    }
};
