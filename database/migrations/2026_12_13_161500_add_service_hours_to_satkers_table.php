<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->string('service_start_time', 5)->default('08:00')->after('bps_website_url');
            $table->string('service_end_time', 5)->default('16:00')->after('service_start_time');
        });
    }

    public function down(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->dropColumn(['service_start_time', 'service_end_time']);
        });
    }
};
