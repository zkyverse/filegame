import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { DuelArena } from './components/DuelArena';
import { DuelLobbyModal } from './components/DuelLobbyModal';
import { GameOverModal, PauseModal } from './components/GameModals';
import { HudOverlay } from './components/HudOverlay';
import { LeaderboardModal, LeaderboardTab } from './components/LeaderboardModal';
import { TitleOverlay } from './components/TitleOverlay';
import { KageClimbEngine } from './game/engine';
import { insertLeaderboardEntry, rankLeaderboard, rankRushLeaderboard } from './game/logic';
import {
  clearLeaderboard,
  loadLastPlayerName,
  loadLeaderboard,
  loadMuted,
  saveLastPlayerName,
  saveLeaderboard,
} from './game/storage';
import type {
  GameMode,
  HudSnapshot,
  LeaderboardEntry,
  RushLeaderboardEntry,
  Side,
} from './game/types';
import { PlayerProfile, ensureUserProfile, subscribeAuthState } from './services/authService';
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

  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showDuelLobby, setShowDuelLobby] = useState(false);
  const [activeDuelRoom, setActiveDuelRoom] = useState<DuelRoomData | null>(null);

  const [localLeaderboard, setLocalLeaderboard] = useState<LeaderboardEntry[]>(() => loadLeaderboard());
  const [cloudClassic, setCloudClassic] = useState<LeaderboardEntry[]>([]);
  const [cloudRush, setCloudRush] = useState<RushLeaderboardEntry[]>([]);
  const [lastPlayerName, setLastPlayerName] = useState<string>(() => loadLastPlayerName());
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTab>('rush');
  const [savedEntryId, setSavedEntryId] = useState<string | null>(null);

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

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = subscribeAuthState((user) => {
      if (!user) {
        setProfile(null);
        return;
      }
      void ensureUserProfile(user)
        .then((p) => {
          setProfile(p);
          setLastPlayerName(p.username);
        })
        .catch(() => {
          setProfile({
            uid: user.uid,
            username: (user.displayName || 'Ninja').slice(0, 16),
            usernameLower: (user.displayName || 'ninja').toLowerCase().slice(0, 16),
            displayName: user.displayName || 'Ninja',
            email: user.email || '',
            emailVerified: user.emailVerified,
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
      setCloudClassic(classicList);
      setCloudRush(rushList);
    } catch {
      // Cloud read fallback stays cleanly on local entries
    }
  }, []);

  useEffect(() => {
    void refreshLeaderboards();
  }, [refreshLeaderboards]);

  // Mount isolated Canvas2D simulation engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initialBoard = loadLeaderboard();
    const engine = new KageClimbEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
      },
      initialBoard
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

  const mergedClassic = useMemo(() => {
    const combined = rankLeaderboard([...localLeaderboard, ...cloudClassic], 15);
    return combined.filter((item, idx, arr) => arr.findIndex((x) => x.id === item.id) === idx);
  }, [localLeaderboard, cloudClassic]);

  const rankedRush = useMemo(() => rankRushLeaderboard(cloudRush, 15), [cloudRush]);

  useEffect(() => {
    engineRef.current?.setLeaderboard(mergedClassic);
  }, [mergedClassic]);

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
    setSavedEntryId(null);
    setShowLeaderboard(false);
    engineRef.current?.startGame(true, selectedMode);
  }, [selectedMode]);

  const handleRestartSolo = useCallback(() => {
    setSavedEntryId(null);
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
    setSavedEntryId(null);
    setShowLeaderboard(false);
    engineRef.current?.goToTitle();
  }, []);

  const handleOpenLeaderboard = useCallback((tab: LeaderboardTab = 'rush') => {
    setLeaderboardTab(tab);
    setShowLeaderboard(true);
    void refreshLeaderboards();
  }, [refreshLeaderboards]);

  const handleSaveScore = useCallback(
    async (name: string) => {
      const summary = hud.runSummary;
      if (!summary || savedEntryId) return;

      setLastPlayerName(name);
      saveLastPlayerName(name);

      if (summary.mode === 'rush' && summary.outcome === 'victory') {
        if (profile) {
          try {
            const id = await submitCloudRushScore({
              uid: profile.uid,
              playerName: name,
              timeMs: summary.timeMs,
              bestCombo: summary.bestCombo,
            });
            setSavedEntryId(id);
            await refreshLeaderboards();
            return;
          } catch {
            // fallback local entry display
          }
        }
        const localId = `rush-${Date.now()}`;
        setCloudRush((prev) =>
          rankRushLeaderboard(
            [
              ...prev,
              {
                id: localId,
                name,
                timeMs: summary.timeMs,
                height: summary.height,
                bestCombo: summary.bestCombo,
                createdAt: Date.now(),
              },
            ],
            15
          )
        );
        setSavedEntryId(localId);
        return;
      }

      // Classic Bayangan Tanpa Batas
      const entry: LeaderboardEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        score: summary.score,
        height: summary.height,
        bestCombo: summary.bestCombo,
        biome: summary.biome,
        createdAt: Date.now(),
      };
      const nextBoard = insertLeaderboardEntry(localLeaderboard, entry, 15);
      setLocalLeaderboard(nextBoard);
      saveLeaderboard(nextBoard);
      setSavedEntryId(entry.id);

      if (profile) {
        try {
          await submitCloudClassicScore({
            uid: profile.uid,
            playerName: name,
            score: summary.score,
            height: summary.height,
            bestCombo: summary.bestCombo,
            biome: summary.biome,
          });
          await refreshLeaderboards();
        } catch {
          // Local copy already saved
        }
      }
    },
    [hud.runSummary, localLeaderboard, profile, refreshLeaderboards, savedEntryId]
  );

  const handleClearLocal = useCallback(() => {
    clearLeaderboard();
    setLocalLeaderboard([]);
    setSavedEntryId(null);
  }, []);

  // When inside an active real-time Duel Kembar match, render split-screen DuelArena
  if (activeDuelRoom && profile) {
    return (
      <DuelArena
        room={activeDuelRoom}
        myUid={profile.uid}
        myName={profile.displayName}
        onLeave={() => {
          setActiveDuelRoom(null);
          setShowDuelLobby(false);
          engineRef.current?.goToTitle();
        }}
      />
    );
  }

  const bestScore = mergedClassic.length > 0 ? mergedClassic[0].score : 0;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#161124]">
      {/* Isolated full-viewport retro pixel-art canvas */}
      <div className="absolute inset-0">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          className="pixel-canvas block h-full w-full"
        />
        <div className="scanline-overlay pointer-events-none absolute inset-0" aria-hidden="true" />
      </div>

      {/* Title Screen */}
      {hud.phase === 'title' && !showLeaderboard && !showAuthModal && !showDuelLobby && (
        <TitleOverlay
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          bestScore={bestScore}
          profile={profile}
          onStart={handleStart}
          onOpenLeaderboard={() => handleOpenLeaderboard(selectedMode === 'rush' ? 'rush' : 'classic')}
          onOpenAuth={() => setShowAuthModal(true)}
        />
      )}

      {/* Active Playing / Paused HUD */}
      {hud.phase !== 'title' && (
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
      {hud.phase === 'paused' && !showLeaderboard && !showAuthModal && (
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
      {(hud.phase === 'gameover' || hud.phase === 'victory') &&
        hud.runSummary &&
        !showLeaderboard &&
        !showAuthModal && (
          <GameOverModal
            summary={hud.runSummary}
            bestScore={bestScore}
            defaultName={profile?.username || lastPlayerName}
            entries={mergedClassic}
            savedEntryId={savedEntryId}
            onSaveScore={(n) => {
              void handleSaveScore(n);
            }}
            onRestart={handleRestartSolo}
            onOpenLeaderboard={() => handleOpenLeaderboard(hud.runSummary?.mode === 'rush' ? 'rush' : 'classic')}
            onTitle={handleGoToTitle}
          />
        )}

      {/* Dual-Tab Leaderboards Modal */}
      {showLeaderboard && (
        <LeaderboardModal
          initialTab={leaderboardTab}
          classicEntries={mergedClassic}
          rushEntries={rankedRush}
          highlightId={savedEntryId}
          onClose={() => setShowLeaderboard(false)}
          onClearLocal={handleClearLocal}
        />
      )}

      {/* Duel Kembar Lobby Modal */}
      {showDuelLobby && (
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
      {showAuthModal && (
        <AuthModal
          profile={profile}
          onAuthenticated={(p) => {
            setProfile(p);
            setLastPlayerName(p.username);
          }}
          onSignedOut={() => setProfile(null)}
          onClose={() => setShowAuthModal(false)}
        />
      )}
    </main>
  );
}
