import {
  BallEvent,
  CricketMatch,
  CricketPlayer,
  FIELD_LIMITS,
  HEX_COLOR_PATTERN,
  InningsSummary,
  TeamSide,
} from '../types/cricket';

export function makeId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'id';
  const rand = Math.random().toString(36).slice(2, 9);
  const ts = Date.now().toString(36);
  return `${cleanPrefix}_${ts}_${rand}`;
}

export function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export function clampInt(val: number, minVal: number, maxVal: number): number {
  const n = Math.floor(Number.isFinite(val) ? val : minVal);
  return Math.max(minVal, Math.min(maxVal, n));
}

export function safeHexColor(val: string, fallback: string): string {
  const trimmed = val.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed : fallback;
}

export function formatOvers(overs: number, balls: number): string {
  return `${Math.max(0, overs)}.${Math.max(0, Math.min(5, balls))}`;
}

export function totalBallsFromOvers(overs: number, balls: number): number {
  return Math.max(0, overs) * 6 + Math.max(0, Math.min(5, balls));
}

export function calcRunRate(runs: number, overs: number, balls: number): string {
  const tb = totalBallsFromOvers(overs, balls);
  if (tb === 0) return '0.00';
  return ((runs * 6) / tb).toFixed(2);
}

export function calcStrikeRate(runs: number, balls: number): string {
  if (balls <= 0) return '0.0';
  return ((runs / balls) * 100).toFixed(1);
}

export function calcEconomy(runsConceded: number, overs: number, balls: number): string {
  const tb = totalBallsFromOvers(overs, balls);
  if (tb === 0) return '0.00';
  return ((runsConceded * 6) / tb).toFixed(2);
}

export function calcExtrasTotal(inn: InningsSummary): number {
  return inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes;
}

export function getActiveInnings(match: CricketMatch): InningsSummary {
  return match.currentInnings === 2 ? match.innings2 : match.innings1;
}

export function getTeamMeta(match: CricketMatch, side: TeamSide) {
  if (side === 'A') {
    return { name: match.teamAName, short: match.teamAShort, color: match.teamAColor };
  }
  return { name: match.teamBName, short: match.teamBShort, color: match.teamBColor };
}

export function getChaseSummary(match: CricketMatch): string | null {
  if (match.status === 'completed' && match.resultText) return match.resultText;
  if (match.currentInnings !== 2 || match.target <= 0) return null;
  const inn = match.innings2;
  const runsNeeded = match.target - inn.runs;
  const totalMatchBalls = match.totalOvers * 6;
  const bowledBalls = totalBallsFromOvers(inn.overs, inn.balls);
  const ballsLeft = Math.max(0, totalMatchBalls - bowledBalls);
  const batTeam = getTeamMeta(match, inn.battingTeam);

  if (runsNeeded <= 0) {
    return `${batTeam.name} won the match`;
  }
  if (ballsLeft === 0) {
    if (runsNeeded === 1) return 'Match tied';
    const bowlTeam = getTeamMeta(match, inn.bowlingTeam);
    return `${bowlTeam.name} won by ${runsNeeded - 1} run${runsNeeded - 1 === 1 ? '' : 's'}`;
  }
  const rrr = ((runsNeeded * 6) / ballsLeft).toFixed(2);
  return `${batTeam.short} need ${runsNeeded} run${runsNeeded === 1 ? '' : 's'} in ${ballsLeft} ball${ballsLeft === 1 ? '' : 's'} · RRR ${rrr}`;
}

export function getRequiredRunRate(match: CricketMatch): string | null {
  if (match.currentInnings !== 2 || match.target <= 0) return null;
  const inn = match.innings2;
  const runsNeeded = match.target - inn.runs;
  const ballsLeft = Math.max(0, match.totalOvers * 6 - totalBallsFromOvers(inn.overs, inn.balls));
  if (runsNeeded <= 0 || ballsLeft <= 0) return '0.00';
  return ((runsNeeded * 6) / ballsLeft).toFixed(2);
}

export function getShortCode(teamName: string, fallback: string): string {
  const words = teamName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return fallback;
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .map((w) => w[0])
    .join('')
    .slice(0, 4)
    .toUpperCase();
}

export function sanitizeMatchTitle(title: string, teamA: string, teamB: string): string {
  const clean = clampStr(title, FIELD_LIMITS.titleMax);
  return clean || clampStr(`${teamA} vs ${teamB}`, FIELD_LIMITS.titleMax);
}

export function createEmptyInnings(battingTeam: TeamSide): InningsSummary {
  return {
    battingTeam,
    bowlingTeam: battingTeam === 'A' ? 'B' : 'A',
    runs: 0,
    wickets: 0,
    overs: 0,
    balls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    strikerId: '',
    nonStrikerId: '',
    bowlerId: '',
    recentBalls: [],
  };
}

export function buildStatusLabel(status: CricketMatch['status']): string {
  switch (status) {
    case 'live':
      return 'Live';
    case 'innings_break':
      return 'Innings Break';
    case 'completed':
      return 'Final';
    case 'archived':
      return 'Archived';
    default:
      return 'Upcoming';
  }
}

