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
        Schema::table('visits', function (Blueprint $table) {
            $table->string('visit_party_type', 20)->default('PERORANGAN')->after('visit_category');
            $table->unsignedSmallInteger('male_count')->nullable()->after('visit_party_type');
            $table->unsignedSmallInteger('female_count')->nullable()->after('male_count');
            $table->text('follow_up_note')->nullable()->after('purpose_detail');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('visits', function (Blueprint $table) {
            $table->dropColumn([
                'visit_party_type',
                'male_count',
                'female_count',
                'follow_up_note',
            ]);
        });
    }
};
