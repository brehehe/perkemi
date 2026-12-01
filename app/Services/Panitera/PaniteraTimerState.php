<?php

namespace App\Services\Panitera;

use App\Enums\EventStatus;
use App\Events\PaniteraMatchStateUpdated;
use App\Models\Event;
use App\Models\EventCourt;
use App\Models\TournamentMatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PaniteraTimerState
{
    /** @param array<string, mixed> $timerOverrides */
    public function broadcastUpdate(TournamentMatch $match, string $action, array $timerOverrides = []): void
    {
        if (! $match->event_court_id) {
            return;
        }

        $match->loadMissing('matchCategory:id,name,type');
        $match->loadMissing('event:id,status,is_active');
        $serverNow = now();

        PaniteraMatchStateUpdated::dispatch(
            eventId: $match->event_id,
            courtId: (string) $match->event_court_id,
            matchId: $match->id,
            action: $action,
            matchStatus: $match->status,
            callStatus: $match->call_status,
            timer: [...$this->timer($match), ...$timerOverrides],
            serverNow: $serverNow->toIso8601String(),
            serverNowMs: $serverNow->getTimestampMs(),
            publishToSpectators: $match->event !== null && $this->isSpectatorEvent($match->event),
        );
    }

    public function isSpectatorEvent(Event $event): bool
    {
        return $event->is_active || ($event->status instanceof EventStatus && $event->status !== EventStatus::Draft);
    }

    public function courtMatch(Event $event, EventCourt $court, ?string $pinnedMatch = null): ?TournamentMatch
    {
        $query = TournamentMatch::query()
            ->whereBelongsTo($event)
            ->whereBelongsTo($court, 'court')
            ->select([
                'id', 'event_match_category_id', 'status', 'call_status', 'metadata',
                'timer_status', 'timer_started_at', 'timer_started_at_ms',
                'timer_elapsed_seconds', 'timer_elapsed_ms', 'timer_version',
            ])
            ->with('matchCategory:id,name,type');

        if ($pinnedMatch && Str::isUuid($pinnedMatch)) {
            $match = (clone $query)->find($pinnedMatch);
            if ($match) {
                return $match;
            }
        }

        $query->where('is_bye', false);

        return (clone $query)->whereIn('status', ['ready', 'in_progress'])
            ->orderByRaw("CASE WHEN status = 'in_progress' THEN 0 ELSE 1 END")
            ->orderByDesc('called_at')
            ->orderBy('match_sequence')
            ->orderBy('id')
            ->first()
            ?? $query->where('status', 'completed')->latest('updated_at')->orderByDesc('id')->first();
    }

    /** @return array<string, mixed> */
    public function timer(TournamentMatch $match): array
    {
        $elapsed = max(0, (int) $match->timer_elapsed_ms) ?: max(0, (int) $match->timer_elapsed_seconds) * 1000;
        $duration = max(10, (int) data_get($match->metadata, 'panitera.timer_duration_seconds', 120));
        $type = $match->matchCategory?->type;
        $categoryName = (string) $match->matchCategory?->name;
        $isTandoku = Str::contains(Str::lower($categoryName), ['tandoku', 'tunggal']);

        return [
            'status' => $match->timer_status,
            'started_at' => $match->timer_started_at?->toIso8601String(),
            'started_at_ms' => $match->timer_started_at_ms ?: $match->timer_started_at?->getTimestampMs(),
            'elapsed_seconds' => (int) floor($elapsed / 1000),
            'elapsed_ms' => $elapsed,
            'direction' => $type === 'randori' ? 'down' : 'up',
            'category_type' => $type,
            'category_name' => $categoryName,
            'is_tandoku' => $isTandoku,
            'penalty_category' => $isTandoku ? 'Tandoku / Tunggal' : 'Pasangan / Beregu',
            'run_id' => data_get($match->metadata, 'panitera.timer_run_id'),
            'duration_seconds' => $duration,
            'duration_ms' => $duration * 1000,
            'version' => max(0, (int) $match->timer_version),
            'is_finished' => (bool) data_get($match->metadata, 'panitera.finished_at'),
            'finished_at' => data_get($match->metadata, 'panitera.finished_at'),
            'time_penalty' => data_get($match->metadata, 'panitera.time_penalty') !== null
                ? (float) data_get($match->metadata, 'panitera.time_penalty') : null,
        ];
    }

    public function hasExpired(TournamentMatch $match): bool
    {
        return $match->matchCategory?->type === 'randori'
            && $this->elapsedMilliseconds($match) >= $this->timer($match)['duration_ms'];
    }

    public function elapsedMilliseconds(TournamentMatch $match): int
    {
        $timer = $this->timer($match);
        $elapsed = $timer['elapsed_ms'];

        if ($timer['status'] === 'running' && $timer['started_at_ms']) {
            $elapsed += max(0, now()->getTimestampMs() - $timer['started_at_ms']);
        }

        return $timer['direction'] === 'down' ? min($timer['duration_ms'], $elapsed) : $elapsed;
    }

    public function response(Request $request, ?TournamentMatch $match, string $eventId, ?string $courtId, int $observedAtMs): JsonResponse
    {
        $state = [
            'event_id' => $eventId,
            'court_id' => $courtId,
            'match_id' => $match?->id,
            'match_status' => $match?->status,
            'call_status' => $match?->call_status,
            'timer' => $match ? $this->timer($match) : null,
            'observed_at_ms' => $observedAtMs,
        ];
        $sentAt = now()->getTimestampMs();

        return response()->json([
            ...$state,
            'server_received_at_ms' => min($sentAt, (int) round((float) $request->server('REQUEST_TIME_FLOAT', $sentAt / 1000) * 1000)),
            'server_now_ms' => $sentAt,
        ])->header('Cache-Control', 'private, no-store, max-age=0');
    }
}
