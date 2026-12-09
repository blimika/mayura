<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->string('app_name', 120)->nullable()->after('name');
            $table->string('email', 150)->nullable()->after('phone');
            $table->string('wa_gateway_url', 500)->nullable()->after('guestbook_photo_enabled');
            $table->text('wa_gateway_api_key')->nullable()->after('wa_gateway_url');
        });
    }

    public function down(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->dropColumn([
                'app_name',
                'email',
                'wa_gateway_url',
                'wa_gateway_api_key',
            ]);
        });
    }
};
