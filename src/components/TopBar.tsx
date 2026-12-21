import React from 'react';
import { Tv, Radio, SlidersHorizontal, LayoutGrid } from 'lucide-react';
import { AppView } from '../types/cricket';

interface TopBarProps {
  view: AppView;
  onChangeView: (view: AppView) => void;
  onNewMatch: () => void;
  userDisplayName: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authReady: boolean;
}

export function TopBar({
  view,
  onChangeView,
  onNewMatch,
  userDisplayName,
  onSignIn,
  onSignOut,
  authReady,
}: TopBarProps) {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'scoreboard', label: 'Scoreboard' },
    { id: 'edit', label: 'Edit Panel' },
    { id: 'overlay', label: 'TV Overlay' },
    { id: 'matches', label: 'Matches' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 h-14 bg-[#0B1116]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onChangeView('scoreboard')}
            className="font-display text-2xl font-extrabold tracking-wide text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
          >
            Maidaan Live
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeView(item.id)}
                  className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-0.5 bg-emerald-500" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="flex items-center gap-3 shrink-0">
            {authReady && userDisplayName ? (
              <button
                type="button"
                onClick={onNewMatch}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                New Match
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Account strip only shown on desktop matches/edit or mobile via subtle inline controls inside views */}
      {userDisplayName && view === 'matches' && (
        <div className="bg-[#121A21] border-b border-white/5">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex items-center justify-between text-xs text-slate-400">
            <span>Signed in as {userDisplayName}</span>
            <button
              type="button"
              onClick={onSignOut}
              className="text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Mobile bottom tab bar — compact 56px height (< 15% mobile viewport combined with 56px top bar) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#0B1116]/95 backdrop-blur-md border-t border-white/10 grid grid-cols-4"
        aria-label="Mobile navigation"
      >
        <button
          type="button"
          onClick={() => onChangeView('scoreboard')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
            view === 'scoreboard' ? 'text-emerald-400' : 'text-slate-400'
          }`}
        >
          <Radio className="w-4 h-4" />
          <span>Live</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeView('edit')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
            view === 'edit' ? 'text-emerald-400' : 'text-slate-400'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeView('overlay')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
            view === 'overlay' ? 'text-emerald-400' : 'text-slate-400'
          }`}
        >
          <Tv className="w-4 h-4" />
          <span>Overlay</span>
        </button>
        <button
          type="button"
          onClick={() => onChangeView('matches')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
            view === 'matches' ? 'text-emerald-400' : 'text-slate-400'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Matches</span>
        </button>
      </nav>
    </>
  );
}