export function getBallChipTone(label: string): string {
  const upper = label.toUpperCase();
  if (upper.includes('W') && !upper.includes('WD')) {
    return 'bg-red-600 text-white border-red-500';
  }
  if (upper === '6' || upper.startsWith('6')) {
    return 'bg-amber-500 text-slate-950 border-amber-400 font-bold';
  }
  if (upper === '4' || upper.startsWith('4')) {
    return 'bg-emerald-600 text-white border-emerald-500 font-bold';
  }
  if (upper.includes('WD') || upper.includes('NB')) {
    return 'bg-amber-950/90 text-amber-300 border-amber-700/80';
  }
  if (upper === '0' || upper === '•') {
    return 'bg-slate-800/90 text-slate-400 border-slate-700';
  }
  return 'bg-slate-800 text-slate-100 border-slate-600';
}

export interface LocalMatchBundle {
  match: CricketMatch;
  players: CricketPlayer[];
  balls: BallEvent[];
}

export function buildSampleLocalMatch(ownerId = 'local_demo', ownerName = 'Maidaan Scorer'): LocalMatchBundle {
  const matchId = 'demo_sunday_cup';
  const now = new Date().toISOString();

  const teamAPlayers: Array<[string, string, CricketPlayer['role'], number, number, number, number, boolean, string, number, number, number, number, number]> = [
    ['p_a1', 'Rohan Sharma', 'batter', 34, 21, 4, 1, false, '', 0, 0, 0, 0, 0],
    ['p_a2', 'Vikram Verma', 'keeper', 26, 17, 3, 1, false, '', 0, 0, 0, 0, 0],
    ['p_a3', 'Arjun Patel', 'allrounder', 18, 12, 2, 0, true, 'c Deep b Sahil', 2, 0, 0, 14, 1],
    ['p_a4', 'Karan Yadav', 'batter', 11, 8, 1, 0, true, 'b Imran', 0, 0, 0, 0, 0],
    ['p_a5', 'Manish Gupta', 'allrounder', 0, 0, 0, 0, false, '', 2, 0, 0, 18, 2],
    ['p_a6', 'Deepak Singh', 'bowler', 0, 0, 0, 0, false, '', 2, 0, 0, 12, 1],
  ];

  const teamBPlayers: Array<[string, string, CricketPlayer['role'], number, number, number, number, boolean, string, number, number, number, number, number]> = [
    ['p_b1', 'Sahil Khan', 'allrounder', 29, 18, 3, 1, true, 'b Manish', 2, 3, 0, 22, 1],
    ['p_b2', 'Imran Ansari', 'bowler', 14, 11, 2, 0, true, 'run out (Vikram)', 3, 0, 0, 29, 1],
    ['p_b3', 'Deep Chauhan', 'batter', 38, 20, 4, 2, false, '', 2, 0, 0, 19, 0],
    ['p_b4', 'Suresh Raina Jr', 'keeper', 21, 13, 2, 1, true, 'c Rohan b Deepak', 0, 0, 0, 0, 0],
    ['p_b5', 'Nitin Tiwari', 'bowler', 9, 6, 1, 0, false, '', 2, 0, 0, 17, 0],
    ['p_b6', 'Raju Kumar', 'allrounder', 0, 0, 0, 0, false, '', 1, 0, 0, 8, 0],
  ];

  const players: CricketPlayer[] = [
    ...teamAPlayers.map(([playerId, name, role, runs, balls, fours, sixes, isOut, dismissalText, bowlingOvers, bowlingBalls, maidens, runsConceded, wickets], idx) => ({
      playerId,
      matchId,
      ownerId,
      teamSide: 'A' as TeamSide,
      name,
      role,
      battingOrder: idx + 1,
      runs,
      balls,
      fours,
      sixes,
      isOut,
      dismissalText,
      bowlingOvers,
      bowlingBalls,
      maidens,
      runsConceded,
      wickets,
      createdAt: now,
      updatedAt: now,
    })),
    ...teamBPlayers.map(([playerId, name, role, runs, balls, fours, sixes, isOut, dismissalText, bowlingOvers, bowlingBalls, maidens, runsConceded, wickets], idx) => ({
      playerId,
      matchId,
      ownerId,
      teamSide: 'B' as TeamSide,
      name,
      role,
      battingOrder: idx + 1,
      runs,
      balls,
      fours,
      sixes,
      isOut,
      dismissalText,
      bowlingOvers,
      bowlingBalls,
      maidens,
      runsConceded,
      wickets,
      createdAt: now,
      updatedAt: now,
    })),
  ];

  const match: CricketMatch = {
    matchId,
    ownerId,
    ownerName,
    title: 'Gully Champions Cup — Final',
    tournament: 'Shastri Nagar Night League',
    venue: 'Central Park Ground, Sector 4',
    matchDate: '2026-12-21',
    teamAName: 'Shastri Strikers',
    teamAShort: 'SST',
    teamAColor: '#16a34a',
    teamBName: 'Metro Royals',
    teamBShort: 'MTR',
    teamBColor: '#d97706',
    totalOvers: 12,
    tossWinner: 'B',
    tossDecision: 'bat',
    status: 'live',
    currentInnings: 2,
    target: 118,
    resultText: '',
    bannerNote: 'Floodlight Final · 12 overs per side · Free live scorecard updates every ball',
    isPublic: true,
    innings1: {
      battingTeam: 'B',
      bowlingTeam: 'A',
      runs: 117,
      wickets: 4,
      overs: 12,
      balls: 0,
      extras: { wides: 4, noBalls: 1, byes: 1, legByes: 0 },
      strikerId: 'p_b3',
      nonStrikerId: 'p_b5',
      bowlerId: 'p_a5',
      recentBalls: ['1', '4', '0', '6', '1', '2'],
    },
    innings2: {
      battingTeam: 'A',
      bowlingTeam: 'B',
      runs: 95,
      wickets: 2,
      overs: 9,
      balls: 3,
      extras: { wides: 3, noBalls: 1, byes: 2, legByes: 0 },
      strikerId: 'p_a1',
      nonStrikerId: 'p_a2',
      bowlerId: 'p_b1',
      recentBalls: ['4', '1', '0', '6', 'WD', '2', '1', '4', '0'],
    },
    createdAt: now,
    updatedAt: now,
  };

  const balls: BallEvent[] = [
    {
      ballId: 'b_9_3',
      matchId,
      ownerId,
      innings: 2,
      overNumber: 9,
      ballNumber: 3,
      batterId: 'p_a1',
      batterName: 'Rohan Sharma',
      bowlerId: 'p_b1',
      bowlerName: 'Sahil Khan',
      runsScored: 0,
      extraRuns: 0,
      extraType: 'none',
      isWicket: false,
      wicketType: '',
      label: '0',
      commentary: 'Dot ball outside off stump, defended back to bowler.',
      isLegal: true,
      createdAt: now,
    },
    {
      ballId: 'b_9_2',
      matchId,
      ownerId,
      innings: 2,
      overNumber: 9,
      ballNumber: 2,
      batterId: 'p_a1',
      batterName: 'Rohan Sharma',
      bowlerId: 'p_b1',
      bowlerName: 'Sahil Khan',
      runsScored: 4,
      extraRuns: 0,
      extraType: 'none',
      isWicket: false,
      wicketType: '',
      label: '4',
      commentary: 'Crisp cover drive racing straight to the boundary rope.',
      isLegal: true,
      createdAt: now,
    },
    {
      ballId: 'b_9_1',
      matchId,
      ownerId,
      innings: 2,
      overNumber: 9,
      ballNumber: 1,
      batterId: 'p_a2',
      batterName: 'Vikram Verma',
      bowlerId: 'p_b1',
      bowlerName: 'Sahil Khan',
      runsScored: 1,
      extraRuns: 0,
      extraType: 'none',
      isWicket: false,
      wicketType: '',
      label: '1',
      commentary: 'Tucked gently to mid-wicket for a quick single.',
      isLegal: true,
      createdAt: now,
    },
    {
      ballId: 'b_8_6',
      matchId,
      ownerId,
      innings: 2,
      overNumber: 8,
      ballNumber: 6,
      batterId: 'p_a1',
      batterName: 'Rohan Sharma',
      bowlerId: 'p_b3',
      bowlerName: 'Deep Chauhan',
      runsScored: 2,
      extraRuns: 0,
      extraType: 'none',
      isWicket: false,
      wicketType: '',
      label: '2',
      commentary: 'Placed neatly into the deep square leg gap for two.',
      isLegal: true,
      createdAt: now,
    },
    {
      ballId: 'b_8_5',
      matchId,
      ownerId,
      innings: 2,
      overNumber: 8,
      ballNumber: 5,
      batterId: 'p_a1',
      batterName: 'Rohan Sharma',
      bowlerId: 'p_b3',
      bowlerName: 'Deep Chauhan',
      runsScored: 0,
      extraRuns: 1,
      extraType: 'wide',
      isWicket: false,
      wicketType: '',
      label: 'WD',
      commentary: 'Drifting down leg side, umpire calls wide.',
      isLegal: false,
      createdAt: now,
    },
    {
      ballId: 'b_8_4',
      matchId,
      ownerId,
      innings: 2,
      overNumber: 8,
      ballNumber: 4,
      batterId: 'p_a1',
      batterName: 'Rohan Sharma',
      bowlerId: 'p_b3',
      bowlerName: 'Deep Chauhan',
      runsScored: 6,
      extraRuns: 0,
      extraType: 'none',
      isWicket: false,
      wicketType: '',
      label: '6',
      commentary: 'Massive pull shot sailed cleanly over deep mid-wicket!',
      isLegal: true,
      createdAt: now,
    },
  ];

  return { match, players, balls };
}
