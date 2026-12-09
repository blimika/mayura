<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 60)->nullable()->after('nip');
        });

        /** @var list<string> $used */
        $used = [];
        foreach (DB::table('users')->orderBy('id')->get(['id', 'email']) as $row) {
            $localPart = Str::before((string) $row->email, '@');
            $base = Str::of($localPart !== '' ? $localPart : 'user')
                ->lower()
                ->replaceMatches('/[^a-z0-9._-]+/', '_')
                ->trim('._-')
                ->limit(50, '')
                ->toString();

            if (strlen($base) < 3) {
                $base = 'user_'.$row->id;
            }

            $candidate = $base;
            $suffix = 1;
            while (in_array($candidate, $used, true)) {
                $candidate = $base.'_'.$suffix;
                $suffix++;
            }

            $used[] = $candidate;

            DB::table('users')
                ->where('id', $row->id)
                ->update(['username' => $candidate]);
        }

        Schema::table('users', function (Blueprint $table) {
            $table->string('username', 60)->nullable(false)->unique()->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['username']);
            $table->dropColumn('username');
        });
    }
};
