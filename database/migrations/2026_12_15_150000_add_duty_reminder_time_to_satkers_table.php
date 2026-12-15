<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->string('duty_reminder_time', 5)->default('07:45')->after('service_end_time');
        });
    }

    public function down(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->dropColumn('duty_reminder_time');
        });
    }
};
