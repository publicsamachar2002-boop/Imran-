import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UserPlus,
} from 'lucide-react';
import {
  BallEvent,
  CricketMatch,
  CricketPlayer,
  EditTab,
  ExtraType,
  FIELD_LIMITS,
  InningsSummary,
  MatchStatus,
  PlayerRole,
  TeamSide,
} from '../types/cricket';
import {
  buildStatusLabel,
  calcRunRate,
  formatOvers,
  getActiveInnings,
  getBallChipTone,
  getTeamMeta,
} from '../lib/cricketUtils';

export interface RecordBallAction {
  runsScored: number;
  extraType: ExtraType;
  extraRuns: number;
  isWicket: boolean;
  wicketType: string;
  dismissalText: string;
  nextBatterId: string;
  commentary: string;
}

interface EditPanelViewProps {
  match: CricketMatch;
  players: CricketPlayer[];
  balls: BallEvent[];
  canEdit: boolean;
  isCloudMatch: boolean;
  onSignIn: () => void;
  onRecordBall: (action: RecordBallAction) => Promise<void>;
  onUndoLastBall: () => Promise<void>;
  onSwapStrike: () => Promise<void>;
  onSetCrease: (patch: { strikerId?: string; nonStrikerId?: string; bowlerId?: string }) => Promise<void>;
  onSaveScoreState: (updates: {
    currentInnings?: 1 | 2;
    target?: number;
    status?: MatchStatus;
    resultText?: string;
    bannerNote?: string;
    innings1?: InningsSummary;
    innings2?: InningsSummary;
  }) => Promise<void>;
  onSaveMatchInfo: (updates: {
    title: string;
    tournament: string;
    venue: string;
    matchDate: string;
    teamAName: string;
    teamAShort: string;
    teamAColor: string;
    teamBName: string;
    teamBShort: string;
    teamBColor: string;
    totalOvers: number;
    tossWinner: 'A' | 'B' | 'none';
    tossDecision: 'bat' | 'bowl' | 'none';
    status: MatchStatus;
    bannerNote: string;
    resultText: string;
    isPublic: boolean;
  }) => Promise<void>;
  onReopenMatch: () => Promise<void>;
  onAddPlayer: (teamSide: TeamSide, name: string, role: PlayerRole) => Promise<void>;
  onUpdatePlayer: (playerId: string, updates: Partial<CricketPlayer>) => Promise<void>;
  onDeletePlayer: (playerId: string) => Promise<void>;
  onUpdateBall: (ballId: string, updates: Partial<BallEvent>) => Promise<void>;
  onDeleteBall: (ballId: string) => Promise<void>;
  onDeleteMatch: () => Promise<void>;
}

const TEAM_COLORS = ['#16a34a', '#d97706', '#2563eb', '#dc2626', '#0891b2', '#7c3aed'];

