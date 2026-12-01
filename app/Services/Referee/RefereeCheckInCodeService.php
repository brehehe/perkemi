<?php

namespace App\Services\Referee;

use App\Models\Event;
use App\Models\EventCourt;
use App\Models\RefereeCheckInCode;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;

class RefereeCheckInCodeService
{
    /**
     * Issue or retrieve the 6-digit check-in code and signed URL for daily event check-in.
     *
     * @return array{code: string, url: string}
     */
    public function issueEventCheckIn(Event $event, CarbonInterface $expiresAt): array
    {
        $record = RefereeCheckInCode::query()
            ->where('event_id', $event->id)
            ->where('type', RefereeCheckInCode::TypeEvent)
            ->first();

        $code = $record?->code ?? $this->generateUniqueCode();

        $url = URL::temporarySignedRoute('wasit.check-in.event', $expiresAt, [
            'event' => $event,
            'code' => $code,
        ]);

        if (! $record) {
            $record = RefereeCheckInCode::query()->create([
                'code' => $code,
                'type' => RefereeCheckInCode::TypeEvent,
                'event_id' => $event->id,
                'event_court_id' => null,
                'role' => null,
                'target_url' => $url,
                'expires_at' => $expiresAt,
            ]);
        } else {
            $record->update([
                'target_url' => $url,
                'expires_at' => $expiresAt,
            ]);
        }

        return [
            'code' => $record->code,
            'url' => $url,
        ];
    }

    /**
     * Issue or retrieve the 6-digit check-in code and signed URL for court check-in (overall court or specific role).
     *
     * @return array{code: string, url: string}
     */
    public function issueCourtCheckIn(
        Event $event,
        EventCourt $court,
        ?string $role,
        CarbonInterface $expiresAt,
    ): array {
        return $this->courtCheckIns($event, $court, [$role], $expiresAt)[$role ?? ''];
    }

    /**
     * @param  list<string>  $roles
     * @return array<string, array{code: string, url: string}>
     */
    public function issueCourtRoleCheckIns(Event $event, EventCourt $court, array $roles): array
    {
        return $this->courtCheckIns($event, $court, $roles, now()->addDays(7), reuseValid: true);
    }

    /**
     * @param  list<string|null>  $roles
     * @return array<string, array{code: string, url: string}>
     */
    private function courtCheckIns(Event $event, EventCourt $court, array $roles, CarbonInterface $expiresAt, bool $reuseValid = false): array
    {
        return DB::transaction(function () use ($event, $court, $roles, $expiresAt, $reuseValid): array {
            $event->courts()->lockForUpdate()->findOrFail($court->id, ['id']);
            $records = RefereeCheckInCode::query()
                ->where('event_id', $event->id)
                ->where('type', RefereeCheckInCode::TypeCourt)
                ->where('event_court_id', $court->id)
                ->where(function ($query) use ($roles): void {
                    $query->whereIn('role', array_filter($roles));
                    if (in_array(null, $roles, true)) {
                        $query->orWhereNull('role');
                    }
                })
                ->orderBy('id')
                ->get()
                ->groupBy(fn (RefereeCheckInCode $record): string => $record->role ?? '');

            $codes = [];
            foreach ($roles as $role) {
                $key = $role ?? '';
                $codes[$key] = $this->storeCourtCheckIn($event, $court, $role, $expiresAt, $records->get($key)?->first(), $reuseValid);
            }

            return $codes;
        });
    }

    /** @return array{code: string, url: string} */
    private function storeCourtCheckIn(
        Event $event,
        EventCourt $court,
        ?string $role,
        CarbonInterface $expiresAt,
        ?RefereeCheckInCode $record,
        bool $reuseValid,
    ): array {
        if ($reuseValid && $record?->expires_at?->isFuture()) {
            $expiresAt = $record->expires_at;
        }

        $code = $record?->code ?? $this->generateUniqueCode();

        $params = [
            'event' => $event,
            'eventCourt' => $court,
            'code' => $code,
        ];

        if ($role !== null) {
            $params['role'] = $role;
        }

        $url = URL::temporarySignedRoute('wasit.check-in.court', $expiresAt, $params);

        if (! $record) {
            $record = RefereeCheckInCode::query()->create([
                'code' => $code,
                'type' => RefereeCheckInCode::TypeCourt,
                'event_id' => $event->id,
                'event_court_id' => $court->id,
                'role' => $role,
                'target_url' => $url,
                'expires_at' => $expiresAt,
            ]);
        } else {
            $record->update([
                'target_url' => $url,
                'expires_at' => $expiresAt,
            ]);
        }

        return [
            'code' => $record->code,
            'url' => $url,
        ];
    }

    /**
     * Resolve a 6-digit code to its active RefereeCheckInCode record.
     */
    public function resolve(string $code): ?RefereeCheckInCode
    {
        $trimmed = trim($code);
        if ($trimmed === '' || strlen($trimmed) !== 6) {
            return null;
        }

        return RefereeCheckInCode::query()
            ->where('code', $trimmed)
            ->where(function ($query) {
                $query->whereNull('expires_at')
                    ->orWhere('expires_at', '>', now());
            })
            ->with(['event', 'court'])
            ->first();
    }

    /**
     * Generate a unique 6-digit numeric string.
     */
    public function generateUniqueCode(): string
    {
        do {
            $code = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
        } while (
            RefereeCheckInCode::query()
                ->where('code', $code)
                ->exists()
        );

        return $code;
    }
}
