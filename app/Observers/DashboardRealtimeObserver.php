<?php

namespace App\Observers;

use App\Events\DashboardSummaryUpdated;
use App\Models\Athlete;
use App\Models\EventMatchCategory;
use App\Models\TournamentDrawing;
use App\Models\TournamentMatch;
use App\Services\Admin\DashboardMetricsService;
use Illuminate\Database\Eloquent\Model;

class DashboardRealtimeObserver
{
    public function saved(Model $model): void
    {
        if (! $this->affectsDashboard($model)) {
            return;
        }

        $this->broadcast($model);
    }

    public function deleted(Model $model): void
    {
        $this->broadcast($model);
    }

    private function broadcast(Model $model): void
    {
        $eventId = $model instanceof Athlete
            ? $model->contingent()->value('event_id')
            : $model->getAttribute('event_id');

        if (is_string($eventId) && $eventId !== '') {
            DashboardMetricsService::clearCache($eventId);
            DashboardSummaryUpdated::dispatch($eventId);
        }
    }

    private function affectsDashboard(Model $model): bool
    {
        if ($model instanceof TournamentMatch) {
            return $model->wasChanged([
                'event_id',
                'event_court_id',
                'rundown_id',
                'scheduled_start_at',
                'scheduled_end_at',
                'is_bye',
            ]);
        }

        if ($model instanceof TournamentDrawing) {
            return $model->wasChanged(['event_id', 'event_match_category_id', 'status']);
        }

        if ($model instanceof EventMatchCategory) {
            return $model->wasChanged(['event_id', 'merged_into_id', 'is_active']);
        }

        return true;
    }
}
