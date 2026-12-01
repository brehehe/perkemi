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
        Schema::table('registrations', function (Blueprint $table) {
            $table->index(['event_id', 'created_at', 'id'], 'registrations_event_created_id_idx');
            $table->index(['event_id', 'status', 'created_at', 'id'], 'registrations_event_status_created_idx');
        });

        Schema::table('contingents', function (Blueprint $table) {
            $table->index(['event_id', 'name'], 'contingents_event_name_idx');
            $table->index(['user_id', 'event_id'], 'contingents_user_event_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('registrations', function (Blueprint $table) {
            $table->dropIndex('registrations_event_created_id_idx');
            $table->dropIndex('registrations_event_status_created_idx');
        });

        Schema::table('contingents', function (Blueprint $table) {
            $table->dropIndex('contingents_event_name_idx');
            $table->dropIndex('contingents_user_event_idx');
        });
    }
};