export function EditPanelView({
  match,
  players,
  balls,
  canEdit,
  isCloudMatch,
  onSignIn,
  onRecordBall,
  onUndoLastBall,
  onSwapStrike,
  onSetCrease,
  onSaveScoreState,
  onSaveMatchInfo,
  onReopenMatch,
  onAddPlayer,
  onUpdatePlayer,
  onDeletePlayer,
  onUpdateBall,
  onDeleteBall,
  onDeleteMatch,
}: EditPanelViewProps) {
  const [tab, setTab] = useState<EditTab>('scorer');
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Quick scorer state
  const [showWicketBox, setShowWicketBox] = useState(false);
  const [wicketType, setWicketType] = useState('Caught');
  const [fielderNote, setFielderNote] = useState('');
  const [nextBatterId, setNextBatterId] = useState('');
  const [extraMode, setExtraMode] = useState<ExtraType>('none');
  const [customComment, setCustomComment] = useState('');

  // Score direct edit state
  const [editInningsNum, setEditInningsNum] = useState<1 | 2>(match.currentInnings);
  const [scoreDraft, setScoreDraft] = useState<InningsSummary>(
    match.currentInnings === 2 ? match.innings2 : match.innings1
  );
  const [targetDraft, setTargetDraft] = useState(match.target);
  const [statusDraft, setStatusDraft] = useState<MatchStatus>(match.status);
  const [resultDraft, setResultDraft] = useState(match.resultText);
  const [bannerDraft, setBannerDraft] = useState(match.bannerNote);

  // Match info draft
  const [infoDraft, setInfoDraft] = useState({
    title: match.title,
    tournament: match.tournament,
    venue: match.venue,
    matchDate: match.matchDate,
    teamAName: match.teamAName,
    teamAShort: match.teamAShort,
    teamAColor: match.teamAColor,
    teamBName: match.teamBName,
    teamBShort: match.teamBShort,
    teamBColor: match.teamBColor,
    totalOvers: match.totalOvers,
    tossWinner: match.tossWinner,
    tossDecision: match.tossDecision,
    status: match.status,
    bannerNote: match.bannerNote,
    resultText: match.resultText,
    isPublic: match.isPublic,
  });

  // Players editor state
  const [playerSideFilter, setPlayerSideFilter] = useState<TeamSide>(getActiveInnings(match).battingTeam);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerRole, setNewPlayerRole] = useState<PlayerRole>('allrounder');

  useEffect(() => {
    setEditInningsNum(match.currentInnings);
    setScoreDraft(match.currentInnings === 2 ? match.innings2 : match.innings1);
    setTargetDraft(match.target);
    setStatusDraft(match.status);
    setResultDraft(match.resultText);
    setBannerDraft(match.bannerNote);
    setInfoDraft({
      title: match.title,
      tournament: match.tournament,
      venue: match.venue,
      matchDate: match.matchDate,
      teamAName: match.teamAName,
      teamAShort: match.teamAShort,
      teamAColor: match.teamAColor,
      teamBName: match.teamBName,
      teamBShort: match.teamBShort,
      teamBColor: match.teamBColor,
      totalOvers: match.totalOvers,
      tossWinner: match.tossWinner,
      tossDecision: match.tossDecision,
      status: match.status,
      bannerNote: match.bannerNote,
      resultText: match.resultText,
      isPublic: match.isPublic,
    });
  }, [match.matchId, match.updatedAt, match.currentInnings, match.status, match.target]);

  useEffect(() => {
    setScoreDraft(editInningsNum === 2 ? match.innings2 : match.innings1);
  }, [editInningsNum]);

  const showSuccess = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const runAction = async (fn: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await fn();
      showSuccess(successMessage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const activeInn = getActiveInnings(match);
  const batTeam = getTeamMeta(match, activeInn.battingTeam);
  const bowlTeam = getTeamMeta(match, activeInn.bowlingTeam);
  const battingSquad = players
    .filter((p) => p.teamSide === activeInn.battingTeam)
    .sort((a, b) => a.battingOrder - b.battingOrder);
  const bowlingSquad = players
    .filter((p) => p.teamSide === activeInn.bowlingTeam)
    .sort((a, b) => a.battingOrder - b.battingOrder);
  const availableNextBatters = battingSquad.filter(
    (p) => !p.isOut && p.playerId !== activeInn.strikerId && p.playerId !== activeInn.nonStrikerId
  );

  const isCompletedLocked = match.status === 'completed' || match.status === 'archived';

  if (!canEdit) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[#121A21] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-3xl font-bold text-white">Read-Only Match</h1>
          <p className="text-sm text-slate-300 max-w-md mx-auto">
            Only the organizer ({match.ownerName}) who created this live cloud match can edit its score, overs, or players. Sign in with Google to create and edit your own match.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  const handleQuickDelivery = async (runsScored: number) => {
    const isWide = extraMode === 'wide';
    const isNoBall = extraMode === 'noball';
    const isBye = extraMode === 'bye';
    const isLegBye = extraMode === 'legbye';

    const extraRuns = isWide || isNoBall ? 1 : isBye || isLegBye ? runsScored : 0;
    const batRuns = isBye || isLegBye ? 0 : runsScored;

    await runAction(
      () =>
        onRecordBall({
          runsScored: batRuns,
          extraType: extraMode,
          extraRuns,
          isWicket: false,
          wicketType: '',
          dismissalText: '',
          nextBatterId: '',
          commentary: customComment.trim(),
        }),
      extraMode === 'none' ? `Added ${runsScored} run${runsScored === 1 ? '' : 's'}` : `Recorded ${extraMode.toUpperCase()}`
    );
    setExtraMode('none');
    setCustomComment('');
  };

  const handleConfirmWicket = async () => {
    const bowlerName = bowlingSquad.find((p) => p.playerId === activeInn.bowlerId)?.name || 'bowler';
    const trimmedFielder = fielderNote.trim();
    const dismissal =
      wicketType === 'Bowled'
        ? `b ${bowlerName}`
        : wicketType === 'LBW'
        ? `lbw b ${bowlerName}`
        : wicketType === 'Caught'
        ? `${trimmedFielder ? `c ${trimmedFielder} ` : 'c '}b ${bowlerName}`
        : wicketType === 'Run Out'
        ? `run out${trimmedFielder ? ` (${trimmedFielder})` : ''}`
        : wicketType === 'Stumped'
        ? `st ${trimmedFielder || 'wk'} b ${bowlerName}`
        : wicketType.toLowerCase();

    await runAction(
      () =>
        onRecordBall({
          runsScored: 0,
          extraType: extraMode === 'wide' || extraMode === 'noball' ? extraMode : 'none',
          extraRuns: extraMode === 'wide' || extraMode === 'noball' ? 1 : 0,
          isWicket: true,
          wicketType,
          dismissalText: dismissal,
          nextBatterId: nextBatterId || availableNextBatters[0]?.playerId || '',
          commentary: customComment.trim() || `WICKET! Out ${dismissal}.`,
        }),
      'Wicket recorded'
    );
    setShowWicketBox(false);
    setFielderNote('');
    setNextBatterId('');
    setExtraMode('none');
    setCustomComment('');
  };

  const handleStartSecondInnings = async () => {
    const firstRuns = match.innings1.runs;
    const newTarget = firstRuns + 1;
    await runAction(
      () =>
        onSaveScoreState({
          currentInnings: 2,
          target: newTarget,
          status: 'live',
          resultText: '',
        }),
      `2nd Innings started · Target ${newTarget}`
    );
  };

  const tabs: Array<{ id: EditTab; label: string }> = [
    { id: 'scorer', label: 'Ball Scorer' },
    { id: 'score', label: 'Score & Overs' },
    { id: 'batting', label: 'Batting & Players' },
    { id: 'bowling', label: 'Bowling' },
    { id: 'info', label: 'Match Info' },
    { id: 'balls', label: 'Balls Log' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-12 space-y-5">
      {/* Compact live summary header */}
      <div className="bg-[#121A21] border border-white/10 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-400">
            <span className={match.status === 'live' ? 'text-red-400 font-semibold' : 'text-amber-400 font-semibold'}>
              {buildStatusLabel(match.status)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{isCloudMatch ? 'Cloud Live Sync' : 'Local Device Mode'}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{match.title}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
              {batTeam.short}
            </span>
            <span className="font-mono-num text-3xl sm:text-4xl font-bold text-white">
              {activeInn.runs}/{activeInn.wickets}
            </span>
            <span className="font-mono-num text-sm text-slate-300">
              {formatOvers(activeInn.overs, activeInn.balls)} / {match.totalOvers}.0 ov · CRR{' '}
              {calcRunRate(activeInn.runs, activeInn.overs, activeInn.balls)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {toast && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 px-3 py-1.5 bg-emerald-950/60 border border-emerald-700/60 rounded-lg">
              <Check className="w-3.5 h-3.5" />
              {toast}
            </span>
          )}
          {match.status === 'completed' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(onReopenMatch, 'Match reopened for editing')}
              className="px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-500 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Reopen Match
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-red-950/60 border border-red-800 text-red-200 text-sm">
          {errorMsg}
        </div>
      )}

      {isCompletedLocked && (
        <div className="px-4 py-3 rounded-lg bg-amber-950/40 border border-amber-700/60 text-amber-200 text-sm flex flex-wrap items-center justify-between gap-2">
          <span>
            This match is marked {buildStatusLabel(match.status)}.
            {match.status === 'completed' ? ' Click "Reopen Match" to make further score or info edits.' : ' Archived matches are read-only.'}
          </span>
        </div>
      )}

      {/* Segmented Edit Sub-Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#121A21] border border-white/10 rounded-xl overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: QUICK BALL-BY-BALL SCORER */}
      {tab === 'scorer' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-5">
            {/* Crease Selectors */}
            <div className="bg-[#121A21] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white tracking-wide">
                  On The Crease
                </h2>
                <button
                  type="button"
                  disabled={busy || isCompletedLocked}
                  onClick={() => runAction(onSwapStrike, 'Strike swapped')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/15 rounded-lg cursor-pointer disabled:opacity-40"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Swap Strike
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs text-emerald-400 font-medium block mb-1">Striker *</span>
                  <select
                    disabled={busy || isCompletedLocked}
                    value={activeInn.strikerId}
                    onChange={(e) => runAction(() => onSetCrease({ strikerId: e.target.value }), 'Striker updated')}
                    className="w-full h-11 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">Select striker</option>
                    {battingSquad.map((p) => (
                      <option key={p.playerId} value={p.playerId}>
                        {p.name} ({p.runs}*{p.isOut ? ' Out' : ''})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs text-slate-400 font-medium block mb-1">Non-Striker</span>
                  <select
                    disabled={busy || isCompletedLocked}
                    value={activeInn.nonStrikerId}
                    onChange={(e) =>
                      runAction(() => onSetCrease({ nonStrikerId: e.target.value }), 'Non-striker updated')
                    }
                    className="w-full h-11 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">Select non-striker</option>
                    {battingSquad.map((p) => (
                      <option key={p.playerId} value={p.playerId}>
                        {p.name} ({p.runs}{p.isOut ? ' Out' : ''})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs text-amber-400 font-medium block mb-1">Bowler ({bowlTeam.short})</span>
                  <select
                    disabled={busy || isCompletedLocked}
                    value={activeInn.bowlerId}
                    onChange={(e) => runAction(() => onSetCrease({ bowlerId: e.target.value }), 'Bowler updated')}
                    className="w-full h-11 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="">Select bowler</option>
                    {bowlingSquad.map((p) => (
                      <option key={p.playerId} value={p.playerId}>
                        {p.name} ({p.wickets}-{p.runsConceded})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Scoring Keypad */}
            <div className="bg-[#121A21] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-bold text-white tracking-wide">
                  Tap Delivery Result
                </h2>
                {extraMode !== 'none' && (
                  <button
                    type="button"
                    onClick={() => setExtraMode('none')}
                    className="text-xs text-amber-300 underline underline-offset-4 cursor-pointer"
                  >
                    Clear {extraMode.toUpperCase()} mode
                  </button>
                )}
              </div>

              {/* Extra toggle row */}
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'wide', label: 'Wide (WD)' },
                    { id: 'noball', label: 'No Ball (NB)' },
                    { id: 'bye', label: 'Bye (B)' },
                    { id: 'legbye', label: 'Leg Bye (LB)' },
                  ] as const
                ).map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    disabled={busy || isCompletedLocked}
                    onClick={() => setExtraMode(extraMode === ex.id ? 'none' : ex.id)}
                    className={`min-h-[44px] px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-40 ${
                      extraMode === ex.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-[#0B1116] text-slate-300 border-white/15 hover:border-white/30'
                    }`}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>

              {/* Big run buttons */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {[0, 1, 2, 3, 4, 6].map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={busy || isCompletedLocked}
                    onClick={() => handleQuickDelivery(r)}
                    className={`min-h-[60px] rounded-xl font-mono-num text-2xl font-bold transition-transform active:scale-95 cursor-pointer disabled:opacity-40 border ${
                      r === 6
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-400'
                        : r === 4
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                        : 'bg-[#1A2630] hover:bg-[#22323F] text-white border-white/15'
                    }`}
                  >
                    {extraMode !== 'none' ? `+${r}` : r}
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={customComment}
                maxLength={FIELD_LIMITS.commentaryMax}
                onChange={(e) => setCustomComment(e.target.value)}
                placeholder="Optional commentary note for this ball..."
                className="w-full px-3.5 py-2.5 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy || isCompletedLocked}
                  onClick={() => setShowWicketBox((s) => !s)}
                  className="min-h-[48px] px-4 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-500 text-white transition-colors cursor-pointer disabled:opacity-40"
                >
                  Wicket (OUT)
                </button>
                <button
                  type="button"
                  disabled={busy || isCompletedLocked || balls.length === 0}
                  onClick={() => runAction(onUndoLastBall, 'Last ball undone')}
                  className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 rounded-xl text-sm font-semibold bg-white/5 hover:bg-white/10 text-slate-200 border border-white/15 cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="w-4 h-4" />
                  Undo Ball
                </button>
                {match.currentInnings === 1 ? (
                  <button
                    type="button"
                    disabled={busy || isCompletedLocked}
                    onClick={handleStartSecondInnings}
                    className="col-span-2 sm:col-span-1 min-h-[48px] px-4 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer disabled:opacity-40"
                  >
                    Start 2nd Innings
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy || isCompletedLocked}
                    onClick={() =>
                      runAction(
                        () => onSaveScoreState({ status: 'completed', resultText: resultDraft || 'Match Completed' }),
                        'Match marked completed'
                      )
                    }
                    className="col-span-2 sm:col-span-1 min-h-[48px] px-4 rounded-xl text-xs font-semibold bg-slate-700 hover:bg-slate-600 text-white cursor-pointer disabled:opacity-40"
                  >
                    Finish Match
                  </button>
                )}
              </div>

              {/* Wicket Drawer */}
              {showWicketBox && (
                <div className="p-4 rounded-xl bg-red-950/30 border border-red-800/60 space-y-3">
                  <div className="text-sm font-semibold text-red-200">Record Wicket Details</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select
                      value={wicketType}
                      onChange={(e) => setWicketType(e.target.value)}
                      className="h-10 px-3 bg-[#0B1116] border border-red-800/70 rounded-lg text-sm text-white"
                    >
                      <option value="Caught">Caught</option>
                      <option value="Bowled">Bowled</option>
                      <option value="LBW">LBW</option>
                      <option value="Run Out">Run Out</option>
                      <option value="Stumped">Stumped</option>
                      <option value="Hit Wicket">Hit Wicket</option>
                    </select>
                    <input
                      type="text"
                      value={fielderNote}
                      maxLength={35}
                      onChange={(e) => setFielderNote(e.target.value)}
                      placeholder="Fielder name (optional)"
                      className="h-10 px-3 bg-[#0B1116] border border-red-800/70 rounded-lg text-sm text-white placeholder-slate-500"
                    />
                    <select
                      value={nextBatterId}
                      onChange={(e) => setNextBatterId(e.target.value)}
                      className="h-10 px-3 bg-[#0B1116] border border-red-800/70 rounded-lg text-sm text-white"
                    >
                      <option value="">Next batter (auto)</option>
                      {availableNextBatters.map((p) => (
                        <option key={p.playerId} value={p.playerId}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowWicketBox(false)}
                      className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleConfirmWicket}
                      className="px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-500 text-white rounded-lg cursor-pointer"
                    >
                      Confirm Wicket
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right column: Recent balls timeline */}
          <div className="lg:col-span-5 bg-[#121A21] border border-white/10 rounded-xl p-5 space-y-4">
            <h2 className="font-display text-xl font-bold text-white tracking-wide">
              This Over &amp; Recent Balls
            </h2>
            <div className="flex flex-wrap gap-2">
              {activeInn.recentBalls.length === 0 ? (
                <p className="text-sm text-slate-400">No deliveries bowled yet.</p>
              ) : (
                activeInn.recentBalls.map((b, i) => (
                  <span
                    key={`${b}-${i}`}
                    className={`min-w-[38px] h-9 px-2 rounded-lg border text-xs font-mono-num flex items-center justify-center ${getBallChipTone(b)}`}
                  >
                    {b}
                  </span>
                ))
              )}
            </div>
            <div className="pt-3 border-t border-white/10 space-y-2 text-xs text-slate-400">
              <div className="flex justify-between">
                <span>1st Innings ({getTeamMeta(match, match.innings1.battingTeam).short})</span>
                <span className="font-mono-num text-slate-200">
                  {match.innings1.runs}/{match.innings1.wickets} ({formatOvers(match.innings1.overs, match.innings1.balls)})
                </span>
              </div>
              <div className="flex justify-between">
                <span>2nd Innings ({getTeamMeta(match, match.innings2.battingTeam).short})</span>
                <span className="font-mono-num text-slate-200">
                  {match.innings2.runs}/{match.innings2.wickets} ({formatOvers(match.innings2.overs, match.innings2.balls)})
                </span>
              </div>
              <div className="flex justify-between">
                <span>Target</span>
                <span className="font-mono-num text-amber-300">{match.target > 0 ? match.target : 'Not set'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DIRECT SCORE & OVERS EDITOR */}
      {tab === 'score' && (
        <div className="bg-[#121A21] border border-white/10 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white tracking-wide">
                Edit Score, Overs &amp; Extras Directly
              </h2>
              <p className="text-xs text-slate-400">
                Override any team total, over count, extras, target, or match ticker line.
              </p>
            </div>
            <div className="flex items-center p-1 bg-[#0B1116] border border-white/10 rounded-lg self-start">
              {([1, 2] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setEditInningsNum(n)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    editInningsNum === n ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Innings {n} ({getTeamMeta(match, n === 1 ? match.innings1.battingTeam : match.innings2.battingTeam).short})
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1.5">Total Runs</span>
              <input
                type="number"
                min={0}
                max={3000}
                value={scoreDraft.runs}
                onChange={(e) => setScoreDraft({ ...scoreDraft, runs: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full h-11 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-lg font-bold text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1.5">Wickets</span>
              <input
                type="number"
                min={0}
                max={20}
                value={scoreDraft.wickets}
                onChange={(e) => setScoreDraft({ ...scoreDraft, wickets: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })}
                className="w-full h-11 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-lg font-bold text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1.5">Completed Overs</span>
              <input
                type="number"
                min={0}
                max={100}
                value={scoreDraft.overs}
                onChange={(e) => setScoreDraft({ ...scoreDraft, overs: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full h-11 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-lg font-bold text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1.5">Balls (0–5)</span>
              <input
                type="number"
                min={0}
                max={5}
                value={scoreDraft.balls}
                onChange={(e) => setScoreDraft({ ...scoreDraft, balls: Math.max(0, Math.min(5, Number(e.target.value) || 0)) })}
                className="w-full h-11 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-lg font-bold text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <label className="block">
              <span className="text-xs text-slate-400 block mb-1">Wides</span>
              <input
                type="number"
                min={0}
                value={scoreDraft.extras.wides}
                onChange={(e) =>
                  setScoreDraft({
                    ...scoreDraft,
                    extras: { ...scoreDraft.extras, wides: Math.max(0, Number(e.target.value) || 0) },
                  })
                }
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-sm text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400 block mb-1">No Balls</span>
              <input
                type="number"
                min={0}
                value={scoreDraft.extras.noBalls}
                onChange={(e) =>
                  setScoreDraft({
                    ...scoreDraft,
                    extras: { ...scoreDraft.extras, noBalls: Math.max(0, Number(e.target.value) || 0) },
                  })
                }
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-sm text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400 block mb-1">Byes</span>
              <input
                type="number"
                min={0}
                value={scoreDraft.extras.byes}
                onChange={(e) =>
                  setScoreDraft({
                    ...scoreDraft,
                    extras: { ...scoreDraft.extras, byes: Math.max(0, Number(e.target.value) || 0) },
                  })
                }
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-sm text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400 block mb-1">Leg Byes</span>
              <input
                type="number"
                min={0}
                value={scoreDraft.extras.legByes}
                onChange={(e) =>
                  setScoreDraft({
                    ...scoreDraft,
                    extras: { ...scoreDraft.extras, legByes: Math.max(0, Number(e.target.value) || 0) },
                  })
                }
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-sm text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/10">
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Target Score</span>
              <input
                type="number"
                min={0}
                max={3001}
                value={targetDraft}
                onChange={(e) => setTargetDraft(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-sm text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Match Status</span>
              <select
                value={statusDraft}
                onChange={(e) => setStatusDraft(e.target.value as MatchStatus)}
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              >
                <option value="upcoming">Upcoming</option>
                <option value="live">Live</option>
                <option value="innings_break">Innings Break</option>
                <option value="completed">Completed</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Active Innings</span>
              <select
                value={editInningsNum}
                onChange={(e) => setEditInningsNum(Number(e.target.value) as 1 | 2)}
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              >
                <option value={1}>1st Innings</option>
                <option value={2}>2nd Innings</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Result / Chase Headline</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.resultTextMax}
                value={resultDraft}
                onChange={(e) => setResultDraft(e.target.value)}
                placeholder="e.g., Shastri Strikers won by 5 wickets"
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Live Broadcast Ticker Message</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.bannerNoteMax}
                value={bannerDraft}
                onChange={(e) => setBannerDraft(e.target.value)}
                placeholder="e.g., Floodlight Final · Sponsor announcement"
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={busy || isCompletedLocked}
              onClick={() =>
                runAction(
                  () =>
                    onSaveScoreState({
                      currentInnings: editInningsNum,
                      target: targetDraft,
                      status: statusDraft,
                      resultText: resultDraft,
                      bannerNote: bannerDraft,
                      ...(editInningsNum === 1 ? { innings1: scoreDraft } : { innings2: scoreDraft }),
                    }),
                  'Score and overs updated'
                )
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-40"
            >
              <Save className="w-4 h-4" />
              Save Score &amp; Overs
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: BATTING & PLAYERS EDITOR */}
      {tab === 'batting' && (
        <div className="bg-[#121A21] border border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white tracking-wide">
                Batting &amp; Player Stats Editor
              </h2>
              <p className="text-xs text-slate-400">
                Edit any player&apos;s name, runs, balls, 4s, 6s, or dismissal individually.
              </p>
            </div>
            <div className="flex items-center p-1 bg-[#0B1116] border border-white/10 rounded-lg self-start">
              {(['A', 'B'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setPlayerSideFilter(side)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    playerSideFilter === side ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {getTeamMeta(match, side).name}
                </button>
              ))}
            </div>
          </div>

          {/* Add new player inline */}
          <div className="flex flex-col sm:flex-row gap-2.5 pb-4 border-b border-white/10">
            <input
              type="text"
              value={newPlayerName}
              maxLength={FIELD_LIMITS.playerNameMax}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder={`Add new player to ${getTeamMeta(match, playerSideFilter).short}...`}
              className="flex-1 h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500"
            />
            <select
              value={newPlayerRole}
              onChange={(e) => setNewPlayerRole(e.target.value as PlayerRole)}
              className="h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
            >
              <option value="batter">Batter</option>
              <option value="bowler">Bowler</option>
              <option value="allrounder">All-rounder</option>
              <option value="keeper">Wicket-keeper</option>
            </select>
            <button
              type="button"
              disabled={busy || isCompletedLocked || !newPlayerName.trim()}
              onClick={async () => {
                await runAction(
                  () => onAddPlayer(playerSideFilter, newPlayerName.trim(), newPlayerRole),
                  'Player added'
                );
                setNewPlayerName('');
              }}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-40 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              Add Player
            </button>
          </div>

          <div className="space-y-3">
            {players
              .filter((p) => p.teamSide === playerSideFilter)
              .sort((a, b) => a.battingOrder - b.battingOrder)
              .map((player) => (
                <BattingPlayerRowEditor
                  key={player.playerId}
                  player={player}
                  isStriker={activeInn.strikerId === player.playerId}
                  isNonStriker={activeInn.nonStrikerId === player.playerId}
                  disabled={busy || isCompletedLocked}
                  onSave={(updates) => runAction(() => onUpdatePlayer(player.playerId, updates), `${updates.name || player.name} saved`)}
                  onDelete={() => runAction(() => onDeletePlayer(player.playerId), `${player.name} removed`)}
                  onSetStriker={() => runAction(() => onSetCrease({ strikerId: player.playerId }), `${player.name} set as striker`)}
                  onSetNonStriker={() => runAction(() => onSetCrease({ nonStrikerId: player.playerId }), `${player.name} set as non-striker`)}
                />
              ))}
          </div>
        </div>
      )}

      {/* TAB 4: BOWLING EDITOR */}
      {tab === 'bowling' && (
        <div className="bg-[#121A21] border border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white tracking-wide">
                Bowling Figures Editor
              </h2>
              <p className="text-xs text-slate-400">
                Edit overs, balls, maidens, runs conceded, and wickets for every bowler.
              </p>
            </div>
            <div className="flex items-center p-1 bg-[#0B1116] border border-white/10 rounded-lg self-start">
              {(['A', 'B'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => setPlayerSideFilter(side)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    playerSideFilter === side ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {getTeamMeta(match, side).name}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {players
              .filter((p) => p.teamSide === playerSideFilter)
              .sort((a, b) => a.battingOrder - b.battingOrder)
              .map((player) => (
                <BowlingPlayerRowEditor
                  key={player.playerId}
                  player={player}
                  isCurrentBowler={activeInn.bowlerId === player.playerId}
                  disabled={busy || isCompletedLocked}
                  onSave={(updates) =>
                    runAction(() => onUpdatePlayer(player.playerId, updates), `${player.name} bowling updated`)
                  }
                  onSetBowler={() =>
                    runAction(() => onSetCrease({ bowlerId: player.playerId }), `${player.name} set as bowler`)
                  }
                />
              ))}
          </div>
        </div>
      )}

      {/* TAB 5: MATCH SETUP & INFO EDITOR */}
      {tab === 'info' && (
        <div className="bg-[#121A21] border border-white/10 rounded-xl p-6 space-y-5">
          <div className="border-b border-white/10 pb-4">
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              Match Details &amp; Team Setup
            </h2>
            <p className="text-xs text-slate-400">
              Rename teams, change jersey colors, total overs, ground name, toss, or public link visibility.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Match Title</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.titleMax}
                value={infoDraft.title}
                onChange={(e) => setInfoDraft({ ...infoDraft, title: e.target.value })}
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Tournament</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.tournamentMax}
                value={infoDraft.tournament}
                onChange={(e) => setInfoDraft({ ...infoDraft, tournament: e.target.value })}
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Venue / Ground</span>
              <input
                type="text"
                maxLength={FIELD_LIMITS.venueMax}
                value={infoDraft.venue}
                onChange={(e) => setInfoDraft({ ...infoDraft, venue: e.target.value })}
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Total Overs</span>
              <input
                type="number"
                min={1}
                max={50}
                value={infoDraft.totalOvers}
                onChange={(e) =>
                  setInfoDraft({ ...infoDraft, totalOvers: Math.max(1, Math.min(50, Number(e.target.value) || 1)) })
                }
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-sm text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10">
            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-slate-300 block">Team A</span>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.teamNameMax}
                  value={infoDraft.teamAName}
                  onChange={(e) => setInfoDraft({ ...infoDraft, teamAName: e.target.value })}
                  className="col-span-2 h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
                />
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.teamShortMax}
                  value={infoDraft.teamAShort}
                  onChange={(e) => setInfoDraft({ ...infoDraft, teamAShort: e.target.value.toUpperCase() })}
                  className="h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-sm text-white uppercase"
                />
              </div>
              <div className="flex items-center gap-2">
                {TEAM_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setInfoDraft({ ...infoDraft, teamAColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full cursor-pointer ${
                      infoDraft.teamAColor === hex ? 'ring-2 ring-white' : 'opacity-65'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="text-xs font-semibold text-slate-300 block">Team B</span>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.teamNameMax}
                  value={infoDraft.teamBName}
                  onChange={(e) => setInfoDraft({ ...infoDraft, teamBName: e.target.value })}
                  className="col-span-2 h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
                />
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.teamShortMax}
                  value={infoDraft.teamBShort}
                  onChange={(e) => setInfoDraft({ ...infoDraft, teamBShort: e.target.value.toUpperCase() })}
                  className="h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg font-mono-num text-sm text-white uppercase"
                />
              </div>
              <div className="flex items-center gap-2">
                {TEAM_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setInfoDraft({ ...infoDraft, teamBColor: hex })}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full cursor-pointer ${
                      infoDraft.teamBColor === hex ? 'ring-2 ring-white' : 'opacity-65'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/10">
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Toss Winner</span>
              <select
                value={infoDraft.tossWinner}
                onChange={(e) => setInfoDraft({ ...infoDraft, tossWinner: e.target.value as 'A' | 'B' | 'none' })}
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              >
                <option value="none">Pending</option>
                <option value="A">{infoDraft.teamAName}</option>
                <option value="B">{infoDraft.teamBName}</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs text-slate-300 block mb-1">Decision</span>
              <select
                value={infoDraft.tossDecision}
                onChange={(e) =>
                  setInfoDraft({ ...infoDraft, tossDecision: e.target.value as 'bat' | 'bowl' | 'none' })
                }
                className="w-full h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white"
              >
                <option value="none">Pending</option>
                <option value="bat">Bat First</option>
                <option value="bowl">Bowl First</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-200 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={infoDraft.isPublic}
                onChange={(e) => setInfoDraft({ ...infoDraft, isPublic: e.target.checked })}
                className="accent-emerald-600 w-4 h-4"
              />
              Public live link enabled
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction(onDeleteMatch, 'Match deleted')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-red-300 hover:text-red-200 bg-red-950/30 hover:bg-red-950/60 border border-red-800/60 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Match
            </button>
            <button
              type="button"
              disabled={busy || isCompletedLocked}
              onClick={() => runAction(() => onSaveMatchInfo(infoDraft), 'Match details saved')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-40"
            >
              <Save className="w-4 h-4" />
              Save Match Details
            </button>
          </div>
        </div>
      )}

      {/* TAB 6: BALL-BY-BALL LOG EDITOR */}
      {tab === 'balls' && (
        <div className="bg-[#121A21] border border-white/10 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              Edit Ball-by-Ball Events
            </h2>
            <p className="text-xs text-slate-400">
              Update individual ball labels or commentary notes, or remove mistaken entries.
            </p>
          </div>

          {balls.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No deliveries recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {balls.map((ball) => (
                <BallRowEditor
                  key={ball.ballId}
                  ball={ball}
                  disabled={busy || isCompletedLocked}
                  onSave={(updates) => runAction(() => onUpdateBall(ball.ballId, updates), 'Ball updated')}
                  onDelete={() => runAction(() => onDeleteBall(ball.ballId), 'Ball deleted')}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BattingPlayerRowEditor({
  player,
  isStriker,
  isNonStriker,
  disabled,
  onSave,
  onDelete,
  onSetStriker,
  onSetNonStriker,
}: {
  player: CricketPlayer;
  isStriker: boolean;
  isNonStriker: boolean;
  disabled: boolean;
  onSave: (u: Partial<CricketPlayer>) => void;
  onDelete: () => void;
  onSetStriker: () => void;
  onSetNonStriker: () => void;
}) {
  const [name, setName] = useState(player.name);
  const [runs, setRuns] = useState(player.runs);
  const [balls, setBalls] = useState(player.balls);
  const [fours, setFours] = useState(player.fours);
  const [sixes, setSixes] = useState(player.sixes);
  const [isOut, setIsOut] = useState(player.isOut);
  const [dismissalText, setDismissalText] = useState(player.dismissalText);

  useEffect(() => {
    setName(player.name);
    setRuns(player.runs);
    setBalls(player.balls);
    setFours(player.fours);
    setSixes(player.sixes);
    setIsOut(player.isOut);
    setDismissalText(player.dismissalText);
  }, [player]);

  return (
    <div className="p-3.5 bg-[#0B1116] border border-white/10 rounded-xl space-y-2.5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
        <input
          type="text"
          value={name}
          maxLength={FIELD_LIMITS.playerNameMax}
          onChange={(e) => setName(e.target.value)}
          className="lg:col-span-3 h-9 px-2.5 bg-[#121A21] border border-white/15 rounded-md text-sm font-medium text-white"
          aria-label="Player name"
        />
        <div className="lg:col-span-5 grid grid-cols-4 gap-2">
          <label className="block">
            <span className="text-[10px] text-slate-400">R</span>
            <input
              type="number"
              min={0}
              value={runs}
              onChange={(e) => setRuns(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded-md font-mono-num text-xs text-white"
            />
          </label>
          <label className="block">
            <span className="text-[10px] text-slate-400">B</span>
            <input
              type="number"
              min={0}
              value={balls}
              onChange={(e) => setBalls(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded-md font-mono-num text-xs text-white"
            />
          </label>
          <label className="block">
            <span className="text-[10px] text-slate-400">4s</span>
            <input
              type="number"
              min={0}
              value={fours}
              onChange={(e) => setFours(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded-md font-mono-num text-xs text-white"
            />
          </label>
          <label className="block">
            <span className="text-[10px] text-slate-400">6s</span>
            <input
              type="number"
              min={0}
              value={sixes}
              onChange={(e) => setSixes(Math.max(0, Number(e.target.value) || 0))}
              className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded-md font-mono-num text-xs text-white"
            />
          </label>
        </div>
        <div className="lg:col-span-4 flex flex-wrap items-center gap-1.5 lg:justify-end">
          <button
            type="button"
            disabled={disabled}
            onClick={onSetStriker}
            className={`px-2 py-1.5 text-[11px] font-semibold rounded border cursor-pointer ${
              isStriker ? 'bg-emerald-600 text-white border-emerald-500' : 'text-slate-300 border-white/15 hover:text-white'
            }`}
          >
            Striker
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onSetNonStriker}
            className={`px-2 py-1.5 text-[11px] font-semibold rounded border cursor-pointer ${
              isNonStriker ? 'bg-slate-600 text-white border-slate-500' : 'text-slate-300 border-white/15 hover:text-white'
            }`}
          >
            Non-Str
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSave({ name, runs, balls, fours, sixes, isOut, dismissalText })}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer disabled:opacity-40"
          >
            <Save className="w-3 h-3" />
            Save
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={onDelete}
            className="p-1.5 text-slate-400 hover:text-red-400 cursor-pointer disabled:opacity-40"
            aria-label={`Delete ${player.name}`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={isOut}
            onChange={(e) => setIsOut(e.target.checked)}
            className="accent-red-600"
          />
          Out
        </label>
        <input
          type="text"
          value={dismissalText}
          maxLength={FIELD_LIMITS.dismissalTextMax}
          onChange={(e) => setDismissalText(e.target.value)}
          placeholder="Dismissal text (e.g., c Rohan b Sahil)"
          className="flex-1 min-w-[180px] h-8 px-2.5 bg-[#121A21] border border-white/10 rounded text-xs text-slate-200 placeholder-slate-500"
        />
      </div>
    </div>
  );
}

function BowlingPlayerRowEditor({
  player,
  isCurrentBowler,
  disabled,
  onSave,
  onSetBowler,
}: {
  player: CricketPlayer;
  isCurrentBowler: boolean;
  disabled: boolean;
  onSave: (u: Partial<CricketPlayer>) => void;
  onSetBowler: () => void;
}) {
  const [overs, setOvers] = useState(player.bowlingOvers);
  const [balls, setBalls] = useState(player.bowlingBalls);
  const [maidens, setMaidens] = useState(player.maidens);
  const [runsConceded, setRunsConceded] = useState(player.runsConceded);
  const [wickets, setWickets] = useState(player.wickets);

  useEffect(() => {
    setOvers(player.bowlingOvers);
    setBalls(player.bowlingBalls);
    setMaidens(player.maidens);
    setRunsConceded(player.runsConceded);
    setWickets(player.wickets);
  }, [player]);

  return (
    <div className="p-3.5 bg-[#0B1116] border border-white/10 rounded-xl grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
      <div className="lg:col-span-3 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-white truncate">{player.name}</span>
        {isCurrentBowler && <span className="text-[11px] text-amber-400 font-medium">Active</span>}
      </div>
      <div className="lg:col-span-6 grid grid-cols-5 gap-2">
        <label className="block">
          <span className="text-[10px] text-slate-400">O</span>
          <input
            type="number"
            min={0}
            value={overs}
            onChange={(e) => setOvers(Math.max(0, Number(e.target.value) || 0))}
            className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded font-mono-num text-xs text-white"
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-400">Balls</span>
          <input
            type="number"
            min={0}
            max={5}
            value={balls}
            onChange={(e) => setBalls(Math.max(0, Math.min(5, Number(e.target.value) || 0)))}
            className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded font-mono-num text-xs text-white"
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-400">M</span>
          <input
            type="number"
            min={0}
            value={maidens}
            onChange={(e) => setMaidens(Math.max(0, Number(e.target.value) || 0))}
            className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded font-mono-num text-xs text-white"
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-400">R</span>
          <input
            type="number"
            min={0}
            value={runsConceded}
            onChange={(e) => setRunsConceded(Math.max(0, Number(e.target.value) || 0))}
            className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded font-mono-num text-xs text-white"
          />
        </label>
        <label className="block">
          <span className="text-[10px] text-slate-400">W</span>
          <input
            type="number"
            min={0}
            max={20}
            value={wickets}
            onChange={(e) => setWickets(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
            className="w-full h-9 px-2 bg-[#121A21] border border-white/15 rounded font-mono-num text-xs text-white"
          />
        </label>
      </div>
      <div className="lg:col-span-3 flex items-center gap-2 lg:justify-end">
        <button
          type="button"
          disabled={disabled}
          onClick={onSetBowler}
          className={`px-2.5 py-1.5 text-[11px] font-semibold rounded border cursor-pointer ${
            isCurrentBowler ? 'bg-amber-500 text-slate-950 border-amber-400' : 'text-slate-300 border-white/15 hover:text-white'
          }`}
        >
          Set Bowler
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() =>
            onSave({
              bowlingOvers: overs,
              bowlingBalls: balls,
              maidens,
              runsConceded,
              wickets,
            })
          }
          className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer disabled:opacity-40"
        >
          <Save className="w-3 h-3" />
          Save
        </button>
      </div>
    </div>
  );
}

function BallRowEditor({
  ball,
  disabled,
  onSave,
  onDelete,
}: {
  ball: BallEvent;
  disabled: boolean;
  onSave: (u: Partial<BallEvent>) => void;
  onDelete: () => void;
}) {
  const [label, setLabel] = useState(ball.label);
  const [commentary, setCommentary] = useState(ball.commentary);

  return (
    <div className="p-3 bg-[#0B1116] border border-white/10 rounded-lg flex flex-col sm:flex-row sm:items-center gap-2.5">
      <div className="flex items-center gap-2 shrink-0">
        <span className="font-mono-num text-xs text-slate-400 w-9">
          {ball.overNumber}.{ball.ballNumber}
        </span>
        <input
          type="text"
          value={label}
          maxLength={FIELD_LIMITS.ballLabelMax}
          onChange={(e) => setLabel(e.target.value)}
          className="w-16 h-8 px-2 bg-[#121A21] border border-white/15 rounded font-mono-num text-xs font-bold text-white text-center"
        />
      </div>
      <input
        type="text"
        value={commentary}
        maxLength={FIELD_LIMITS.commentaryMax}
        onChange={(e) => setCommentary(e.target.value)}
        className="flex-1 h-8 px-2.5 bg-[#121A21] border border-white/15 rounded text-xs text-slate-200"
      />
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSave({ label: label.trim() || '0', commentary: commentary.trim() })}
          className="px-2.5 py-1.5 text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer disabled:opacity-40"
        >
          Save
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onDelete}
          className="p-1.5 text-slate-400 hover:text-red-400 cursor-pointer disabled:opacity-40"
          aria-label="Delete ball event"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
