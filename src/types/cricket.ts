// Validation constants synced verbatim with firebase-blueprint.json
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export const FIELD_LIMITS = {
  idMax: 128,
  ownerNameMax: 80,
  titleMax: 100,
  tournamentMax: 80,
  venueMax: 100,
  matchDateMax: 20,
  teamNameMax: 60,
  teamShortMax: 6,
  resultTextMax: 160,
  bannerNoteMax: 160,
  playerNameMax: 60,
  dismissalTextMax: 80,
  wicketTypeMax: 40,
  ballLabelMax: 12,
  commentaryMax: 160,
  recentBallsMax: 18,
  totalOversMin: 1,
  totalOversMax: 50,
} as const;

export type TeamSide = 'A' | 'B';
export type TossWinner = 'A' | 'B' | 'none';
export type TossDecision = 'bat' | 'bowl' | 'none';
export type MatchStatus = 'upcoming' | 'live' | 'innings_break' | 'completed' | 'archived';
export type PlayerRole = 'batter' | 'bowler' | 'allrounder' | 'keeper';
export type ExtraType = 'none' | 'wide' | 'noball' | 'bye' | 'legbye';

export interface ExtrasSummary {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
}

export interface InningsSummary {
  battingTeam: TeamSide;
  bowlingTeam: TeamSide;
  runs: number;
  wickets: number;
  overs: number;
  balls: number;
  extras: ExtrasSummary;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  recentBalls: string[];
}

export interface CricketMatch {
  matchId: string;
  ownerId: string;
  ownerName: string;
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
  tossWinner: TossWinner;
  tossDecision: TossDecision;
  status: MatchStatus;
  currentInnings: 1 | 2;
  target: number;
  resultText: string;
  bannerNote: string;
  isPublic: boolean;
  innings1: InningsSummary;
  innings2: InningsSummary;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CricketPlayer {
  playerId: string;
  matchId: string;
  ownerId: string;
  teamSide: TeamSide;
  name: string;
  role: PlayerRole;
  battingOrder: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissalText: string;
  bowlingOvers: number;
  bowlingBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BallEvent {
  ballId: string;
  matchId: string;
  ownerId: string;
  innings: 1 | 2;
  overNumber: number;
  ballNumber: number;
  batterId: string;
  batterName: string;
  bowlerId: string;
  bowlerName: string;
  runsScored: number;
  extraRuns: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: string;
  label: string;
  commentary: string;
  isLegal: boolean;
  createdAt?: unknown;
}

export type AppView = 'scoreboard' | 'edit' | 'overlay' | 'matches';
export type EditTab = 'scorer' | 'score' | 'batting' | 'bowling' | 'info' | 'balls';
