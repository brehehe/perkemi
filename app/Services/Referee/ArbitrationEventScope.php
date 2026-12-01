<?php

namespace App\Services\Referee;

use App\Models\Event;
use App\Services\Admin\DashboardEventAccessService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class ArbitrationEventScope
{
    public function __construct(private DashboardEventAccessService $access) {}

    public function resolve(Request $request, ?string $fallbackEventId = null): ?Event
    {
        $eventId = $request->input('event_id');
        abort_unless($eventId === null || is_string($eventId), 404, 'Event tidak ditemukan.');

        $eventId = trim((string) $eventId);
        $eventId = in_array($eventId, ['', 'all'], true) ? null : $eventId;
        abort_unless($eventId === null || Str::isUuid($eventId), 404, 'Event tidak ditemukan.');

        $tenantEvent = $request->attributes->get('tenantEvent');
        if ($tenantEvent instanceof Event) {
            abort_if($eventId !== null && $eventId !== $tenantEvent->id, 404);

            return $tenantEvent;
        }

        $query = $this->query($request);
        $eventId ??= $fallbackEventId;

        return $eventId === null ? $query->first() : $query->findOrFail($eventId);
    }

    /** @return Collection<int, array<string, mixed>> */
    public function options(Request $request): Collection
    {
        return $this->query($request)
            ->get(['id', 'name', 'city', 'start_date', 'end_date', 'status', 'is_active'])
            ->map(fn (Event $event): array => [
                'id' => $event->id,
                'name' => $event->name,
                'city' => $event->city,
                'date_label' => $event->start_date?->translatedFormat('d M Y').' – '.$event->end_date?->translatedFormat('d M Y'),
                'status_label' => $event->status->label(),
                'is_active' => (bool) $event->is_active,
            ]);
    }

    /** @return Builder<Event> */
    private function query(Request $request): Builder
    {
        $query = Event::query()->orderByDesc('is_active')->orderByDesc('start_date')->orderByDesc('id');
        $tenantEvent = $request->attributes->get('tenantEvent');
        if ($tenantEvent instanceof Event) {
            return $query->whereKey($tenantEvent->id);
        }

        $user = $request->user();
        abort_unless($user, 403);
        if ($user->hasAnyRole(['Super Admin', 'Admin'])) {
            return $query;
        }

        return $query->where(function (Builder $scope) use ($user): void {
            $scope->whereIn('events.id', $this->access->assignedQueryFor($user)->select('events.id'));

            if ($user->hasAnyRole(['Arbitrase', 'Pertandingan'])) {
                $scope->orWhere('events.is_active', true);
            }

            if ($user->hasRole('Wasit') && filled($user->email)) {
                $scope->orWhereHas('referees', fn (Builder $referees) => $referees->whereRaw('LOWER(referees.email) = ?', [mb_strtolower($user->email)]));
            }
        });
    }
}
