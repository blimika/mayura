<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('feedbacks', function (Blueprint $table): void {
            $table->decimal('rating', 3, 2)->change();
            $table->unsignedTinyInteger('staff_rating')->nullable()->after('rating');
            $table->unsignedTinyInteger('facility_rating')->nullable()->after('staff_rating');
        });

        DB::table('feedbacks')
            ->whereNull('staff_rating')
            ->update([
                'staff_rating' => DB::raw('rating'),
                'facility_rating' => DB::raw('rating'),
            ]);
    }

    public function down(): void
    {
        Schema::table('feedbacks', function (Blueprint $table): void {
            $table->dropColumn(['staff_rating', 'facility_rating']);
            $table->unsignedTinyInteger('rating')->change();
        });
    }
};
