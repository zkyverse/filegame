import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { DuelArena } from './components/DuelArena';
import { DuelLobbyModal } from './components/DuelLobbyModal';
import { GameOverModal, PauseModal } from './components/GameModals';
import { HudOverlay } from './components/HudOverlay';
import { LeaderboardModal, LeaderboardTab } from './components/LeaderboardModal';
import { TitleOverlay } from './components/TitleOverlay';
import { KageClimbEngine } from './game/engine';
import { rankLeaderboard, rankRushLeaderboard } from './game/logic';
import { getTitleRank, isGameMasterAccount } from './game/ranks';
import { loadLeaderboard, loadMuted } from './game/storage';
import {
  LEADERBOARD_LIMIT,
  type GameMode,
  type HudSnapshot,
  type LeaderboardEntry,
  type RushLeaderboardEntry,
  type Side,
} from './game/types';
import {
  PlayerProfile,
  ensureUserProfile,
  isExplicitAuthInProgress,
  subscribeAuthState,
} from './services/authService';
import {
  DuelRoomData,
  fetchCloudClassicLeaderboard,
  fetchCloudRushLeaderboard,
  submitCloudClassicScore,
  submitCloudRushScore,
} from './services/gameCloudService';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<KageClimbEngine | null>(null);
  const submittedRunKeyRef = useRef<string | null>(null);

  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showDuelLobby, setShowDuelLobby] = useState(false);
  const [activeDuelRoom, setActiveDuelRoom] = useState<DuelRoomData | null>(null);

  const [cloudClassic, setCloudClassic] = useState<LeaderboardEntry[]>([]);
  const [cloudRush, setCloudRush] = useState<RushLeaderboardEntry[]>([]);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTab>('rush');
  const [highlightEntryId, setHighlightEntryId] = useState<string | null>(null);
  const [autoSaveStatus, setAutoSaveStatus] = useState<
    'idle' | 'saving' | 'saved_online' | 'saved_local' | 'login_hint'
  >('idle');

  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initialBoard = loadLeaderboard();
    return {
      mode: 'classic',
      phase: 'title',
      score: 0,
      bestScore: initialBoard.length > 0 ? initialBoard[0].score : 0,
      height: 0,
      targetHeight: null,
      timeElapsedMs: 0,
      timeRemainingMs: 0,
      coins: 0,
      comboCount: 0,
      comboMultiplier: 1,
      comboTimer: 0,
      stunRemaining: 0,
      biome: 'dusk',
      playerSide: 'left',
      muted: loadMuted(),
      runSummary: null,
    };
  });

  const inDuel = Boolean(activeDuelRoom && profile);

  // Subscribe to Firebase Auth state (guarded so registration writes never race)
  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      if (!user) {
        setProfile(null);
        return;
      }
      if (isExplicitAuthInProgress()) {
        return;
      }
      void ensureUserProfile(user)
        .then((p) => {
          setProfile(p);
        })
        .catch(() => {
          const fallbackName = (user.displayName || 'Ninja').trim().slice(0, 16) || 'Ninja';
          setProfile({
            uid: user.uid,
            username: fallbackName,
            usernameLower: fallbackName.toLowerCase(),
            displayName: fallbackName,
            email: user.email || '',
            trophies: 0,
            isGameMaster: isGameMasterAccount(user.email),
          });
        });
    });
    return unsub;
  }, []);

  const refreshLeaderboards = useCallback(async () => {
    try {
      const [classicList, rushList] = await Promise.all([
        fetchCloudClassicLeaderboard(),
        fetchCloudRushLeaderboard(),
      ]);
      setCloudClassic(rankLeaderboard(classicList, LEADERBOARD_LIMIT));
      setCloudRush(rankRushLeaderboard(rushList, LEADERBOARD_LIMIT));
    } catch {
      // Keep last known online leaderboard cleanly on transient offline errors
    }
  }, []);

  useEffect(() => {
    void refreshLeaderboards();
  }, [refreshLeaderboards]);

  // Mount isolated Canvas2D simulation engine ONCE and NEVER unmount it during Duel
  // (prevents black screen bug when returning from Duel Kembar!)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new KageClimbEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
      },
      []
    );
    engineRef.current = engine;

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        engine.startGame(false, 'classic');
      }
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Suspend solo simulation loop while DuelArena overlay is active (0 wasted CPU, zero black screen!)
  useEffect(() => {
    engineRef.current?.setSuspended(inDuel);
  }, [inDuel]);

  const topClassic = useMemo(
    () => rankLeaderboard(cloudClassic, LEADERBOARD_LIMIT),
    [cloudClassic]
  );

  const topRush = useMemo(
    () => rankRushLeaderboard(cloudRush, LEADERBOARD_LIMIT),
    [cloudRush]
  );

  useEffect(() => {
    engineRef.current?.setLeaderboard(topClassic);
  }, [topClassic]);

  // Auto-submit completed runs directly to Online Top 10 Leaderboard (no manual Save button!)
  useEffect(() => {
    const summary = hud.runSummary;
    if (!summary) {
      submittedRunKeyRef.current = null;
      setAutoSaveStatus('idle');
      return;
    }

    const eligible =
      (summary.mode === 'classic' && summary.score > 0) ||
      (summary.mode === 'rush' && summary.outcome === 'victory');

    if (!eligible) {
      setAutoSaveStatus('idle');
      return;
    }

    const runKey = `${summary.mode}-${summary.score}-${summary.height}-${summary.timeMs}-${summary.outcome}`;
    if (submittedRunKeyRef.current === runKey) return;
    submittedRunKeyRef.current = runKey;

    if (!profile) {
      setAutoSaveStatus('login_hint');
      return;
    }

    let cancelled = false;
    setAutoSaveStatus('saving');

    const submitAuto = async () => {
      const rank = getTitleRank(profile.trophies, profile.isGameMaster);
      const myNameUpper = profile.username.trim().toUpperCase();
      try {
        if (summary.mode === 'rush') {
          const myBestRush = topRush.find(
            (e) =>
              (e.uid && e.uid === profile.uid) ||
              (!e.uid && e.name.trim().toUpperCase() === myNameUpper)
          );
          if (myBestRush && summary.timeMs >= myBestRush.timeMs) {
            if (!cancelled) setAutoSaveStatus('idle');
            return;
          }
          const result = await submitCloudRushScore({
            uid: profile.uid,
            playerName: profile.username,
            timeMs: summary.timeMs,
            bestCombo: summary.bestCombo,
            title: rank.label,
            isGameMaster: profile.isGameMaster,
          });
          if (!cancelled) {
            if (result.updated) {
              setHighlightEntryId(result.id);
              setAutoSaveStatus('saved_online');
              await refreshLeaderboards();
            } else {
              setAutoSaveStatus('idle');
            }
          }
        } else {
          const myBestClassic = topClassic.find(
            (e) =>
              (e.uid && e.uid === profile.uid) ||
              (!e.uid && e.name.trim().toUpperCase() === myNameUpper)
          );
          if (myBestClassic && summary.score <= myBestClassic.score) {
            if (!cancelled) setAutoSaveStatus('idle');
            return;
          }
          const result = await submitCloudClassicScore({
            uid: profile.uid,
            playerName: profile.username,
            score: summary.score,
            height: summary.height,
            bestCombo: summary.bestCombo,
            biome: summary.biome,
            title: rank.label,
            isGameMaster: profile.isGameMaster,
          });
          if (!cancelled) {
            if (result.updated) {
              setHighlightEntryId(result.id);
              setAutoSaveStatus('saved_online');
              await refreshLeaderboards();
            } else {
              setAutoSaveStatus('idle');
            }
          }
        }
      } catch {
        if (!cancelled) {
          setAutoSaveStatus('idle');
        }
      }
    };

    void submitAuto();
    return () => {
      cancelled = true;
    };
  }, [hud.runSummary, profile, refreshLeaderboards, topClassic, topRush]);

  // Close overlays via Escape
  useEffect(() => {
    if (!showLeaderboard && !showAuthModal && !showDuelLobby) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        if (showAuthModal) setShowAuthModal(false);
        else if (showLeaderboard) setShowLeaderboard(false);
        else if (showDuelLobby) setShowDuelLobby(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [showLeaderboard, showAuthModal, showDuelLobby]);

  const handleStart = useCallback(() => {
    if (selectedMode === 'duel') {
      setShowDuelLobby(true);
      return;
    }
    setHighlightEntryId(null);
    submittedRunKeyRef.current = null;
    setAutoSaveStatus('idle');
    setShowLeaderboard(false);
    engineRef.current?.startGame(true, selectedMode);
  }, [selectedMode]);

  const handleRestartSolo = useCallback(() => {
    setHighlightEntryId(null);
    submittedRunKeyRef.current = null;
    setAutoSaveStatus('idle');
    setShowLeaderboard(false);
    engineRef.current?.startGame(true, hud.mode === 'duel' ? 'classic' : hud.mode);
  }, [hud.mode]);

  const handleClimb = useCallback((side: Side) => {
    engineRef.current?.triggerClimb(side);
  }, []);

  const handleTogglePause = useCallback(() => {
    if (showLeaderboard) {
      setShowLeaderboard(false);
      return;
    }
    engineRef.current?.togglePause();
  }, [showLeaderboard]);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleGoToTitle = useCallback(() => {
    setHighlightEntryId(null);
    submittedRunKeyRef.current = null;
    setAutoSaveStatus('idle');
    setShowLeaderboard(false);
    engineRef.current?.goToTitle();
  }, []);

  const handleOpenLeaderboard = useCallback(
    (tab: LeaderboardTab = 'rush') => {
      setLeaderboardTab(tab);
      setShowLeaderboard(true);
      void refreshLeaderboards();
    },
    [refreshLeaderboards]
  );

  const handleTrophiesUpdated = useCallback((nextTrophies: number) => {
    setProfile((prev) => (prev ? { ...prev, trophies: nextTrophies } : prev));
  }, []);

  const bestScore = topClassic.length > 0 ? topClassic[0].score : 0;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#161124]">
      {/* Isolated full-viewport retro pixel-art canvas — ALWAYS mounted so returning from Duel never shows black! */}
      <div className={`absolute inset-0 ${inDuel ? 'invisible pointer-events-none' : ''}`}>
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="pixel-canvas block h-full w-full"
        />
        <div className="scanline-overlay pointer-events-none absolute inset-0" aria-hidden="true" />
      </div>

      {/* Title Screen */}
      {!inDuel && hud.phase === 'title' && !showLeaderboard && !showAuthModal && !showDuelLobby && (
        <TitleOverlay
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          bestScore={bestScore}
          profile={profile}
          muted={hud.muted}
          onToggleMute={handleToggleMute}
          onStart={handleStart}
          onOpenLeaderboard={() => handleOpenLeaderboard(selectedMode === 'rush' ? 'rush' : 'classic')}
          onOpenAuth={() => setShowAuthModal(true)}
        />
      )}

      {/* Active Playing / Paused HUD */}
      {!inDuel && hud.phase !== 'title' && (
        <HudOverlay
          hud={hud}
          onClimb={handleClimb}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onRestart={handleRestartSolo}
          onOpenLeaderboard={() => handleOpenLeaderboard(hud.mode === 'rush' ? 'rush' : 'classic')}
        />
      )}

      {/* Pause Modal */}
      {!inDuel && hud.phase === 'paused' && !showLeaderboard && !showAuthModal && (
        <PauseModal
          score={hud.score}
          height={hud.height}
          onResume={handleTogglePause}
          onRestart={handleRestartSolo}
          onTitle={handleGoToTitle}
          onOpenLeaderboard={() => handleOpenLeaderboard(hud.mode === 'rush' ? 'rush' : 'classic')}
        />
      )}

      {/* Game Over / Victory Modal */}
      {!inDuel &&
        (hud.phase === 'gameover' || hud.phase === 'victory') &&
        hud.runSummary &&
        !showLeaderboard &&
        !showAuthModal && (
          <GameOverModal
            summary={hud.runSummary}
            bestScore={bestScore}
            entries={topClassic}
            highlightEntryId={highlightEntryId}
            autoSaveStatus={autoSaveStatus}
            onRestart={handleRestartSolo}
            onOpenLeaderboard={() =>
              handleOpenLeaderboard(hud.runSummary?.mode === 'rush' ? 'rush' : 'classic')
            }
            onOpenAuth={() => setShowAuthModal(true)}
            onTitle={handleGoToTitle}
          />
        )}

      {/* Dual-Tab Online Top 10 Leaderboards Modal */}
      {!inDuel && showLeaderboard && (
        <LeaderboardModal
          initialTab={leaderboardTab}
          classicEntries={topClassic}
          rushEntries={topRush}
          highlightId={highlightEntryId}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {/* Duel Kembar Lobby Modal */}
      {!inDuel && showDuelLobby && (
        <DuelLobbyModal
          profile={profile}
          onRequireLogin={() => {
            setShowAuthModal(true);
          }}
          onEnterDuel={(room) => {
            setShowDuelLobby(false);
            setActiveDuelRoom(room);
          }}
          onClose={() => setShowDuelLobby(false)}
        />
      )}

      {/* Auth / Account Modal */}
      {!inDuel && showAuthModal && (
        <AuthModal
          profile={profile}
          onAuthenticated={(p) => {
            setProfile(p);
          }}
          onSignedOut={() => setProfile(null)}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* Duel Kembar Fullscreen Overlay — solo canvas remains alive underneath */}
      {inDuel && activeDuelRoom && profile && (
        <DuelArena
          room={activeDuelRoom}
          profile={profile}
          onTrophiesUpdated={handleTrophiesUpdated}
          onLeave={() => {
            setActiveDuelRoom(null);
            setShowDuelLobby(false);
            engineRef.current?.goToTitle();
          }}
        />
      )}
    </main>
  );
}
