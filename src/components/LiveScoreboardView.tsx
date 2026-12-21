import React, { useState } from 'react';
import { Copy, Check, SlidersHorizontal, Tv, Cloud, HardDrive } from 'lucide-react';
import { BallEvent, CricketMatch, CricketPlayer, InningsSummary } from '../types/cricket';
import {
  buildStatusLabel,
  calcEconomy,
  calcExtrasTotal,
  calcRunRate,
  calcStrikeRate,
  formatOvers,
  getActiveInnings,
  getBallChipTone,
  getChaseSummary,
  getRequiredRunRate,
  getTeamMeta,
} from '../lib/cricketUtils';

interface LiveScoreboardViewProps {
  match: CricketMatch;
  players: CricketPlayer[];
  balls: BallEvent[];
  isCloudMatch: boolean;
  canEdit: boolean;
  onOpenEdit: () => void;
  onOpenOverlay: () => void;
}

export function LiveScoreboardView({
  match,
  players,
  balls,
  isCloudMatch,
  canEdit,
  onOpenEdit,
  onOpenOverlay,
}: LiveScoreboardViewProps) {
  const [scorecardInnings, setScorecardInnings] = useState<1 | 2>(match.currentInnings);
  const [copied, setCopied] = useState(false);

  const activeInn = getActiveInnings(match);
  const batTeam = getTeamMeta(match, activeInn.battingTeam);
  const bowlTeam = getTeamMeta(match, activeInn.bowlingTeam);
  const otherInn = match.currentInnings === 2 ? match.innings1 : null;
  const otherTeam = otherInn ? getTeamMeta(match, otherInn.battingTeam) : null;

  const striker = players.find((p) => p.playerId === activeInn.strikerId);
  const nonStriker = players.find((p) => p.playerId === activeInn.nonStrikerId);
  const bowler = players.find((p) => p.playerId === activeInn.bowlerId);
  const crr = calcRunRate(activeInn.runs, activeInn.overs, activeInn.balls);
  const rrr = getRequiredRunRate(match);
  const chase = getChaseSummary(match);

  const displayedInn: InningsSummary = scorecardInnings === 2 ? match.innings2 : match.innings1;
  const displayedBatTeam = getTeamMeta(match, displayedInn.battingTeam);
  const displayedBowlTeam = getTeamMeta(match, displayedInn.bowlingTeam);

  const battingRoster = players
    .filter((p) => p.teamSide === displayedInn.battingTeam)
    .sort((a, b) => a.battingOrder - b.battingOrder);

  const bowlingRoster = players
    .filter(
      (p) =>
        p.teamSide === displayedInn.bowlingTeam &&
        (p.bowlingOvers > 0 || p.bowlingBalls > 0 || p.runsConceded > 0 || p.wickets > 0 || p.playerId === displayedInn.bowlerId)
    )
    .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded);

  const allBowlingFallback =
    bowlingRoster.length > 0
      ? bowlingRoster
      : players
          .filter((p) => p.teamSide === displayedInn.bowlingTeam)
          .sort((a, b) => a.battingOrder - b.battingOrder)
          .slice(0, 6);

  const extrasTotal = calcExtrasTotal(displayedInn);
  const inningsBalls = balls.filter((b) => b.innings === match.currentInnings).slice(0, 12);

  const handleShare = async () => {
    const url = new URL(window.location.href);
    if (isCloudMatch) {
      url.searchParams.set('match', match.matchId);
      url.searchParams.set('view', 'scoreboard');
    }
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 pb-24 md:pb-12 space-y-8">
      {/* HERO BROADCAST SCOREBOARD */}
      <section className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#121A21]">
        <img
          src="/src/assets/images/cricket_stadium_hero_1797864000277.jpg"
          alt="Local cricket ground at dusk"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1116] via-[#0B1116]/80 to-[#0B1116]/55" />

        <div className="relative z-10 p-6 sm:p-8 lg:p-10 space-y-6">
          {/* Unboxed metadata top row (Zero-Pill Discipline) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-300">
              {match.status === 'live' ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-red-400">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                  Live
                </span>
              ) : (
                <span className="font-semibold text-amber-400">{buildStatusLabel(match.status)}</span>
              )}
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{match.tournament || match.title}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{match.venue}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                {isCloudMatch ? <Cloud className="w-3.5 h-3.5 text-emerald-400" /> : <HardDrive className="w-3.5 h-3.5" />}
                {isCloudMatch ? 'Cloud Live' : 'Local Mode'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Share'}
              </button>
              <button
                type="button"
                onClick={onOpenOverlay}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Tv className="w-3.5 h-3.5" />
                TV Overlay
              </button>
              <button
                type="button"
                onClick={onOpenEdit}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                {canEdit ? 'Edit & Score' : 'View Editor'}
              </button>
            </div>
          </div>

          {/* Main Score Display */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
            <div className="lg:col-span-7 space-y-2">
              <p className="text-sm font-medium text-slate-300 text-balance">
                {match.title}
              </p>
              <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
                <div className="flex items-center gap-3">
                  <span
                    className="w-3 h-8 rounded-sm shrink-0"
                    style={{ backgroundColor: batTeam.color }}
                    aria-hidden="true"
                  />
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-wide text-white leading-none">
                    {batTeam.name}
                  </h1>
                </div>
                <div className="font-mono-num text-5xl sm:text-6xl lg:text-7xl font-bold text-white leading-none tracking-tight">
                  {activeInn.runs}/{activeInn.wickets}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300 font-mono-num pt-1">
                <span>
                  Overs {formatOvers(activeInn.overs, activeInn.balls)} / {match.totalOvers}.0
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>CRR {crr}</span>
                {match.currentInnings === 2 && match.target > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-amber-300">Target {match.target}</span>
                    {rrr && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-amber-300">RRR {rrr}</span>
                      </>
                    )}
                  </>
                )}
              </div>
              {(chase || match.bannerNote) && (
                <p className="text-sm sm:text-base font-medium text-emerald-300 pt-1">
                  {chase || match.bannerNote}
                </p>
              )}
            </div>

            {/* Secondary Innings Summary + This Over */}
            <div className="lg:col-span-5 space-y-4 lg:text-right">
              {otherInn && otherTeam && (
                <div className="text-sm text-slate-300">
                  <span className="text-slate-400">{otherTeam.name} · 1st Innings</span>
                  <div className="font-mono-num text-xl font-semibold text-white">
                    {otherInn.runs}/{otherInn.wickets}{' '}
                    <span className="text-sm text-slate-400 font-normal">
                      ({formatOvers(otherInn.overs, otherInn.balls)} ov)
                    </span>
                  </div>
                </div>
              )}
              {!otherInn && (
                <div className="text-sm text-slate-300">
                  <span className="text-slate-400">Bowling</span>
                  <div className="font-display text-2xl font-bold text-white tracking-wide">
                    {bowlTeam.name}
                  </div>
                </div>
              )}

              <div>
                <div className="text-xs text-slate-400 mb-2">Recent Balls</div>
                <div className="flex flex-wrap lg:justify-end items-center gap-1.5">
                  {activeInn.recentBalls.length === 0 ? (
                    <span className="text-xs text-slate-500">No balls recorded yet</span>
                  ) : (
                    activeInn.recentBalls.slice(-10).map((label, idx) => (
                      <span
                        key={`${label}-${idx}`}
                        className={`min-w-[34px] h-8 px-2 rounded-md border text-xs font-mono-num flex items-center justify-center ${getBallChipTone(label)}`}
                      >
                        {label}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Active Crease Row — hairline separated, zero nested boxes */}
          <div className="pt-5 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <div className="text-xs text-slate-400 mb-1">Striker</div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-base font-semibold text-white truncate">
                  {striker ? `${striker.name}*` : 'Not selected'}
                </span>
                <span className="font-mono-num text-lg font-bold text-white shrink-0">
                  {striker ? `${striker.runs} (${striker.balls})` : '0 (0)'}
                </span>
              </div>
              {striker && (
                <div className="text-xs text-slate-400 font-mono-num mt-0.5">
                  {striker.fours} fours · {striker.sixes} sixes · SR {calcStrikeRate(striker.runs, striker.balls)}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs text-slate-400 mb-1">Non-Striker</div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-base font-semibold text-slate-200 truncate">
                  {nonStriker ? nonStriker.name : 'Not selected'}
                </span>
                <span className="font-mono-num text-lg font-semibold text-slate-200 shrink-0">
                  {nonStriker ? `${nonStriker.runs} (${nonStriker.balls})` : '0 (0)'}
                </span>
              </div>
              {nonStriker && (
                <div className="text-xs text-slate-400 font-mono-num mt-0.5">
                  {nonStriker.fours} fours · {nonStriker.sixes} sixes · SR {calcStrikeRate(nonStriker.runs, nonStriker.balls)}
                </div>
              )}
            </div>

            <div>
              <div className="text-xs text-slate-400 mb-1">Current Bowler</div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-base font-semibold text-white truncate">
                  {bowler ? bowler.name : 'Not selected'}
                </span>
                <span className="font-mono-num text-lg font-bold text-white shrink-0">
                  {bowler ? `${bowler.wickets}-${bowler.runsConceded}` : '0-0'}
                </span>
              </div>
              {bowler && (
                <div className="text-xs text-slate-400 font-mono-num mt-0.5">
                  Overs {formatOvers(bowler.bowlingOvers, bowler.bowlingBalls)} · M {bowler.maidens} · Econ{' '}
                  {calcEconomy(bowler.runsConceded, bowler.bowlingOvers, bowler.bowlingBalls)}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* FULL SCORECARD & COMMENTARY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Full Scorecard
            </h2>
            <div className="flex items-center p-1 bg-[#121A21] border border-white/10 rounded-lg self-start">
              {([1, 2] as const).map((n) => {
                const inn = n === 1 ? match.innings1 : match.innings2;
                const t = getTeamMeta(match, inn.battingTeam);
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setScorecardInnings(n)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      scorecardInnings === n
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.short} · {inn.runs}/{inn.wickets}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Batting Table */}
          <div className="overflow-x-auto bg-[#121A21] border border-white/10 rounded-xl">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">{displayedBatTeam.name} Batting</span>
              <span className="font-mono-num text-xs text-slate-400">
                {displayedInn.runs}/{displayedInn.wickets} ({formatOvers(displayedInn.overs, displayedInn.balls)} ov)
              </span>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="text-left font-medium px-4 py-2.5">Batter</th>
                  <th className="text-right font-medium px-2 py-2.5 w-14">R</th>
                  <th className="text-right font-medium px-2 py-2.5 w-14">B</th>
                  <th className="text-right font-medium px-2 py-2.5 w-12">4s</th>
                  <th className="text-right font-medium px-2 py-2.5 w-12">6s</th>
                  <th className="text-right font-medium px-4 py-2.5 w-20">SR</th>
                </tr>
              </thead>
              <tbody>
                {battingRoster.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500 text-xs">
                      No players added for {displayedBatTeam.name} yet.
                    </td>
                  </tr>
                ) : (
                  battingRoster.map((p) => {
                    const isCrease =
                      scorecardInnings === match.currentInnings &&
                      (p.playerId === displayedInn.strikerId || p.playerId === displayedInn.nonStrikerId);
                    const isStriker =
                      scorecardInnings === match.currentInnings && p.playerId === displayedInn.strikerId;
                    return (
                      <tr
                        key={p.playerId}
                        className={`border-b border-white/5 last:border-0 transition-colors ${
                          isCrease ? 'bg-emerald-950/25' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-100">
                            {p.name}
                            {isStriker && <span className="text-emerald-400 ml-1">*</span>}
                          </div>
                          <div className="text-xs text-slate-400">
                            {p.isOut
                              ? p.dismissalText || 'out'
                              : isCrease
                              ? 'batting'
                              : p.balls > 0 || p.runs > 0
                              ? 'not out'
                              : 'yet to bat'}
                          </div>
                        </td>
                        <td className="text-right font-mono-num font-semibold text-white px-2 py-2.5">
                          {p.runs}
                        </td>
                        <td className="text-right font-mono-num text-slate-300 px-2 py-2.5">{p.balls}</td>
                        <td className="text-right font-mono-num text-slate-400 px-2 py-2.5">{p.fours}</td>
                        <td className="text-right font-mono-num text-slate-400 px-2 py-2.5">{p.sixes}</td>
                        <td className="text-right font-mono-num text-slate-300 px-4 py-2.5">
                          {calcStrikeRate(p.runs, p.balls)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            <div className="px-4 py-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                Extras: <span className="font-mono-num text-slate-200">{extrasTotal}</span> (WD{' '}
                {displayedInn.extras.wides}, NB {displayedInn.extras.noBalls}, B {displayedInn.extras.byes}, LB{' '}
                {displayedInn.extras.legByes})
              </span>
              <span className="font-mono-num text-slate-200 font-semibold">
                Total {displayedInn.runs}/{displayedInn.wickets}
              </span>
            </div>
          </div>

          {/* Bowling Table */}
          <div className="overflow-x-auto bg-[#121A21] border border-white/10 rounded-xl">
            <div className="px-4 py-3 border-b border-white/10">
              <span className="text-sm font-semibold text-white">{displayedBowlTeam.name} Bowling</span>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs text-slate-400">
                  <th className="text-left font-medium px-4 py-2.5">Bowler</th>
                  <th className="text-right font-medium px-2 py-2.5 w-16">O</th>
                  <th className="text-right font-medium px-2 py-2.5 w-12">M</th>
                  <th className="text-right font-medium px-2 py-2.5 w-14">R</th>
                  <th className="text-right font-medium px-2 py-2.5 w-12">W</th>
                  <th className="text-right font-medium px-4 py-2.5 w-20">Econ</th>
                </tr>
              </thead>
              <tbody>
                {allBowlingFallback.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500 text-xs">
                      No bowlers added for {displayedBowlTeam.name} yet.
                    </td>
                  </tr>
                ) : (
                  allBowlingFallback.map((p) => {
                    const isCurrent =
                      scorecardInnings === match.currentInnings && p.playerId === displayedInn.bowlerId;
                    return (
                      <tr
                        key={p.playerId}
                        className={`border-b border-white/5 last:border-0 ${
                          isCurrent ? 'bg-amber-950/20' : 'hover:bg-white/[0.02]'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-100">
                          {p.name}
                          {isCurrent && <span className="text-amber-400 ml-1.5 text-xs">· bowling</span>}
                        </td>
                        <td className="text-right font-mono-num text-slate-300 px-2 py-2.5">
                          {formatOvers(p.bowlingOvers, p.bowlingBalls)}
                        </td>
                        <td className="text-right font-mono-num text-slate-400 px-2 py-2.5">{p.maidens}</td>
                        <td className="text-right font-mono-num text-slate-300 px-2 py-2.5">{p.runsConceded}</td>
                        <td className="text-right font-mono-num font-semibold text-white px-2 py-2.5">
                          {p.wickets}
                        </td>
                        <td className="text-right font-mono-num text-slate-300 px-4 py-2.5">
                          {calcEconomy(p.runsConceded, p.bowlingOvers, p.bowlingBalls)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Ball-by-Ball Commentary Column */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="border-b border-white/10 pb-3">
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Ball-by-Ball Log
            </h2>
          </div>

          <div className="bg-[#121A21] border border-white/10 rounded-xl divide-y divide-white/5">
            {inningsBalls.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                Deliveries recorded in the Edit Panel will appear here live.
              </div>
            ) : (
              inningsBalls.map((ball) => (
                <div key={ball.ballId} className="p-4 flex items-start gap-3">
                  <div className="shrink-0 flex flex-col items-center gap-1 w-10">
                    <span
                      className={`min-w-[34px] h-7 px-1.5 rounded border text-xs font-mono-num flex items-center justify-center ${getBallChipTone(ball.label)}`}
                    >
                      {ball.label}
                    </span>
                    <span className="font-mono-num text-[11px] text-slate-500">
                      {ball.overNumber}.{ball.ballNumber}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-200 truncate">
                      {ball.bowlerName || 'Bowler'} to {ball.batterName || 'Batter'}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                      {ball.commentary || `${ball.label} scored on this delivery.`}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Match details summary */}
          <div className="pt-2 space-y-2 text-xs text-slate-400">
            <div className="flex justify-between gap-4 py-1.5 border-b border-white/5">
              <span>Format</span>
              <span className="text-slate-200 font-mono-num">{match.totalOvers} overs per side</span>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-white/5">
              <span>Ground</span>
              <span className="text-slate-200 text-right">{match.venue}</span>
            </div>
            <div className="flex justify-between gap-4 py-1.5 border-b border-white/5">
              <span>Toss</span>
              <span className="text-slate-200 text-right">
                {match.tossWinner === 'none'
                  ? 'Pending'
                  : `${getTeamMeta(match, match.tossWinner).name} chose to ${match.tossDecision}`}
              </span>
            </div>
            <div className="flex justify-between gap-4 py-1.5">
              <span>Scorer</span>
              <span className="text-slate-200 text-right">{match.ownerName}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
