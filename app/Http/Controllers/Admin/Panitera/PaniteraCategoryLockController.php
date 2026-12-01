<?php

namespace App\Http\Controllers\Admin\Panitera;

use App\Http\Controllers\Controller;
use App\Models\EventMatchCategory;
use App\Services\Panitera\EmbuResultService;
use App\Services\Panitera\EventContext;
use App\Services\Panitera\PaniteraCourtAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PaniteraCategoryLockController extends Controller
{
    public function lock(
        Request $request,
        EventMatchCategory $matchCategory,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
        EmbuResultService $results,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        abort_unless($matchCategory->event_id === $event->id, 404);

        $eventContext->ensureCanManage($request, $event);
        $courtAccess->ensureCategoryIsAccessible($request, $event, $matchCategory->id);
        DB::transaction(function () use ($request, $matchCategory, $event, $results): void {
            $category = EventMatchCategory::query()->lockForUpdate()->findOrFail($matchCategory->id);
            if ($category->type === 'embu' && ! $event->isFestivalMode()) {
                if ($results->pendingFinalistPools($category)->isNotEmpty()) {
                    throw ValidationException::withMessages(['category' => 'Simpan finalis dari setiap pool sebelum mengunci nomor pertandingan.']);
                }

                $hasTransferredFinals = $category->tournamentMatches()->where('phase', 'final')
                    ->whereNotNull('metadata->source_pool')->exists();
                if ($hasTransferredFinals && $category->tournamentMatches()->where('phase', 'final')->where('is_bye', false)
                    ->whereDoesntHave('embuScores', fn ($scores) => $scores->where('status', 'verified'))->exists()) {
                    throw ValidationException::withMessages(['category' => 'Verifikasi semua hasil Pool Final sebelum mengunci nomor pertandingan.']);
                }
                if ($hasTransferredFinals && $results->hasTopFourTie($results->finalRankings($category))) {
                    throw ValidationException::withMessages(['category' => 'Selesaikan seri pada peringkat juara melalui keputusan Wasit Utama/Arbitrase sebelum mengunci nomor.']);
                }
            }

            $category->update([
                'scoring_locked_at' => now(),
                'scoring_locked_by' => $request->user()?->id,
            ]);
        });

        if ($request->filled('redirect_to')) {
            return redirect($request->input('redirect_to'))
                ->with('success', "Nomor pertandingan {$matchCategory->name} berhasil dikunci.");
        }

        return redirect()->route('admin.panitera.scoring.index', [
            'event_id' => $event->id,
            'category_id' => '',
        ])->with('success', "Nomor pertandingan {$matchCategory->name} berhasil dikunci.");
    }

    public function unlock(
        Request $request,
        EventMatchCategory $matchCategory,
        EventContext $eventContext,
        PaniteraCourtAccess $courtAccess,
    ): RedirectResponse {
        $event = $eventContext->eventFor($request);
        abort_unless($matchCategory->event_id === $event->id, 404);

        $eventContext->ensureCanManage($request, $event);
        $courtAccess->ensureCategoryIsAccessible($request, $event, $matchCategory->id);

        $matchCategory->update([
            'scoring_locked_at' => null,
            'scoring_locked_by' => null,
        ]);

        if ($request->filled('redirect_to')) {
            return redirect($request->input('redirect_to'))
                ->with('success', "Kunci nomor pertandingan {$matchCategory->name} berhasil dibuka.");
        }

        return back()->with('success', "Kunci nomor pertandingan {$matchCategory->name} berhasil dibuka.");
    }
}
