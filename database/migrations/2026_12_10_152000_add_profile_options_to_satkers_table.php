<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->json('occupation_options')->nullable()->after('guestbook_photo_enabled');
            $table->json('education_options')->nullable()->after('occupation_options');
        });

        Schema::table('visitors', function (Blueprint $table): void {
            $table->string('occupation', 80)->nullable()->change();
            $table->string('education', 80)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->dropColumn(['occupation_options', 'education_options']);
        });

        Schema::table('visitors', function (Blueprint $table): void {
            $table->string('occupation', 60)->nullable()->change();
            $table->string('education', 40)->nullable()->change();
        });
    }
};
