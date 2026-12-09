<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wa_notification_logs', function (Blueprint $table): void {
            $table->string('template_type', 40)->change();
        });

        Schema::table('visits', function (Blueprint $table): void {
            $table->timestamp('feedback_reminded_at')->nullable()->after('checkout_at');
        });
    }

    public function down(): void
    {
        Schema::table('visits', function (Blueprint $table): void {
            $table->dropColumn('feedback_reminded_at');
        });

        Schema::table('wa_notification_logs', function (Blueprint $table): void {
            $table->enum('template_type', ['UNDANGAN', 'TIKET_BARU', 'UPDATE_STATUS', 'TAMU_DATANG'])->change();
        });
    }
};
