<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('satkers', function (Blueprint $table): void {
            $table->string('skd_survey_url', 500)->nullable()->after('wa_gateway_api_key');
            $table->string('bps_website_url', 500)->nullable()->after('skd_survey_url');
        });

        Schema::table('visits', function (Blueprint $table): void {
            $table->boolean('is_skd_respondent')->default(false)->index()->after('feedback_reminded_at');
            $table->timestamp('skd_sent_at')->nullable()->after('is_skd_respondent');
            $table->unsignedSmallInteger('skd_sent_count')->default(0)->after('skd_sent_at');
            $table->foreignId('skd_flagged_by')
                ->nullable()
                ->after('skd_sent_count')
                ->constrained('users')
                ->nullOnDelete();
        });

        Schema::table('service_requests', function (Blueprint $table): void {
            $table->boolean('is_skd_respondent')->default(false)->index()->after('completed_at');
            $table->timestamp('skd_sent_at')->nullable()->after('is_skd_respondent');
            $table->unsignedSmallInteger('skd_sent_count')->default(0)->after('skd_sent_at');
            $table->foreignId('skd_flagged_by')
                ->nullable()
                ->after('skd_sent_count')
                ->constrained('users')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('service_requests', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('skd_flagged_by');
            $table->dropColumn([
                'is_skd_respondent',
                'skd_sent_at',
                'skd_sent_count',
            ]);
        });

        Schema::table('visits', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('skd_flagged_by');
            $table->dropColumn([
                'is_skd_respondent',
                'skd_sent_at',
                'skd_sent_count',
            ]);
        });

        Schema::table('satkers', function (Blueprint $table): void {
            $table->dropColumn([
                'skd_survey_url',
                'bps_website_url',
            ]);
        });
    }
};
