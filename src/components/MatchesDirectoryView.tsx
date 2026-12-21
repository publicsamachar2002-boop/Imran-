import React, { useState } from 'react';
import { Plus, Cloud, HardDrive, Trash2, Sparkles } from 'lucide-react';
import { CricketMatch } from '../types/cricket';
import { buildStatusLabel, formatOvers, getActiveInnings, getTeamMeta } from '../lib/cricketUtils';

interface MatchesDirectoryViewProps {
  cloudMatches: CricketMatch[];
  localMatches: CricketMatch[];
  activeMatchId: string;
  currentUid: string | null;
  loadingCloud: boolean;
  onSelectMatch: (matchId: string, source: 'cloud' | 'local', nextView: 'scoreboard' | 'edit') => void;
  onDeleteMatch: (matchId: string, source: 'cloud' | 'local') => void;
  onNewMatch: () => void;
  onLoadSample: () => void;
  onSignIn: () => void;
}

export function MatchesDirectoryView({
  cloudMatches,
  localMatches,
  activeMatchId,
  currentUid,
  loadingCloud,
  onSelectMatch,
  onDeleteMatch,
  onNewMatch,
  onLoadSample,
  onSignIn,
}: MatchesDirectoryViewProps) {
  const [filter, setFilter] = useState<'all' | 'live' | 'mine' | 'local'>('all');

  const combined: Array<{ match: CricketMatch; source: 'cloud' | 'local' }> = [
    ...cloudMatches.map((m) => ({ match: m, source: 'cloud' as const })),
    ...localMatches.map((m) => ({ match: m, source: 'local' as const })),
  ];

  const uniqueMap = new Map<string, { match: CricketMatch; source: 'cloud' | 'local' }>();
  for (const item of combined) {
    uniqueMap.set(`${item.source}:${item.match.matchId}`, item);
  }
  const allItems = Array.from(uniqueMap.values());

  const filtered = allItems.filter(({ match, source }) => {
    if (filter === 'live') return match.status === 'live';
    if (filter === 'mine') return source === 'cloud' && Boolean(currentUid) && match.ownerId === currentUid;
    if (filter === 'local') return source === 'local';
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-white">Matches</h1>
          <p className="text-sm text-slate-400">
            Switch between live cloud broadcasts and local on-device matches.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#121A21] hover:bg-[#18232C] border border-white/15 rounded-lg transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Load Demo Match
          </button>
          <button
            type="button"
            onClick={onNewMatch}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Match
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center p-1 bg-[#121A21] border border-white/10 rounded-lg">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'live', label: 'Live Now' },
              { id: 'mine', label: 'My Cloud' },
              { id: 'local', label: 'On Device' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!currentUid && (
          <button
            type="button"
            onClick={onSignIn}
            className="text-xs text-emerald-400 hover:text-emerald-300 underline underline-offset-4 cursor-pointer"
          >
            Sign in with Google to publish live matches to the cloud
          </button>
        )}
      </div>

      {loadingCloud && allItems.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-44 rounded-xl bg-[#121A21] border border-white/10 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#121A21] border border-white/10 rounded-xl p-10 text-center space-y-3">
          <p className="text-base font-semibold text-white">No matches in this view</p>
          <p className="text-sm text-slate-400">
            Create a new local cricket match or load the demo match to explore all scoring and edit tools.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onNewMatch}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
            >
              Create Match
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="px-4 py-2 text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/15 rounded-lg cursor-pointer"
            >
              Load Demo
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(({ match, source }) => {
            const active = match.matchId === activeMatchId;
            const inn = getActiveInnings(match);
            const tBat = getTeamMeta(match, inn.battingTeam);
            const tBowl = getTeamMeta(match, inn.bowlingTeam);
            const isOwner = source === 'local' || (Boolean(currentUid) && match.ownerId === currentUid);

            return (
              <div
                key={`${source}:${match.matchId}`}
                className={`bg-[#121A21] border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                  active ? 'border-emerald-500/70' : 'border-white/10 hover:border-white/25'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span className={match.status === 'live' ? 'text-red-400 font-semibold' : 'text-amber-400 font-semibold'}>
                      {buildStatusLabel(match.status)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {source === 'cloud' ? (
                        <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <HardDrive className="w-3.5 h-3.5" />
                      )}
                      {source === 'cloud' ? 'Cloud' : 'Device'}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-xl font-bold tracking-wide text-white truncate">
                      {match.title}
                    </h3>
                    <p className="text-xs text-slate-400 truncate mt-0.5">
                      {match.venue} · {match.totalOvers} Overs
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-white truncate">{tBat.name}</span>
                      <span className="font-mono-num font-bold text-white shrink-0">
                        {inn.runs}/{inn.wickets} ({formatOvers(inn.overs, inn.balls)})
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm text-slate-400">
                      <span className="truncate">{tBowl.name}</span>
                      <span className="font-mono-num shrink-0">
                        {match.currentInnings === 2
                          ? `${match.innings1.runs}/${match.innings1.wickets}`
                          : 'Yet to bat'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectMatch(match.matchId, source, 'scoreboard')}
                    className="flex-1 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer"
                  >
                    Scoreboard
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectMatch(match.matchId, source, 'edit')}
                    className="flex-1 py-2 text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/15 rounded-lg transition-colors cursor-pointer"
                  >
                    {isOwner ? 'Edit Match' : 'Open'}
                  </button>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => onDeleteMatch(match.matchId, source)}
                      className="min-w-[36px] min-h-[34px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/30 transition-colors cursor-pointer"
                      aria-label={`Delete ${match.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
