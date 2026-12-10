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
        Schema::table('wa_notification_logs', function (Blueprint $table): void {
            $table->string('file_url', 1000)->nullable()->after('message_body');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('wa_notification_logs', function (Blueprint $table): void {
            $table->dropColumn('file_url');
        });
    }
};
