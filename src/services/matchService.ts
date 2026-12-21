import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BallEvent,
  CricketMatch,
  CricketPlayer,
  ExtraType,
  FIELD_LIMITS,
  InningsSummary,
  MatchStatus,
  PlayerRole,
  TeamSide,
} from '../types/cricket';
import {
  clampInt,
  clampStr,
  createEmptyInnings,
  getShortCode,
  makeId,
  safeHexColor,
  sanitizeMatchTitle,
} from '../lib/cricketUtils';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface CreateMatchInput {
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
  bannerNote: string;
  isPublic: boolean;
  teamAPlayers: string[];
  teamBPlayers: string[];
}

export function resolveFirstBattingTeam(
  tossWinner: 'A' | 'B' | 'none',
  tossDecision: 'bat' | 'bowl' | 'none'
): TeamSide {
  if (tossWinner === 'A' && tossDecision === 'bat') return 'A';
  if (tossWinner === 'A' && tossDecision === 'bowl') return 'B';
  if (tossWinner === 'B' && tossDecision === 'bat') return 'B';
  if (tossWinner === 'B' && tossDecision === 'bowl') return 'A';
  return 'A';
}

export function buildNewMatchData(
  input: CreateMatchInput,
  ownerId: string,
  ownerName: string,
  matchIdOverride?: string
) {
  const matchId = matchIdOverride || makeId('match');
  const teamAName = clampStr(input.teamAName, FIELD_LIMITS.teamNameMax) || 'Team A';
  const teamBName = clampStr(input.teamBName, FIELD_LIMITS.teamNameMax) || 'Team B';
  const teamAShort = clampStr(input.teamAShort || getShortCode(teamAName, 'TMA'), FIELD_LIMITS.teamShortMax).toUpperCase();
  const teamBShort = clampStr(input.teamBShort || getShortCode(teamBName, 'TMB'), FIELD_LIMITS.teamShortMax).toUpperCase();
  const battingFirst = resolveFirstBattingTeam(input.tossWinner, input.tossDecision);
  const bowlingFirst: TeamSide = battingFirst === 'A' ? 'B' : 'A';

  const makePlayers = (names: string[], side: TeamSide): CricketPlayer[] => {
    const cleaned = names
      .map((n) => clampStr(n, FIELD_LIMITS.playerNameMax))
      .filter(Boolean)
      .slice(0, 15);
    const defaults =
      cleaned.length > 0
        ? cleaned
        : Array.from({ length: 6 }, (_, i) => `${side === 'A' ? teamAShort : teamBShort} Player ${i + 1}`);
    return defaults.map((name, idx) => ({
      playerId: makeId(`p_${side.toLowerCase()}`),
      matchId,
      ownerId,
      teamSide: side,
      name,
      role: idx === 0 || idx === 1 ? 'batter' : idx >= defaults.length - 2 ? 'bowler' : 'allrounder',
      battingOrder: idx + 1,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      isOut: false,
      dismissalText: '',
      bowlingOvers: 0,
      bowlingBalls: 0,
      maidens: 0,
      runsConceded: 0,
      wickets: 0,
    }));
  };

  const playersA = makePlayers(input.teamAPlayers, 'A');
  const playersB = makePlayers(input.teamBPlayers, 'B');
  const batPlayers = battingFirst === 'A' ? playersA : playersB;
  const bowlPlayers = bowlingFirst === 'A' ? playersA : playersB;

  const innings1: InningsSummary = {
    ...createEmptyInnings(battingFirst),
    strikerId: batPlayers[0]?.playerId || '',
    nonStrikerId: batPlayers[1]?.playerId || '',
    bowlerId: bowlPlayers[bowlPlayers.length - 1]?.playerId || bowlPlayers[0]?.playerId || '',
  };
  const innings2: InningsSummary = {
    ...createEmptyInnings(bowlingFirst),
    strikerId: bowlPlayers[0]?.playerId || '',
    nonStrikerId: bowlPlayers[1]?.playerId || '',
    bowlerId: batPlayers[batPlayers.length - 1]?.playerId || batPlayers[0]?.playerId || '',
  };

  const match: CricketMatch = {
    matchId,
    ownerId,
    ownerName: clampStr(ownerName, FIELD_LIMITS.ownerNameMax) || 'Scorer',
    title: sanitizeMatchTitle(input.title, teamAName, teamBName),
    tournament: clampStr(input.tournament, FIELD_LIMITS.tournamentMax),
    venue: clampStr(input.venue, FIELD_LIMITS.venueMax),
    matchDate: clampStr(input.matchDate || new Date().toISOString().slice(0, 10), FIELD_LIMITS.matchDateMax),
    teamAName,
    teamAShort,
    teamAColor: safeHexColor(input.teamAColor, '#16a34a'),
    teamBName,
    teamBShort,
    teamBColor: safeHexColor(input.teamBColor, '#d97706'),
    totalOvers: clampInt(input.totalOvers, FIELD_LIMITS.totalOversMin, FIELD_LIMITS.totalOversMax),
    tossWinner: input.tossWinner,
    tossDecision: input.tossDecision,
    status: 'live',
    currentInnings: 1,
    target: 0,
    resultText: '',
    bannerNote: clampStr(input.bannerNote, FIELD_LIMITS.bannerNoteMax),
    isPublic: Boolean(input.isPublic),
    innings1,
    innings2,
  };

  return { match, players: [...playersA, ...playersB] };
}

