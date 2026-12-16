<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->string('attendance_pdf_place', 120)
                ->nullable()
                ->after('list_maker_id');
            $table->date('attendance_pdf_date')
                ->nullable()
                ->after('attendance_pdf_place');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table): void {
            $table->dropColumn([
                'attendance_pdf_place',
                'attendance_pdf_date',
            ]);
        });
    }
};
