<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('visits', function (Blueprint $table) {
            $table->timestamp('served_at')->nullable()->after('called_at');
        });

        DB::table('visits')
            ->whereNull('served_at')
            ->whereNotNull('called_at')
            ->update(['served_at' => DB::raw('called_at')]);
    }

    public function down(): void
    {
        Schema::table('visits', function (Blueprint $table) {
            $table->dropColumn('served_at');
        });
    }
};