export async function createCloudMatch(input: CreateMatchInput): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with Google to create a live cloud match.');
  const { match, players } = buildNewMatchData(input, user.uid, user.displayName || 'Organizer');

  try {
    const batch = writeBatch(db);
    const matchRef = doc(db, 'matches', match.matchId);
    batch.set(matchRef, {
      ...match,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const p of players) {
      const pRef = doc(db, 'matches', match.matchId, 'players', p.playerId);
      batch.set(pRef, {
        ...p,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return match.matchId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `matches/${match.matchId}`);
  }
}

export async function fetchPublicMatches(): Promise<CricketMatch[]> {
  try {
    const q = query(
      collection(db, 'matches'),
      where('isPublic', '==', true),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CricketMatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'matches');
  }
}

export async function fetchMyMatches(uid: string): Promise<CricketMatch[]> {
  try {
    const q = query(
      collection(db, 'matches'),
      where('ownerId', '==', uid),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CricketMatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'matches');
  }
}

export async function updateCloudMatchInfo(
  matchId: string,
  updates: Partial<{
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
    ownerName: string;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.title !== undefined) payload.title = clampStr(updates.title, FIELD_LIMITS.titleMax) || 'Local Match';
  if (updates.tournament !== undefined) payload.tournament = clampStr(updates.tournament, FIELD_LIMITS.tournamentMax);
  if (updates.venue !== undefined) payload.venue = clampStr(updates.venue, FIELD_LIMITS.venueMax);
  if (updates.matchDate !== undefined) payload.matchDate = clampStr(updates.matchDate, FIELD_LIMITS.matchDateMax);
  if (updates.teamAName !== undefined) payload.teamAName = clampStr(updates.teamAName, FIELD_LIMITS.teamNameMax) || 'Team A';
  if (updates.teamAShort !== undefined) payload.teamAShort = clampStr(updates.teamAShort, FIELD_LIMITS.teamShortMax).toUpperCase() || 'TMA';
  if (updates.teamAColor !== undefined) payload.teamAColor = safeHexColor(updates.teamAColor, '#16a34a');
  if (updates.teamBName !== undefined) payload.teamBName = clampStr(updates.teamBName, FIELD_LIMITS.teamNameMax) || 'Team B';
  if (updates.teamBShort !== undefined) payload.teamBShort = clampStr(updates.teamBShort, FIELD_LIMITS.teamShortMax).toUpperCase() || 'TMB';
  if (updates.teamBColor !== undefined) payload.teamBColor = safeHexColor(updates.teamBColor, '#d97706');
  if (updates.totalOvers !== undefined) payload.totalOvers = clampInt(updates.totalOvers, FIELD_LIMITS.totalOversMin, FIELD_LIMITS.totalOversMax);
  if (updates.tossWinner !== undefined) payload.tossWinner = updates.tossWinner;
  if (updates.tossDecision !== undefined) payload.tossDecision = updates.tossDecision;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.bannerNote !== undefined) payload.bannerNote = clampStr(updates.bannerNote, FIELD_LIMITS.bannerNoteMax);
  if (updates.resultText !== undefined) payload.resultText = clampStr(updates.resultText, FIELD_LIMITS.resultTextMax);
  if (updates.isPublic !== undefined) payload.isPublic = Boolean(updates.isPublic);
  if (updates.ownerName !== undefined) payload.ownerName = clampStr(updates.ownerName, FIELD_LIMITS.ownerNameMax) || 'Scorer';

  try {
    await updateDoc(doc(db, 'matches', matchId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function updateCloudMatchScoring(
  matchId: string,
  updates: {
    currentInnings?: 1 | 2;
    target?: number;
    status?: MatchStatus;
    resultText?: string;
    bannerNote?: string;
    innings1?: InningsSummary;
    innings2?: InningsSummary;
  }
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.currentInnings !== undefined) payload.currentInnings = updates.currentInnings;
  if (updates.target !== undefined) payload.target = clampInt(updates.target, 0, 3001);
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.resultText !== undefined) payload.resultText = clampStr(updates.resultText, FIELD_LIMITS.resultTextMax);
  if (updates.bannerNote !== undefined) payload.bannerNote = clampStr(updates.bannerNote, FIELD_LIMITS.bannerNoteMax);
  if (updates.innings1 !== undefined) payload.innings1 = sanitizeInningsSummary(updates.innings1);
  if (updates.innings2 !== undefined) payload.innings2 = sanitizeInningsSummary(updates.innings2);

  try {
    await updateDoc(doc(db, 'matches', matchId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export async function reopenCloudMatch(matchId: string, status: 'live' | 'archived' = 'live'): Promise<void> {
  try {
    await updateDoc(doc(db, 'matches', matchId), {
      status,
      resultText: status === 'live' ? '' : 'Archived match',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}`);
  }
}

export function sanitizeInningsSummary(inn: InningsSummary): InningsSummary {
  const battingTeam: TeamSide = inn.battingTeam === 'B' ? 'B' : 'A';
  const bowlingTeam: TeamSide = battingTeam === 'A' ? 'B' : 'A';
  return {
    battingTeam,
    bowlingTeam,
    runs: clampInt(inn.runs, 0, 3000),
    wickets: clampInt(inn.wickets, 0, 20),
    overs: clampInt(inn.overs, 0, 100),
    balls: clampInt(inn.balls, 0, 5),
    extras: {
      wides: clampInt(inn.extras.wides, 0, 500),
      noBalls: clampInt(inn.extras.noBalls, 0, 500),
      byes: clampInt(inn.extras.byes, 0, 500),
      legByes: clampInt(inn.extras.legByes, 0, 500),
    },
    strikerId: clampStr(inn.strikerId, FIELD_LIMITS.idMax),
    nonStrikerId: clampStr(inn.nonStrikerId, FIELD_LIMITS.idMax),
    bowlerId: clampStr(inn.bowlerId, FIELD_LIMITS.idMax),
    recentBalls: inn.recentBalls
      .slice(-FIELD_LIMITS.recentBallsMax)
      .map((b) => clampStr(b, FIELD_LIMITS.ballLabelMax) || '0'),
  };
}

export async function addCloudPlayer(
  matchId: string,
  teamSide: TeamSide,
  name: string,
  role: PlayerRole,
  battingOrder: number
): Promise<CricketPlayer> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const playerId = makeId(`p_${teamSide.toLowerCase()}`);
  const player: CricketPlayer = {
    playerId,
    matchId,
    ownerId: user.uid,
    teamSide,
    name: clampStr(name, FIELD_LIMITS.playerNameMax) || 'New Player',
    role,
    battingOrder: clampInt(battingOrder, 1, 30),
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    isOut: false,
    dismissalText: '',
    bowlingOvers: 0,
    bowlingBalls: 0,
    maidens: 0,
    runsConceded: 0,
    wickets: 0,
  };
  try {
    await setDoc(doc(db, 'matches', matchId, 'players', playerId), {
      ...player,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return player;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `matches/${matchId}/players/${playerId}`);
  }
}

export async function updateCloudPlayer(
  matchId: string,
  playerId: string,
  updates: Partial<{
    name: string;
    role: PlayerRole;
    teamSide: TeamSide;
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
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampStr(updates.name, FIELD_LIMITS.playerNameMax) || 'Player';
  if (updates.role !== undefined) payload.role = updates.role;
  if (updates.teamSide !== undefined) payload.teamSide = updates.teamSide;
  if (updates.battingOrder !== undefined) payload.battingOrder = clampInt(updates.battingOrder, 1, 30);
  if (updates.runs !== undefined) payload.runs = clampInt(updates.runs, 0, 1000);
  if (updates.balls !== undefined) payload.balls = clampInt(updates.balls, 0, 1000);
  if (updates.fours !== undefined) payload.fours = clampInt(updates.fours, 0, 250);
  if (updates.sixes !== undefined) payload.sixes = clampInt(updates.sixes, 0, 200);
  if (updates.isOut !== undefined) payload.isOut = Boolean(updates.isOut);
  if (updates.dismissalText !== undefined) payload.dismissalText = clampStr(updates.dismissalText, FIELD_LIMITS.dismissalTextMax);
  if (updates.bowlingOvers !== undefined) payload.bowlingOvers = clampInt(updates.bowlingOvers, 0, 60);
  if (updates.bowlingBalls !== undefined) payload.bowlingBalls = clampInt(updates.bowlingBalls, 0, 5);
  if (updates.maidens !== undefined) payload.maidens = clampInt(updates.maidens, 0, 60);
  if (updates.runsConceded !== undefined) payload.runsConceded = clampInt(updates.runsConceded, 0, 1000);
  if (updates.wickets !== undefined) payload.wickets = clampInt(updates.wickets, 0, 20);

  try {
    await updateDoc(doc(db, 'matches', matchId, 'players', playerId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}/players/${playerId}`);
  }
}

export async function deleteCloudPlayer(matchId: string, playerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'matches', matchId, 'players', playerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `matches/${matchId}/players/${playerId}`);
  }
}

export async function recordCloudBallBatch(params: {
  matchId: string;
  inningsKey: 'innings1' | 'innings2';
  updatedInnings: InningsSummary;
  status: MatchStatus;
  resultText: string;
  strikerPatch?: { playerId: string; data: Partial<CricketPlayer> };
  bowlerPatch?: { playerId: string; data: Partial<CricketPlayer> };
  ballEvent: Omit<BallEvent, 'createdAt'>;
}): Promise<void> {
  const { matchId, inningsKey, updatedInnings, status, resultText, strikerPatch, bowlerPatch, ballEvent } = params;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'matches', matchId), {
      [inningsKey]: sanitizeInningsSummary(updatedInnings),
      status,
      resultText: clampStr(resultText, FIELD_LIMITS.resultTextMax),
      updatedAt: serverTimestamp(),
    });

    if (strikerPatch) {
      batch.update(doc(db, 'matches', matchId, 'players', strikerPatch.playerId), {
        ...strikerPatch.data,
        updatedAt: serverTimestamp(),
      });
    }

    if (bowlerPatch) {
      batch.update(doc(db, 'matches', matchId, 'players', bowlerPatch.playerId), {
        ...bowlerPatch.data,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'matches', matchId, 'balls', ballEvent.ballId), {
      ...ballEvent,
      label: clampStr(ballEvent.label, FIELD_LIMITS.ballLabelMax) || '0',
      commentary: clampStr(ballEvent.commentary, FIELD_LIMITS.commentaryMax),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `matches/${matchId}`);
  }
}

export async function updateCloudBall(
  matchId: string,
  ballId: string,
  updates: {
    runsScored: number;
    extraRuns: number;
    extraType: ExtraType;
    isWicket: boolean;
    wicketType: string;
    label: string;
    commentary: string;
    isLegal: boolean;
  }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'matches', matchId, 'balls', ballId), {
      runsScored: clampInt(updates.runsScored, 0, 20),
      extraRuns: clampInt(updates.extraRuns, 0, 20),
      extraType: updates.extraType,
      isWicket: Boolean(updates.isWicket),
      wicketType: clampStr(updates.wicketType, FIELD_LIMITS.wicketTypeMax),
      label: clampStr(updates.label, FIELD_LIMITS.ballLabelMax) || '0',
      commentary: clampStr(updates.commentary, FIELD_LIMITS.commentaryMax),
      isLegal: Boolean(updates.isLegal),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `matches/${matchId}/balls/${ballId}`);
  }
}

export async function deleteCloudBall(matchId: string, ballId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'matches', matchId, 'balls', ballId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `matches/${matchId}/balls/${ballId}`);
  }
}

export async function deleteCloudMatch(matchId: string): Promise<void> {
  try {
    const playersSnap = await getDocs(query(collection(db, 'matches', matchId, 'players'), limit(50)));
    const ballsSnap = await getDocs(query(collection(db, 'matches', matchId, 'balls'), orderBy('createdAt', 'desc'), limit(200)));
    const batch = writeBatch(db);
    playersSnap.docs.forEach((d) => batch.delete(d.ref));
    ballsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'matches', matchId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `matches/${matchId}`);
  }
}

// Local offline practice storage (so users can try everything instantly before login)
const LOCAL_STORAGE_KEY = 'maidaan_live_local_matches_v1';

export function loadLocalBundles(): Array<{ match: CricketMatch; players: CricketPlayer[]; balls: BallEvent[] }> {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalBundles(
  bundles: Array<{ match: CricketMatch; players: CricketPlayer[]; balls: BallEvent[] }>
): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(bundles.slice(0, 10)));
  } catch {
    // Ignore storage quota issues
  }
}
