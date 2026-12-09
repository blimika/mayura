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
            $table->string('queue_number', 20)->nullable()->after('visit_code');
            $table->json('custom_answers')->nullable()->after('purpose_detail');

            $table->index(
                ['satker_id', 'visit_category', 'checkin_at'],
                'visits_satker_category_checkin_idx',
            );
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('visits', function (Blueprint $table) {
            $table->dropIndex('visits_satker_category_checkin_idx');
            $table->dropColumn(['queue_number', 'custom_answers']);
        });
    }
};
