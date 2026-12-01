<?php

namespace App\Http\Controllers\Admin\Arbitration;

use App\Http\Controllers\Controller;
use App\Models\EmbuJudgeScore;
use App\Models\RandoriScore;
use App\Services\Referee\ArbitrationEventScope;
use App\Services\Referee\RefereeIdentity;
use App\Services\Reports\ScoreReportFormatter;
use Illuminate\Http\Request;
use Illuminate\View\View;

class ArbitrationScorePrintController extends Controller
{
    public function __construct(private ArbitrationEventScope $eventScope) {}

    public function embu(
        Request $request,
        EmbuJudgeScore $embuJudgeScore,
        ScoreReportFormatter $formatter,
        RefereeIdentity $identity,
    ): View {
        $event = $this->eventScope->resolve($request, $embuJudgeScore->event_id);
        abort_unless($event && $embuJudgeScore->event_id === $event->id, 404);
        $user = $request->user();
        if ($user?->hasRole('Wasit') && ! $user->hasAnyRole(['Super Admin', 'Admin'])) {
            abort_unless($identity->forEvent($user, $event)?->id === $embuJudgeScore->referee_id, 404);
        }
        $embuJudgeScore->load([
            'referee:id,name,license_number,certification_level',
            'court:id,name',
            'tournamentMatch:id,event_id,event_match_category_id,event_court_id,participant_entry_id,round_label,pool,match_sequence,participant_label,scheduled_start_at,metadata',
            'tournamentMatch.matchCategory:id,name,type',
        ]);

        return view('reports.score-detail', [
            'event' => $event,
            'type' => 'embu',
            'score' => $formatter->embu($embuJudgeScore, $event),
        ]);
    }

    public function randori(
        Request $request,
        RandoriScore $randoriScore,
        ScoreReportFormatter $formatter,
    ): View {
        $event = $this->eventScope->resolve($request, $randoriScore->event_id);
        abort_unless($event && $randoriScore->event_id === $event->id, 404);
        abort_if($request->user()?->hasRole('Wasit') && ! $request->user()?->hasAnyRole(['Super Admin', 'Admin']), 403);
        $randoriScore->load([
            'submitter:id,name',
            'verifier:id,name',
            'tournamentMatch:id,event_id,event_match_category_id,event_court_id,round_label,pool,match_sequence,red_label,blue_label,scheduled_start_at,metadata',
            'tournamentMatch.matchCategory:id,name,type',
            'tournamentMatch.court:id,name',
        ]);

        return view('reports.score-detail', [
            'event' => $event,
            'type' => 'randori',
            'score' => $formatter->randori($randoriScore, $event),
        ]);
    }
}
