<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('visitors')
            ->whereNotNull('occupation')
            ->whereNotIn('occupation', [
                'Tidak/Belum Bekerja',
                'Pelajar/Mahasiswa',
                'ASN',
                'TNI/POLRI',
                'Wiraswasta',
                'Lainnya',
            ])
            ->update(['occupation' => 'Lainnya']);

        Schema::table('visitors', function (Blueprint $table) {
            $table->string('email', 120)->nullable()->change();
            $table->unsignedSmallInteger('birth_year')->nullable()->after('gender');
            $table->string('occupation', 60)->nullable()->change();
            $table->string('education', 40)->nullable()->after('occupation');
            $table->text('address')->nullable()->after('education');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('visitors', function (Blueprint $table) {
            $table->dropColumn(['birth_year', 'education', 'address']);
            $table->string('email')->nullable()->change();
            $table->string('occupation')->nullable()->change();
        });
    }
};
