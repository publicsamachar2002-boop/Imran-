import React, { useState } from 'react';
import { X, Cloud, HardDrive } from 'lucide-react';
import { CreateMatchInput } from '../services/matchService';
import { FIELD_LIMITS } from '../types/cricket';
import { getShortCode } from '../lib/cricketUtils';

interface NewMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  onCreate: (input: CreateMatchInput, mode: 'cloud' | 'local') => Promise<void>;
}

const OVER_PRESETS = [6, 8, 10, 12, 15, 20];
const TEAM_COLORS = [
  '#16a34a',
  '#d97706',
  '#2563eb',
  '#dc2626',
  '#0891b2',
  '#7c3aed',
];

export function NewMatchModal({ isOpen, onClose, isSignedIn, onCreate }: NewMatchModalProps) {
  const [title, setTitle] = useState('');
  const [tournament, setTournament] = useState('Local Cricket Cup');
  const [venue, setVenue] = useState('');
  const [teamAName, setTeamAName] = useState('');
  const [teamAColor, setTeamAColor] = useState('#16a34a');
  const [teamBName, setTeamBName] = useState('');
  const [teamBColor, setTeamBColor] = useState('#d97706');
  const [totalOvers, setTotalOvers] = useState(10);
  const [tossWinner, setTossWinner] = useState<'A' | 'B'>('A');
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');
  const [teamARoster, setTeamARoster] = useState('');
  const [teamBRoster, setTeamBRoster] = useState('');
  const [bannerNote, setBannerNote] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const parseRoster = (raw: string) =>
    raw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (mode: 'cloud' | 'local') => {
    const cleanA = teamAName.trim();
    const cleanB = teamBName.trim();
    if (!cleanA || !cleanB) {
      setError('Please enter both team names.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onCreate(
        {
          title: title.trim() || `${cleanA} vs ${cleanB}`,
          tournament: tournament.trim(),
          venue: venue.trim() || 'Local Ground',
          matchDate: new Date().toISOString().slice(0, 10),
          teamAName: cleanA,
          teamAShort: getShortCode(cleanA, 'TMA'),
          teamAColor,
          teamBName: cleanB,
          teamBShort: getShortCode(cleanB, 'TMB'),
          teamBColor,
          totalOvers,
          tossWinner,
          tossDecision,
          bannerNote: bannerNote.trim(),
          isPublic,
          teamAPlayers: parseRoster(teamARoster),
          teamBPlayers: parseRoster(teamBRoster),
        },
        mode
      );
      setTitle('');
      setTeamAName('');
      setTeamBName('');
      setTeamARoster('');
      setTeamBRoster('');
      setVenue('');
      setBannerNote('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create match.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-match-title"
    >
      <div className="w-full sm:max-w-2xl bg-[#121A21] border border-white/10 rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 id="new-match-title" className="font-display text-2xl font-bold tracking-wide text-white">
              Create Local Match
            </h2>
            <p className="text-xs text-slate-400">
              Fill team names and overs to start scoring live right away.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {error && (
            <div className="px-4 py-2.5 rounded-lg bg-red-950/60 border border-red-800 text-red-200 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-300 block mb-1.5">Team A Name *</span>
              <input
                type="text"
                value={teamAName}
                maxLength={FIELD_LIMITS.teamNameMax}
                onChange={(e) => setTeamAName(e.target.value)}
                placeholder="e.g., Shastri Strikers"
                className="w-full px-3.5 py-2.5 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <div className="flex items-center gap-2 mt-2">
                {TEAM_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setTeamAColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      teamAColor === hex ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                    aria-label={`Select Team A color ${hex}`}
                  />
                ))}
              </div>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300 block mb-1.5">Team B Name *</span>
              <input
                type="text"
                value={teamBName}
                maxLength={FIELD_LIMITS.teamNameMax}
                onChange={(e) => setTeamBName(e.target.value)}
                placeholder="e.g., Metro Royals"
                className="w-full px-3.5 py-2.5 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <div className="flex items-center gap-2 mt-2">
                {TEAM_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setTeamBColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      teamBColor === hex ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                    aria-label={`Select Team B color ${hex}`}
                  />
                ))}
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="text-xs font-medium text-slate-300 block mb-1.5">Overs Per Innings</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {OVER_PRESETS.map((ov) => (
                  <button
                    key={ov}
                    type="button"
                    onClick={() => setTotalOvers(ov)}
                    className={`min-w-[44px] h-10 px-2.5 rounded-lg text-xs font-mono-num font-semibold border cursor-pointer transition-colors ${
                      totalOvers === ov
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-[#0B1116] text-slate-300 border-white/15 hover:border-white/30'
                    }`}
                  >
                    {ov}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={totalOvers}
                  onChange={(e) => setTotalOvers(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                  className="w-16 h-10 px-2 bg-[#0B1116] border border-white/15 rounded-lg text-xs font-mono-num text-white text-center focus:outline-none focus:border-emerald-500"
                  aria-label="Custom overs"
                />
              </div>
            </div>

            <div>
              <span className="text-xs font-medium text-slate-300 block mb-1.5">Toss</span>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={tossWinner}
                  onChange={(e) => setTossWinner(e.target.value as 'A' | 'B')}
                  className="h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="A">{teamAName.trim() || 'Team A'} won</option>
                  <option value="B">{teamBName.trim() || 'Team B'} won</option>
                </select>
                <select
                  value={tossDecision}
                  onChange={(e) => setTossDecision(e.target.value as 'bat' | 'bowl')}
                  className="h-10 px-3 bg-[#0B1116] border border-white/15 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="bat">Elected to bat</option>
                  <option value="bowl">Elected to bowl</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-300 block mb-1.5">Match Title</span>
              <input
                type="text"
                value={title}
                maxLength={FIELD_LIMITS.titleMax}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Sunday Final"
                className="w-full px-3 py-2 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-300 block mb-1.5">Tournament</span>
              <input
                type="text"
                value={tournament}
                maxLength={FIELD_LIMITS.tournamentMax}
                onChange={(e) => setTournament(e.target.value)}
                placeholder="Village Premier League"
                className="w-full px-3 py-2 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-300 block mb-1.5">Ground / Venue</span>
              <input
                type="text"
                value={venue}
                maxLength={FIELD_LIMITS.venueMax}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Main Park Ground"
                className="w-full px-3 py-2 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-300 block mb-1.5">
                Team A Players (optional, comma-separated)
              </span>
              <textarea
                rows={3}
                value={teamARoster}
                onChange={(e) => setTeamARoster(e.target.value)}
                placeholder="Rohan, Vikram, Arjun, Karan, Manish, Deepak"
                className="w-full px-3 py-2 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-300 block mb-1.5">
                Team B Players (optional, comma-separated)
              </span>
              <textarea
                rows={3}
                value={teamBRoster}
                onChange={(e) => setTeamBRoster(e.target.value)}
                placeholder="Sahil, Imran, Deep, Suresh, Nitin, Raju"
                className="w-full px-3 py-2 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
              />
            </label>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <input
              type="text"
              value={bannerNote}
              maxLength={FIELD_LIMITS.bannerNoteMax}
              onChange={(e) => setBannerNote(e.target.value)}
              placeholder="Live broadcast ticker note (optional)"
              className="flex-1 px-3 py-2 bg-[#0B1116] border border-white/15 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <label className="inline-flex items-center gap-2 text-xs text-slate-300 whitespace-nowrap cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="accent-emerald-600 w-4 h-4"
              />
              Public Live Link
            </label>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-white/10 bg-[#0E151B] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit('local')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/15 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <HardDrive className="w-4 h-4" />
            Save On Device
          </button>
          {isSignedIn && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSubmit('cloud')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              <Cloud className="w-4 h-4" />
              {saving ? 'Creating...' : 'Create Live Cloud Match'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
