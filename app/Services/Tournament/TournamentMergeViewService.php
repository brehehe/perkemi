<?php

namespace App\Services\Tournament;

use App\Enums\PaymentStatus;
use App\Enums\RegistrationStatus;
use App\Models\Event;
use App\Models\EventMatchCategory;
use App\Models\TournamentMatch;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class TournamentMergeViewService
{
    /**
     * @return array{categories: Collection<int, array<string, mixed>>, summary: array<string, int>}
     */
    public function buildBoardData(Event $event): array
    {
        $categories = $event->matchCategories()
            ->orderBy('order')
            ->orderBy('id')
            ->get([
                'id',
                'event_id',
                'name',
                'type',
                'gender',
                'is_active',
                'is_combined',
                'merged_into_id',
            ]);

        $directCounts = $this->participantCounts($event, false);
        $effectiveCounts = $this->participantCounts($event, true);
        $categoriesById = $categories->keyBy('id');
        $sourcesByTarget = $categories
            ->filter(fn (EventMatchCategory $category): bool => $category->merged_into_id !== null)
            ->groupBy('merged_into_id');
        $lockedCategories = $this->lockedCategoryIds($event)->flip();
        $potentialTargetsByGroup = $categories
            ->filter(fn (EventMatchCategory $category): bool => $category->is_active && $category->merged_into_id === null && ! $lockedCategories->has($category->id))
            ->groupBy(fn (EventMatchCategory $category): string => $category->type.':'.$category->gender);

        $minimumEntries = max(1, (int) ($event->minimum_entries_per_category ?? 3));
        $minimumContingents = max(1, (int) ($event->minimum_contingents_per_category ?? 3));

        $boardCategories = $categories->map(function (EventMatchCategory $category) use (
            $categoriesById,
            $directCounts,
            $effectiveCounts,
            $lockedCategories,
            $minimumEntries,
            $minimumContingents,
            $potentialTargetsByGroup,
            $sourcesByTarget,
        ): array {
            $counts = $category->merged_into_id === null
                ? $effectiveCounts->get($category->id, $this->emptyCounts())
                : $directCounts->get($category->id, $this->emptyCounts());
            $isMerged = $category->merged_into_id !== null;
            $isUnderQuota = ! $isMerged
                && $category->is_active
                && ($counts['participants'] < $minimumEntries || $counts['contingents'] < $minimumContingents);

            $isLocked = $lockedCategories->has($category->id);
            $hasSources = $sourcesByTarget->has($category->id);
            $canMergeSource = $isUnderQuota && ! $isLocked && ! $hasSources;
            $status = match (true) {
                $isMerged => 'merged',
                ! $category->is_active => 'inactive',
                $isUnderQuota => 'under_quota',
                default => 'eligible',
            };

            return [
                'id' => $category->id,
                'name' => $category->name,
                'type' => ucfirst($category->type),
                'type_key' => $category->type,
                'participants_count' => $counts['participants'],
                'contingents_count' => $counts['contingents'],
                'participant_label' => $category->type === 'embu' ? 'Tim' : 'Atlet',
                'is_combined' => (bool) $category->is_combined,
                'min_quota' => $minimumEntries,
                'min_contingents' => $minimumContingents,
                'reason' => $isUnderQuota
                    ? "Membutuhkan minimal {$minimumEntries} peserta/tim dari {$minimumContingents} kontingen."
                    : null,
                'status' => $status,
                'is_merge_locked' => $isLocked,
                'can_merge_source' => $canMergeSource,
                'merged_into' => $this->mergedIntoData($category, $categoriesById),
                'merged_sources' => $sourcesByTarget
                    ->get($category->id, collect())
                    ->map(function (EventMatchCategory $source) use ($directCounts): array {
                        $sourceCounts = $directCounts->get($source->id, $this->emptyCounts());

                        return [
                            'id' => $source->id,
                            'name' => $source->name,
                            'participants_count' => $sourceCounts['participants'],
                            'contingents_count' => $sourceCounts['contingents'],
                        ];
                    })
                    ->values(),
                'merge_targets' => $canMergeSource
                    ? $potentialTargetsByGroup
                        ->get($category->type.':'.$category->gender, collect())
                        ->reject(fn (EventMatchCategory $target): bool => $target->is($category))
                        ->map(fn (EventMatchCategory $target): array => [
                            'id' => $target->id,
                            'name' => $target->name,
                        ])
                        ->values()
                    : [],
            ];
        })->values();

        return [
            'categories' => $boardCategories,
            'summary' => [
                'total' => $boardCategories->count(),
                'under_quota' => $boardCategories->where('status', 'under_quota')->count(),
                'eligible' => $boardCategories->where('status', 'eligible')->count(),
                'merged' => $boardCategories->where('status', 'merged')->count(),
                'inactive' => $boardCategories->where('status', 'inactive')->count(),
                'minimum_entries' => $minimumEntries,
                'minimum_contingents' => $minimumContingents,
            ],
        ];
    }

    /**
     * @return array{categories: Collection<int, never>, summary: array<string, int>}
     */
    public function emptyBoardData(): array
    {
        return [
            'categories' => collect(),
            'summary' => [
                'total' => 0,
                'under_quota' => 0,
                'eligible' => 0,
                'merged' => 0,
                'inactive' => 0,
                'minimum_entries' => 0,
                'minimum_contingents' => 0,
            ],
        ];
    }

    /**
     * @param  list<string>|null  $categoryIds
     * @return Collection<int, string>
     */
    public function lockedCategoryIds(Event $event, ?array $categoryIds = null): Collection
    {
        $drawings = $event->tournamentDrawings()
            ->when($categoryIds !== null, fn ($query) => $query->whereIn('event_match_category_id', $categoryIds))
            ->whereIn('status', ['published', 'in_progress', 'completed'])
            ->distinct()
            ->pluck('event_match_category_id');

        return $drawings->concat($event->tournamentMatches()
            ->when($categoryIds !== null, fn ($query) => $query->whereIn('event_match_category_id', $categoryIds))
            ->where('is_bye', false)
            ->whereIn('status', TournamentMatch::ScheduleLockedStatuses)
            ->distinct()
            ->pluck('event_match_category_id'))->unique()->values();
    }

    /**
     * @param  list<string>|null  $categoryIds
     * @return Collection<string, array{participants: int, contingents: int}>
     */
    public function participantCounts(Event $event, bool $includeMergedSources = true, ?array $categoryIds = null): Collection
    {
        return collect(['embu', 'randori'])
            ->flatMap(fn (string $type): Collection => $this->countsForType($event, $type, $includeMergedSources, $categoryIds))
            ->keyBy('category_id')
            ->map(fn (object $counts): array => [
                'participants' => (int) $counts->participants_count,
                'contingents' => (int) $counts->contingents_count,
            ]);
    }

    /**
     * @param  Collection<string, EventMatchCategory>  $categoriesById
     * @return array{id: string, name: string}|null
     */
    private function mergedIntoData(EventMatchCategory $category, Collection $categoriesById): ?array
    {
        if ($category->merged_into_id === null) {
            return null;
        }

        $target = $categoriesById->get($category->merged_into_id);

        return $target instanceof EventMatchCategory
            ? ['id' => $target->id, 'name' => $target->name]
            : null;
    }

    /**
     * @return Collection<int, object{category_id: string, participants_count: int|string, contingents_count: int|string}>
     */
    private function countsForType(Event $event, string $type, bool $includeMergedSources, ?array $categoryIds): Collection
    {
        $categoryExpression = $includeMergedSources
            ? 'COALESCE(categories.merged_into_id, categories.id)'
            : 'categories.id';

        $participants = DB::table('athlete_match_category_entries as entries')
            ->join('athletes', 'athletes.id', '=', 'entries.athlete_id')
            ->join('event_match_categories as categories', 'categories.id', '=', 'entries.event_match_category_id')
            ->join('contingents', 'contingents.id', '=', 'athletes.contingent_id')
            ->where('entries.event_id', $event->id)
            ->where('categories.event_id', $event->id)
            ->where('contingents.event_id', $event->id)
            ->where('categories.type', $type)
            ->when($categoryIds !== null, fn (Builder $query): Builder => $query->whereIn('categories.id', $categoryIds))
            ->whereNull('athletes.deleted_at')
            ->whereNull('categories.deleted_at')
            ->whereNull('contingents.deleted_at')
            ->where(function (Builder $query): void {
                $query->whereNull('entries.weigh_in_status')
                    ->orWhereNotIn('entries.weigh_in_status', ['overweight', 'underweight', 'failed', 'disqualified']);
            })
            ->whereExists(function (Builder $query) use ($event): void {
                $query->selectRaw('1')
                    ->from('registrations')
                    ->whereColumn('registrations.contingent_id', 'athletes.contingent_id')
                    ->where('registrations.event_id', $event->id)
                    ->where('registrations.status', RegistrationStatus::Verified->value)
                    ->where('registrations.payment_status', PaymentStatus::Verified->value)
                    ->whereNull('registrations.deleted_at');
            })
            ->selectRaw("{$categoryExpression} as category_id")
            ->addSelect('athletes.contingent_id')
            ->when(
                $type === 'embu',
                fn (Builder $query): Builder => $query
                    ->addSelect('categories.id as source_category_id')
                    ->selectRaw('COALESCE(entries.team_number, 1) as team_number'),
                fn (Builder $query): Builder => $query->addSelect('entries.athlete_id'),
            )
            ->distinct();

        return DB::query()
            ->fromSub($participants, 'participants')
            ->select('category_id')
            ->selectRaw('COUNT(*) as participants_count')
            ->selectRaw('COUNT(DISTINCT contingent_id) as contingents_count')
            ->groupBy('category_id')
            ->get();
    }

    /** @return array{participants: int, contingents: int} */
    private function emptyCounts(): array
    {
        return ['participants' => 0, 'contingents' => 0];
    }
}
