import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  AppView,
  BallEvent,
  CricketMatch,
  CricketPlayer,
  FIELD_LIMITS,
  InningsSummary,
  MatchStatus,
  PlayerRole,
  TeamSide,
} from './types/cricket';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './lib/firebase';
import {
  buildSampleLocalMatch,
  clampInt,
  getActiveInnings,
  getChaseSummary,
  LocalMatchBundle,
  makeId,
} from './lib/cricketUtils';
import {
  addCloudPlayer,
  buildNewMatchData,
  createCloudMatch,
  CreateMatchInput,
  deleteCloudBall,
  deleteCloudMatch,
  deleteCloudPlayer,
  fetchMyMatches,
  fetchPublicMatches,
  loadLocalBundles,
  recordCloudBallBatch,
  reopenCloudMatch,
  saveLocalBundles,
  updateCloudBall,
  updateCloudMatchInfo,
  updateCloudMatchScoring,
  updateCloudPlayer,
} from './services/matchService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopBar } from './components/TopBar';
import { LiveScoreboardView } from './components/LiveScoreboardView';
import { EditPanelView, RecordBallAction } from './components/EditPanelView';
import { BroadcastOverlayView } from './components/BroadcastOverlayView';
import { MatchesDirectoryView } from './components/MatchesDirectoryView';
import { NewMatchModal } from './components/NewMatchModal';

function MaidaanLiveApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<AppView>('scoreboard');
  const [newMatchOpen, setNewMatchOpen] = useState(false);

  // Local on-device bundles (always works immediately with zero login barrier)
  const [localBundles, setLocalBundles] = useState<LocalMatchBundle[]>(() => {
    const existing = loadLocalBundles();
    if (existing.length > 0) return existing;
    return [buildSampleLocalMatch()];
  });

  // Cloud directory
  const [cloudMatches, setCloudMatches] = useState<CricketMatch[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);

  // Active match pointer
  const [activeSource, setActiveSource] = useState<'cloud' | 'local'>('local');
  const [activeMatchId, setActiveMatchId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    const urlMatch = params.get('match');
    if (urlMatch) return urlMatch;
    const saved = loadLocalBundles();
    return saved[0]?.match.matchId || 'demo_sunday_cup';
  });

  // Active cloud match live snapshot
  const [cloudActiveMatch, setCloudActiveMatch] = useState<CricketMatch | null>(null);
  const [cloudActivePlayers, setCloudActivePlayers] = useState<CricketPlayer[]>([]);
  const [cloudActiveBalls, setCloudActiveBalls] = useState<BallEvent[]>([]);
  const [authError, setAuthError] = useState<string | null>(null);

  const initialUrlHandled = useRef(false);

  useEffect(() => {
    saveLocalBundles(localBundles);
  }, [localBundles]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Read URL params once
  useEffect(() => {
    if (initialUrlHandled.current) return;
    initialUrlHandled.current = true;
    const params = new URLSearchParams(window.location.search);
    const matchParam = params.get('match');
    const viewParam = params.get('view') as AppView | null;
    if (viewParam && ['scoreboard', 'edit', 'overlay', 'matches'].includes(viewParam)) {
      setView(viewParam);
    }
    if (matchParam) {
      setActiveSource('cloud');
      setActiveMatchId(matchParam);
    }
  }, []);

  const refreshCloudDirectory = useCallback(async (uid: string | null) => {
    setLoadingCloud(true);
    try {
      const publicList = await fetchPublicMatches();
      let mine: CricketMatch[] = [];
      if (uid) {
        mine = await fetchMyMatches(uid);
      }
      const map = new Map<string, CricketMatch>();
      [...publicList, ...mine].forEach((m) => map.set(m.matchId, m));
      setCloudMatches(Array.from(map.values()));
    } catch {
      // Errors logged by handleFirestoreError; keep local view usable
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    refreshCloudDirectory(user?.uid || null);
  }, [authReady, user?.uid, refreshCloudDirectory]);

  // Real-time listeners for active cloud match
  useEffect(() => {
    if (activeSource !== 'cloud' || !activeMatchId) return;

    const matchPath = `matches/${activeMatchId}`;
    const unsubMatch = onSnapshot(
      doc(db, 'matches', activeMatchId),
      (snap) => {
        if (snap.exists()) {
          setCloudActiveMatch(snap.data() as CricketMatch);
        } else {
          setCloudActiveMatch(null);
        }
      },
      (error) => {
        console.warn('Match listener issue:', error);
        handleFirestoreError(error, OperationType.GET, matchPath);
      }
    );

    const playersPath = `matches/${activeMatchId}/players`;
    const unsubPlayers = onSnapshot(
      query(collection(db, playersPath), limit(40)),
      (snap) => {
        setCloudActivePlayers(snap.docs.map((d) => d.data() as CricketPlayer));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, playersPath);
      }
    );

    const ballsPath = `matches/${activeMatchId}/balls`;
    const unsubBalls = onSnapshot(
      query(collection(db, ballsPath), orderBy('createdAt', 'desc'), limit(24)),
      (snap) => {
        setCloudActiveBalls(snap.docs.map((d) => d.data() as BallEvent));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, ballsPath);
      }
    );

    return () => {
      unsubMatch();
      unsubPlayers();
      unsubBalls();
    };
  }, [activeSource, activeMatchId]);

  const localActiveBundle =
    localBundles.find((b) => b.match.matchId === activeMatchId) || localBundles[0] || buildSampleLocalMatch();

  const activeMatch =
    activeSource === 'cloud' && cloudActiveMatch ? cloudActiveMatch : localActiveBundle.match;
  const activePlayers =
    activeSource === 'cloud' && cloudActiveMatch ? cloudActivePlayers : localActiveBundle.players;
  const activeBalls =
    activeSource === 'cloud' && cloudActiveMatch ? cloudActiveBalls : localActiveBundle.balls;

  const isCloudMatch = activeSource === 'cloud' && Boolean(cloudActiveMatch);
  const canEdit = !isCloudMatch || (Boolean(user) && activeMatch.ownerId === user?.uid);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in could not be completed.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    if (isCloudMatch && !activeMatch.isPublic) {
      setActiveSource('local');
      setActiveMatchId(localBundles[0]?.match.matchId || 'demo_sunday_cup');
    }
  };

  const mutateLocalBundle = (
    matchId: string,
    updater: (bundle: LocalMatchBundle) => LocalMatchBundle
  ) => {
    setLocalBundles((prev) => prev.map((b) => (b.match.matchId === matchId ? updater(b) : b)));
  };

  const handleCreateMatch = async (input: CreateMatchInput, mode: 'cloud' | 'local') => {
    if (mode === 'cloud' && user) {
      const id = await createCloudMatch(input);
      await refreshCloudDirectory(user.uid);
      setActiveSource('cloud');
      setActiveMatchId(id);
      setView('edit');
    } else {
      const bundle = buildNewMatchData(input, 'local_device', user?.displayName || 'Local Scorer');
      const fullBundle: LocalMatchBundle = {
        match: { ...bundle.match, updatedAt: new Date().toISOString() },
        players: bundle.players.map((p) => ({ ...p, updatedAt: new Date().toISOString() })),
        balls: [],
      };
      setLocalBundles((prev) => [fullBundle, ...prev.slice(0, 9)]);
      setActiveSource('local');
      setActiveMatchId(fullBundle.match.matchId);
      setView('edit');
    }
  };

  const handleRecordBall = async (action: RecordBallAction) => {
    const innKey: 'innings1' | 'innings2' = activeMatch.currentInnings === 2 ? 'innings2' : 'innings1';
    const inn = getActiveInnings(activeMatch);
    const striker = activePlayers.find((p) => p.playerId === inn.strikerId);
    const bowler = activePlayers.find((p) => p.playerId === inn.bowlerId);

    const isLegal = action.extraType !== 'wide' && action.extraType !== 'noball';
    const totalRunsAdded = action.runsScored + action.extraRuns;

    let nextOvers = inn.overs;
    let nextBalls = inn.balls;
    const deliveryOver = inn.overs;
    const deliveryBallNum = isLegal ? inn.balls + 1 : inn.balls;
    let overCompleted = false;

    if (isLegal) {
      nextBalls += 1;
      if (nextBalls >= 6) {
        nextOvers += 1;
        nextBalls = 0;
        overCompleted = true;
      }
    }

    const nextExtras = { ...inn.extras };
    if (action.extraType === 'wide') nextExtras.wides += action.extraRuns || 1;
    if (action.extraType === 'noball') nextExtras.noBalls += action.extraRuns || 1;
    if (action.extraType === 'bye') nextExtras.byes += action.extraRuns;
    if (action.extraType === 'legbye') nextExtras.legByes += action.extraRuns;

    let label = String(action.runsScored);
    if (action.isWicket) label = action.extraType === 'wide' ? 'WD+W' : action.extraType === 'noball' ? 'NB+W' : 'W';
    else if (action.extraType === 'wide') label = action.runsScored > 0 ? `WD+${action.runsScored}` : 'WD';
    else if (action.extraType === 'noball') label = action.runsScored > 0 ? `NB+${action.runsScored}` : 'NB';
    else if (action.extraType === 'bye') label = `B${action.extraRuns}`;
    else if (action.extraType === 'legbye') label = `LB${action.extraRuns}`;

    // Strike rotation logic
    let nextStrikerId = inn.strikerId;
    let nextNonStrikerId = inn.nonStrikerId;
    if (action.isWicket) {
      if (action.nextBatterId) nextStrikerId = action.nextBatterId;
      else nextStrikerId = '';
    } else if (action.runsScored % 2 === 1 || ((action.extraType === 'bye' || action.extraType === 'legbye') && action.extraRuns % 2 === 1)) {
      const tmp = nextStrikerId;
      nextStrikerId = nextNonStrikerId;
      nextNonStrikerId = tmp;
    }

    if (overCompleted && !action.isWicket) {
      const tmp = nextStrikerId;
      nextStrikerId = nextNonStrikerId;
      nextNonStrikerId = tmp;
    } else if (overCompleted && action.isWicket) {
      const tmp = nextStrikerId;
      nextStrikerId = nextNonStrikerId;
      nextNonStrikerId = tmp;
    }

    const updatedInnings: InningsSummary = {
      ...inn,
      runs: clampInt(inn.runs + totalRunsAdded, 0, 3000),
      wickets: clampInt(inn.wickets + (action.isWicket ? 1 : 0), 0, 20),
      overs: nextOvers,
      balls: nextBalls,
      extras: nextExtras,
      strikerId: nextStrikerId,
      nonStrikerId: nextNonStrikerId,
      recentBalls: [...inn.recentBalls, label].slice(-FIELD_LIMITS.recentBallsMax),
    };

    const nextMatchPreview: CricketMatch = {
      ...activeMatch,
      [innKey]: updatedInnings,
    };

    let nextStatus: MatchStatus = activeMatch.status === 'upcoming' ? 'live' : activeMatch.status;
    let nextResult = activeMatch.resultText;

    if (activeMatch.currentInnings === 2 && activeMatch.target > 0) {
      if (updatedInnings.runs >= activeMatch.target || nextOvers >= activeMatch.totalOvers) {
        nextResult = getChaseSummary(nextMatchPreview) || nextResult;
      }
    }

    const strikerPatch = striker
      ? {
          playerId: striker.playerId,
          data: {
            runs: striker.runs + (action.extraType === 'bye' || action.extraType === 'legbye' ? 0 : action.runsScored),
            balls: striker.balls + (action.extraType === 'wide' ? 0 : 1),
            fours: striker.fours + (action.runsScored === 4 && action.extraType === 'none' ? 1 : 0),
            sixes: striker.sixes + (action.runsScored === 6 && action.extraType === 'none' ? 1 : 0),
            isOut: action.isWicket ? true : striker.isOut,
            dismissalText: action.isWicket ? action.dismissalText : striker.dismissalText,
          },
        }
      : undefined;

    const bowlerBallUpdate = (() => {
      if (!bowler) return undefined;
      let bOvers = bowler.bowlingOvers;
      let bBalls = bowler.bowlingBalls;
      if (isLegal) {
        bBalls += 1;
        if (bBalls >= 6) {
          bOvers += 1;
          bBalls = 0;
        }
      }
      const runsCharge =
        action.extraType === 'bye' || action.extraType === 'legbye' ? 0 : totalRunsAdded;
      const wicketCredit = action.isWicket && action.wicketType !== 'Run Out' ? 1 : 0;
      return {
        playerId: bowler.playerId,
        data: {
          bowlingOvers: bOvers,
          bowlingBalls: bBalls,
          runsConceded: bowler.runsConceded + runsCharge,
          wickets: bowler.wickets + wicketCredit,
        },
      };
    })();

    const ballEvent: BallEvent = {
      ballId: makeId('ball'),
      matchId: activeMatch.matchId,
      ownerId: activeMatch.ownerId,
      innings: activeMatch.currentInnings,
      overNumber: deliveryOver,
      ballNumber: deliveryBallNum,
      batterId: striker?.playerId || '',
      batterName: striker?.name || 'Batter',
      bowlerId: bowler?.playerId || '',
      bowlerName: bowler?.name || 'Bowler',
      runsScored: action.runsScored,
      extraRuns: action.extraRuns,
      extraType: action.extraType,
      isWicket: action.isWicket,
      wicketType: action.wicketType,
      label,
      commentary:
        action.commentary ||
        (action.isWicket
          ? `WICKET! ${striker?.name || 'Batter'} ${action.dismissalText}.`
          : action.runsScored === 6
          ? `SIX! Huge strike by ${striker?.name || 'batter'}.`
          : action.runsScored === 4
          ? `FOUR! Great shot by ${striker?.name || 'batter'}.`
          : `${label} on ${deliveryOver}.${deliveryBallNum}.`),
      isLegal,
      createdAt: new Date().toISOString(),
    };

    if (isCloudMatch) {
      await recordCloudBallBatch({
        matchId: activeMatch.matchId,
        inningsKey: innKey,
        updatedInnings,
        status: nextStatus,
        resultText: nextResult,
        strikerPatch,
        bowlerPatch: bowlerBallUpdate,
        ballEvent: {
          ballId: ballEvent.ballId,
          matchId: ballEvent.matchId,
          ownerId: ballEvent.ownerId,
          innings: ballEvent.innings,
          overNumber: ballEvent.overNumber,
          ballNumber: ballEvent.ballNumber,
          batterId: ballEvent.batterId,
          batterName: ballEvent.batterName,
          bowlerId: ballEvent.bowlerId,
          bowlerName: ballEvent.bowlerName,
          runsScored: ballEvent.runsScored,
          extraRuns: ballEvent.extraRuns,
          extraType: ballEvent.extraType,
          isWicket: ballEvent.isWicket,
          wicketType: ballEvent.wicketType,
          label: ballEvent.label,
          commentary: ballEvent.commentary,
          isLegal: ballEvent.isLegal,
        },
      });
    } else {
      mutateLocalBundle(activeMatch.matchId, (bundle) => ({
        match: {
          ...bundle.match,
          [innKey]: updatedInnings,
          status: nextStatus,
          resultText: nextResult,
          updatedAt: new Date().toISOString(),
        },
        players: bundle.players.map((p) => {
          if (strikerPatch && p.playerId === strikerPatch.playerId) {
            return { ...p, ...strikerPatch.data, updatedAt: new Date().toISOString() };
          }
          if (bowlerBallUpdate && p.playerId === bowlerBallUpdate.playerId) {
            return { ...p, ...bowlerBallUpdate.data, updatedAt: new Date().toISOString() };
          }
          return p;
        }),
        balls: [ballEvent, ...bundle.balls].slice(0, 40),
      }));
    }
  };

  const handleUndoLastBall = async () => {
    const last = activeBalls[0];
    if (!last) return;
    const innKey: 'innings1' | 'innings2' = last.innings === 2 ? 'innings2' : 'innings1';
    const inn = last.innings === 2 ? activeMatch.innings2 : activeMatch.innings1;
    const totalRemoved = last.runsScored + last.extraRuns;

    let prevOvers = inn.overs;
    let prevBalls = inn.balls;
    if (last.isLegal) {
      if (prevBalls === 0 && prevOvers > 0) {
        prevOvers -= 1;
        prevBalls = 5;
      } else {
        prevBalls = Math.max(0, prevBalls - 1);
      }
    }

    const nextExtras = { ...inn.extras };
    if (last.extraType === 'wide') nextExtras.wides = Math.max(0, nextExtras.wides - (last.extraRuns || 1));
    if (last.extraType === 'noball') nextExtras.noBalls = Math.max(0, nextExtras.noBalls - (last.extraRuns || 1));
    if (last.extraType === 'bye') nextExtras.byes = Math.max(0, nextExtras.byes - last.extraRuns);
    if (last.extraType === 'legbye') nextExtras.legByes = Math.max(0, nextExtras.legByes - last.extraRuns);

    const updatedInnings: InningsSummary = {
      ...inn,
      runs: Math.max(0, inn.runs - totalRemoved),
      wickets: Math.max(0, inn.wickets - (last.isWicket ? 1 : 0)),
      overs: prevOvers,
      balls: prevBalls,
      extras: nextExtras,
      strikerId: last.batterId || inn.strikerId,
      recentBalls: inn.recentBalls.slice(0, -1),
    };

    const batter = activePlayers.find((p) => p.playerId === last.batterId);
    const bowler = activePlayers.find((p) => p.playerId === last.bowlerId);

    if (isCloudMatch) {
      await updateCloudMatchScoring(activeMatch.matchId, { [innKey]: updatedInnings });
      if (batter) {
        await updateCloudPlayer(activeMatch.matchId, batter.playerId, {
          runs: Math.max(0, batter.runs - (last.extraType === 'bye' || last.extraType === 'legbye' ? 0 : last.runsScored)),
          balls: Math.max(0, batter.balls - (last.extraType === 'wide' ? 0 : 1)),
          fours: Math.max(0, batter.fours - (last.runsScored === 4 && last.extraType === 'none' ? 1 : 0)),
          sixes: Math.max(0, batter.sixes - (last.runsScored === 6 && last.extraType === 'none' ? 1 : 0)),
          isOut: last.isWicket ? false : batter.isOut,
          dismissalText: last.isWicket ? '' : batter.dismissalText,
        });
      }
      if (bowler) {
        let bo = bowler.bowlingOvers;
        let bb = bowler.bowlingBalls;
        if (last.isLegal) {
          if (bb === 0 && bo > 0) {
            bo -= 1;
            bb = 5;
          } else {
            bb = Math.max(0, bb - 1);
          }
        }
        const charge = last.extraType === 'bye' || last.extraType === 'legbye' ? 0 : totalRemoved;
        await updateCloudPlayer(activeMatch.matchId, bowler.playerId, {
          bowlingOvers: bo,
          bowlingBalls: bb,
          runsConceded: Math.max(0, bowler.runsConceded - charge),
          wickets: Math.max(0, bowler.wickets - (last.isWicket && last.wicketType !== 'Run Out' ? 1 : 0)),
        });
      }
      await deleteCloudBall(activeMatch.matchId, last.ballId);
    } else {
      mutateLocalBundle(activeMatch.matchId, (bundle) => ({
        match: { ...bundle.match, [innKey]: updatedInnings, updatedAt: new Date().toISOString() },
        players: bundle.players.map((p) => {
          if (batter && p.playerId === batter.playerId) {
            return {
              ...p,
              runs: Math.max(0, p.runs - (last.extraType === 'bye' || last.extraType === 'legbye' ? 0 : last.runsScored)),
              balls: Math.max(0, p.balls - (last.extraType === 'wide' ? 0 : 1)),
              fours: Math.max(0, p.fours - (last.runsScored === 4 && last.extraType === 'none' ? 1 : 0)),
              sixes: Math.max(0, p.sixes - (last.runsScored === 6 && last.extraType === 'none' ? 1 : 0)),
              isOut: last.isWicket ? false : p.isOut,
              dismissalText: last.isWicket ? '' : p.dismissalText,
            };
          }
          if (bowler && p.playerId === bowler.playerId) {
            let bo = p.bowlingOvers;
            let bb = p.bowlingBalls;
            if (last.isLegal) {
              if (bb === 0 && bo > 0) {
                bo -= 1;
                bb = 5;
              } else {
                bb = Math.max(0, bb - 1);
              }
            }
            const charge = last.extraType === 'bye' || last.extraType === 'legbye' ? 0 : totalRemoved;
            return {
              ...p,
              bowlingOvers: bo,
              bowlingBalls: bb,
              runsConceded: Math.max(0, p.runsConceded - charge),
              wickets: Math.max(0, p.wickets - (last.isWicket && last.wicketType !== 'Run Out' ? 1 : 0)),
            };
          }
          return p;
        }),
        balls: bundle.balls.slice(1),
      }));
    }
  };

  const handleSwapStrike = async () => {
    const innKey: 'innings1' | 'innings2' = activeMatch.currentInnings === 2 ? 'innings2' : 'innings1';
    const inn = getActiveInnings(activeMatch);
    const updated = { ...inn, strikerId: inn.nonStrikerId, nonStrikerId: inn.strikerId };
    if (isCloudMatch) {
      await updateCloudMatchScoring(activeMatch.matchId, { [innKey]: updated });
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        match: { ...b.match, [innKey]: updated, updatedAt: new Date().toISOString() },
      }));
    }
  };

  const handleSetCrease = async (patch: { strikerId?: string; nonStrikerId?: string; bowlerId?: string }) => {
    const innKey: 'innings1' | 'innings2' = activeMatch.currentInnings === 2 ? 'innings2' : 'innings1';
    const inn = getActiveInnings(activeMatch);
    const updated = { ...inn, ...patch };
    if (isCloudMatch) {
      await updateCloudMatchScoring(activeMatch.matchId, { [innKey]: updated });
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        match: { ...b.match, [innKey]: updated, updatedAt: new Date().toISOString() },
      }));
    }
  };

  const handleSaveScoreState = async (updates: {
    currentInnings?: 1 | 2;
    target?: number;
    status?: MatchStatus;
    resultText?: string;
    bannerNote?: string;
    innings1?: InningsSummary;
    innings2?: InningsSummary;
  }) => {
    if (isCloudMatch) {
      await updateCloudMatchScoring(activeMatch.matchId, updates);
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        match: { ...b.match, ...updates, updatedAt: new Date().toISOString() },
      }));
    }
  };

  const handleSaveMatchInfo = async (updates: Parameters<typeof updateCloudMatchInfo>[1]) => {
    if (isCloudMatch) {
      await updateCloudMatchInfo(activeMatch.matchId, updates);
      refreshCloudDirectory(user?.uid || null);
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        match: { ...b.match, ...updates, updatedAt: new Date().toISOString() },
      }));
    }
  };

  const handleReopenMatch = async () => {
    if (isCloudMatch) {
      await reopenCloudMatch(activeMatch.matchId, 'live');
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        match: { ...b.match, status: 'live', resultText: '', updatedAt: new Date().toISOString() },
      }));
    }
  };

  const handleAddPlayer = async (teamSide: TeamSide, name: string, role: PlayerRole) => {
    const order = activePlayers.filter((p) => p.teamSide === teamSide).length + 1;
    if (isCloudMatch) {
      await addCloudPlayer(activeMatch.matchId, teamSide, name, role, order);
    } else {
      const p: CricketPlayer = {
        playerId: makeId(`p_${teamSide.toLowerCase()}`),
        matchId: activeMatch.matchId,
        ownerId: activeMatch.ownerId,
        teamSide,
        name,
        role,
        battingOrder: order,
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
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      mutateLocalBundle(activeMatch.matchId, (b) => ({ ...b, players: [...b.players, p] }));
    }
  };

  const handleUpdatePlayer = async (playerId: string, updates: Partial<CricketPlayer>) => {
    if (isCloudMatch) {
      await updateCloudPlayer(activeMatch.matchId, playerId, updates);
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        players: b.players.map((p) =>
          p.playerId === playerId ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p
        ),
      }));
    }
  };

  const handleDeletePlayer = async (playerId: string) => {
    if (isCloudMatch) {
      await deleteCloudPlayer(activeMatch.matchId, playerId);
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        players: b.players.filter((p) => p.playerId !== playerId),
      }));
    }
  };

  const handleUpdateBall = async (ballId: string, updates: Partial<BallEvent>) => {
    const existing = activeBalls.find((b) => b.ballId === ballId);
    if (!existing) return;
    if (isCloudMatch) {
      await updateCloudBall(activeMatch.matchId, ballId, {
        runsScored: updates.runsScored ?? existing.runsScored,
        extraRuns: updates.extraRuns ?? existing.extraRuns,
        extraType: updates.extraType ?? existing.extraType,
        isWicket: updates.isWicket ?? existing.isWicket,
        wicketType: updates.wicketType ?? existing.wicketType,
        label: updates.label ?? existing.label,
        commentary: updates.commentary ?? existing.commentary,
        isLegal: updates.isLegal ?? existing.isLegal,
      });
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        balls: b.balls.map((ev) => (ev.ballId === ballId ? { ...ev, ...updates } : ev)),
      }));
    }
  };

  const handleDeleteBall = async (ballId: string) => {
    if (isCloudMatch) {
      await deleteCloudBall(activeMatch.matchId, ballId);
    } else {
      mutateLocalBundle(activeMatch.matchId, (b) => ({
        ...b,
        balls: b.balls.filter((ev) => ev.ballId !== ballId),
      }));
    }
  };

  const handleDeleteMatch = async (matchId: string, source: 'cloud' | 'local') => {
    if (source === 'cloud') {
      await deleteCloudMatch(matchId);
      await refreshCloudDirectory(user?.uid || null);
      setActiveSource('local');
      setActiveMatchId(localBundles[0]?.match.matchId || 'demo_sunday_cup');
    } else {
      const next = localBundles.filter((b) => b.match.matchId !== matchId);
      const ensured = next.length > 0 ? next : [buildSampleLocalMatch()];
      setLocalBundles(ensured);
      if (activeMatchId === matchId) {
        setActiveSource('local');
        setActiveMatchId(ensured[0].match.matchId);
      }
    }
    setView('matches');
  };

  const handleLoadSample = () => {
    const sample = buildSampleLocalMatch();
    setLocalBundles((prev) => {
      const filtered = prev.filter((b) => b.match.matchId !== sample.match.matchId);
      return [sample, ...filtered];
    });
    setActiveSource('local');
    setActiveMatchId(sample.match.matchId);
    setView('scoreboard');
  };

  return (
    <div className="min-h-screen bg-[#0B1116] text-slate-100 flex flex-col">
      <TopBar
        view={view}
        onChangeView={setView}
        onNewMatch={() => setNewMatchOpen(true)}
        userDisplayName={user?.displayName || null}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        authReady={authReady}
      />

      {authError && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="px-4 py-2.5 rounded-lg bg-red-950/60 border border-red-800 text-red-200 text-xs flex items-center justify-between">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError(null)} className="underline cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {view === 'scoreboard' && (
          <LiveScoreboardView
            match={activeMatch}
            players={activePlayers}
            balls={activeBalls}
            isCloudMatch={isCloudMatch}
            canEdit={canEdit}
            onOpenEdit={() => setView('edit')}
            onOpenOverlay={() => setView('overlay')}
          />
        )}

        {view === 'edit' && (
          <EditPanelView
            match={activeMatch}
            players={activePlayers}
            balls={activeBalls}
            canEdit={canEdit}
            isCloudMatch={isCloudMatch}
            onSignIn={handleSignIn}
            onRecordBall={handleRecordBall}
            onUndoLastBall={handleUndoLastBall}
            onSwapStrike={handleSwapStrike}
            onSetCrease={handleSetCrease}
            onSaveScoreState={handleSaveScoreState}
            onSaveMatchInfo={handleSaveMatchInfo}
            onReopenMatch={handleReopenMatch}
            onAddPlayer={handleAddPlayer}
            onUpdatePlayer={handleUpdatePlayer}
            onDeletePlayer={handleDeletePlayer}
            onUpdateBall={handleUpdateBall}
            onDeleteBall={handleDeleteBall}
            onDeleteMatch={() => handleDeleteMatch(activeMatch.matchId, isCloudMatch ? 'cloud' : 'local')}
          />
        )}

        {view === 'overlay' && (
          <BroadcastOverlayView
            match={activeMatch}
            players={activePlayers}
            isCloudMatch={isCloudMatch}
          />
        )}

        {view === 'matches' && (
          <MatchesDirectoryView
            cloudMatches={cloudMatches}
            localMatches={localBundles.map((b) => b.match)}
            activeMatchId={activeMatch.matchId}
            currentUid={user?.uid || null}
            loadingCloud={loadingCloud}
            onSelectMatch={(matchId, source, nextView) => {
              setActiveSource(source);
              setActiveMatchId(matchId);
              setView(nextView);
            }}
            onDeleteMatch={handleDeleteMatch}
            onNewMatch={() => setNewMatchOpen(true)}
            onLoadSample={handleLoadSample}
            onSignIn={handleSignIn}
          />
        )}
      </main>

      <footer className="hidden md:block border-t border-white/5 py-5 mt-8">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-slate-500">
          <span>Maidaan Live — Local Cricket Broadcast &amp; Scorer</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setNewMatchOpen(true)}
              className="hover:text-slate-300 cursor-pointer"
            >
              Create Match
            </button>
            <button
              type="button"
              onClick={() => setView('overlay')}
              className="hover:text-slate-300 cursor-pointer"
            >
              OBS Overlay
            </button>
          </div>
        </div>
      </footer>

      <NewMatchModal
        isOpen={newMatchOpen}
        onClose={() => setNewMatchOpen(false)}
        isSignedIn={Boolean(user)}
        onCreate={handleCreateMatch}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MaidaanLiveApp />
    </ErrorBoundary>
  );
}
