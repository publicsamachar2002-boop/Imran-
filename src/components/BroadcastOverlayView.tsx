import React, { useState } from 'react';
import { Copy, Check, Maximize2, Minimize2 } from 'lucide-react';
import { CricketMatch, CricketPlayer } from '../types/cricket';
import {
  buildStatusLabel,
  calcEconomy,
  calcRunRate,
  formatOvers,
  getActiveInnings,
  getBallChipTone,
  getChaseSummary,
  getTeamMeta,
} from '../lib/cricketUtils';

interface BroadcastOverlayViewProps {
  match: CricketMatch;
  players: CricketPlayer[];
  isCloudMatch: boolean;
}

type BackdropMode = 'stadium' | 'greenscreen' | 'dark';

export function BroadcastOverlayView({ match, players, isCloudMatch }: BroadcastOverlayViewProps) {
  const [backdrop, setBackdrop] = useState<BackdropMode>('stadium');
  const [copied, setCopied] = useState(false);
  const [hideControls, setHideControls] = useState(false);

  const inn = getActiveInnings(match);
  const batTeam = getTeamMeta(match, inn.battingTeam);
  const bowlTeam = getTeamMeta(match, inn.bowlingTeam);
  const striker = players.find((p) => p.playerId === inn.strikerId);
  const nonStriker = players.find((p) => p.playerId === inn.nonStrikerId);
  const bowler = players.find((p) => p.playerId === inn.bowlerId);
  const crr = calcRunRate(inn.runs, inn.overs, inn.balls);
  const chase = getChaseSummary(match);
  const lastBalls = inn.recentBalls.slice(-6);

  const handleCopyLink = async () => {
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

  const stageBgClass =
    backdrop === 'greenscreen'
      ? 'bg-[#00B140]'
      : backdrop === 'dark'
      ? 'bg-[#05080B]'
      : 'bg-[#0B1116]';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-20 md:pb-10 space-y-5">
      {!hideControls && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-wide text-white">
              Broadcast TV Overlay
            </h1>
            <p className="text-sm text-slate-400">
              Use the green-screen mode inside OBS or YouTube Live to place this live ticker over camera video.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-1 bg-[#121A21] border border-white/10 rounded-lg">
              {(
                [
                  { id: 'stadium', label: 'Stadium' },
                  { id: 'greenscreen', label: 'Green Screen' },
                  { id: 'dark', label: 'Dark' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setBackdrop(m.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    backdrop === m.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#121A21] hover:bg-[#18232C] border border-white/15 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Link Copied' : 'Share Live Link'}
            </button>
            <button
              type="button"
              onClick={() => setHideControls(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#121A21] hover:bg-[#18232C] border border-white/15 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Clean View
            </button>
          </div>
        </div>
      )}

      {/* 16:9 Live Broadcast Stage */}
      <div
        className={`relative w-full aspect-[16/9] min-h-[340px] rounded-2xl overflow-hidden border border-white/10 ${stageBgClass}`}
      >
        {backdrop === 'stadium' && (
          <>
            <img
              src="/src/assets/images/cricket_pitch_night_1797863999676.jpg"
              alt="Floodlit cricket pitch"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/45" />
          </>
        )}

        {hideControls && (
          <button
            type="button"
            onClick={() => setHideControls(false)}
            className="absolute top-4 right-4 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-black/65 hover:bg-black/85 border border-white/20 rounded-lg cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Show Controls
          </button>
        )}

        {/* Top-left subtle match bug */}
        <div className="absolute top-5 left-5 right-5 flex items-center justify-between gap-4">
          <div className="bg-[#0B1116]/92 backdrop-blur-md border border-white/15 rounded-lg px-3.5 py-2 flex items-center gap-3">
            {match.status === 'live' && (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-400 tracking-wide">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                LIVE
              </span>
            )}
            {match.status !== 'live' && (
              <span className="text-xs font-semibold text-amber-400 tracking-wide">
                {buildStatusLabel(match.status)}
              </span>
            )}
            <span className="text-slate-500" aria-hidden="true">·</span>
            <span className="text-xs font-medium text-slate-200 truncate max-w-[260px]">
              {match.tournament || match.title}
            </span>
          </div>
          {match.target > 0 && match.currentInnings === 2 && (
            <div className="hidden sm:flex items-center bg-[#0B1116]/92 backdrop-blur-md border border-white/15 rounded-lg px-3.5 py-2 text-xs text-slate-200 font-mono-num">
              TARGET {match.target}
            </div>
          )}
        </div>

        {/* Lower-third TV broadcast scoreboard bar */}
        <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6">
          <div className="bg-[#0B1116]/95 backdrop-blur-md border border-white/15 rounded-xl overflow-hidden shadow-2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Team score block */}
              <div
                className="lg:col-span-4 px-5 py-3.5 flex items-center justify-between gap-4 text-white"
                style={{ backgroundColor: batTeam.color }}
              >
                <div className="min-w-0">
                  <div className="font-display text-2xl sm:text-3xl font-extrabold leading-none tracking-wide truncate">
                    {batTeam.short}
                  </div>
                  <div className="text-[11px] font-medium text-white/85 truncate mt-0.5">
                    vs {bowlTeam.short} · {match.totalOvers} Ov
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono-num text-3xl sm:text-4xl font-bold leading-none">
                    {inn.runs}/{inn.wickets}
                  </div>
                  <div className="font-mono-num text-xs text-white/90 mt-1">
                    {formatOvers(inn.overs, inn.balls)} OV · CRR {crr}
                  </div>
                </div>
              </div>

              {/* Active batters */}
              <div className="lg:col-span-3 px-4 py-3 border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col justify-center gap-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white truncate">
                    {striker ? `${striker.name}*` : 'Striker —'}
                  </span>
                  <span className="font-mono-num text-slate-100 shrink-0">
                    {striker ? `${striker.runs} (${striker.balls})` : '0 (0)'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-slate-400">
                  <span className="truncate">{nonStriker ? nonStriker.name : 'Non-striker —'}</span>
                  <span className="font-mono-num shrink-0">
                    {nonStriker ? `${nonStriker.runs} (${nonStriker.balls})` : '0 (0)'}
                  </span>
                </div>
              </div>

              {/* Bowler & this over */}
              <div className="lg:col-span-5 px-4 py-3 border-t lg:border-t-0 lg:border-l border-white/10 flex flex-col justify-center gap-2">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="text-slate-200 font-medium truncate">
                    {bowler ? bowler.name : 'Bowler —'}
                  </span>
                  <span className="font-mono-num text-slate-300 shrink-0">
                    {bowler
                      ? `${bowler.wickets}-${bowler.runsConceded} (${formatOvers(bowler.bowlingOvers, bowler.bowlingBalls)}) · Econ ${calcEconomy(bowler.runsConceded, bowler.bowlingOvers, bowler.bowlingBalls)}`
                      : '0-0 (0.0)'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto">
                  {lastBalls.length === 0 ? (
                    <span className="text-[11px] text-slate-500">Over starting</span>
                  ) : (
                    lastBalls.map((b, i) => (
                      <span
                        key={`${b}-${i}`}
                        className={`min-w-[28px] h-7 px-1.5 rounded border text-[11px] font-mono-num flex items-center justify-center shrink-0 ${getBallChipTone(b)}`}
                      >
                        {b}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Bottom info ticker */}
            <div className="px-5 py-1.5 bg-black/50 border-t border-white/10 flex items-center justify-between gap-4 text-[11px] text-slate-300">
              <span className="truncate font-medium">
                {chase || match.bannerNote || `${match.venue} · ${match.title}`}
              </span>
              <span className="font-display font-bold tracking-wider text-slate-400 whitespace-nowrap shrink-0">
                MAIDAAN LIVE
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
