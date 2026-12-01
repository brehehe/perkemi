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
        Schema::table('events', function (Blueprint $table) {
            $table->string('competition_mode', 30)->default('standard');
            $table->json('festival_config')->nullable();
            $table->index('competition_mode');
        });

        Schema::table('event_match_categories', function (Blueprint $table) {
            $table->smallInteger('embu_composition_count')->nullable();
            $table->smallInteger('max_pool_capacity')->nullable();
        });

        Schema::table('tournament_results', function (Blueprint $table) {
            $table->string('pool', 20)->nullable();
            $table->index(['event_id', 'event_match_category_id', 'pool']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('tournament_results', function (Blueprint $table) {
            $table->dropIndex(['event_id', 'event_match_category_id', 'pool']);
            $table->dropColumn('pool');
        });

        Schema::table('event_match_categories', function (Blueprint $table) {
            $table->dropColumn(['embu_composition_count', 'max_pool_capacity']);
        });

        Schema::table('events', function (Blueprint $table) {
            $table->dropIndex(['competition_mode']);
            $table->dropColumn(['competition_mode', 'festival_config']);
        });
    }
};
