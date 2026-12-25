import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { DuelArena } from './components/DuelArena';
import { DuelLobbyModal } from './components/DuelLobbyModal';
import { QrisPurchaseModal, QrisTargetItem } from './components/EmoteBar';
import { EventModal } from './components/EventModal';
import { GameOverModal, PauseModal } from './components/GameModals';
import { GmPanelModal } from './components/GmPanelModal';
import { HudOverlay } from './components/HudOverlay';
import { LeaderboardModal, LeaderboardTab } from './components/LeaderboardModal';
import { PlayerInspectModal } from './components/PlayerInspectModal';
import { ShopModal } from './components/ShopModal';
import { SocialModal, SocialTabId } from './components/SocialModal';
import { ActiveWarDuelContext } from './components/social/GuildWarsTab';
import { TitleOverlay } from './components/TitleOverlay';
import { TitleTiersModal } from './components/TitleTiersModal';
import { setActiveBgmTrack } from './game/audio';
import { EmoteId } from './game/emotes';
import { KageClimbEngine } from './game/engine';
import {
  DEFAULT_GLOBAL_EVENTS,
  GlobalEventsConfig,
  getEffectiveCoinRainState,
  getEffectiveSeasonalEvent,
  isBroadcastBannerActive,
  isGuildMissionActive,
  isSnowEventActive,
  isSoulEventActive,
} from './game/events';
import { rankLeaderboard, rankRushLeaderboard } from './game/logic';
import { getTitleRank, isGameMasterAccount } from './game/ranks';
import { SeasonClaimDoc } from './game/seasons';
import { NinjaSkinDef, registerCustomSkins } from './game/skins';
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
  logoutAccount,
  subscribeAuthState,
  touchLastPlayedAt,
} from './services/authService';
import {
  BanRecord,
  QrisOrderDoc,
  addWalletCurrency,
  checkUserBan,
  claimSeasonReward,
  subscribeCustomSkins,
  subscribeGlobalEvents,
  subscribeMyQrisOrders,
  subscribeMySeasonClaims,
} from './services/economyService';
import {
  DuelRoomData,
  fetchCloudClassicLeaderboard,
  fetchCloudRushLeaderboard,
  submitCloudClassicScore,
  submitCloudRushScore,
} from './services/gameCloudService';
import {
  recordGuildMissionClimb,
  recordGuildWarRoundResult,
  subscribeFriendUnreadCount,
  subscribeFriendships,
  subscribeGuildUnreadCount,
  updateMyPresence,
} from './services/socialService';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<KageClimbEngine | null>(null);
  const submittedRunKeyRef = useRef<string | null>(null);

  const [selectedMode, setSelectedMode] = useState<GameMode>('classic');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showSocialModal, setShowSocialModal] = useState(false);
  const [socialInitialTab, setSocialInitialTab] = useState<SocialTabId>('friends');
  const [socialFromDuelLobby, setSocialFromDuelLobby] = useState(false);
  const [showShopModal, setShowShopModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showGmPanel, setShowGmPanel] = useState(false);
  const [showTitleTiersModal, setShowTitleTiersModal] = useState(false);
  const [showDuelLobby, setShowDuelLobby] = useState(false);
  const [inspectTarget, setInspectTarget] = useState<{
    uid?: string | null;
    ninjaId?: string | null;
    isSelf?: boolean;
  } | null>(null);
  const [buyingQrisItem, setBuyingQrisItem] = useState<QrisTargetItem | null>(null);
  const [friendPairIds, setFriendPairIds] = useState<string[]>([]);
  const [friendUnreadTotal, setFriendUnreadTotal] = useState(0);
  const [friendUnreadByPair, setFriendUnreadByPair] = useState<Record<string, number>>({});
  const [guildUnreadCount, setGuildUnreadCount] = useState(0);
  const [activeDuelRoom, setActiveDuelRoom] = useState<DuelRoomData | null>(null);
  const [activeWarContext, setActiveWarContext] = useState<ActiveWarDuelContext | null>(null);
  const [eventsConfig, setEventsConfig] = useState<GlobalEventsConfig>(DEFAULT_GLOBAL_EVENTS);
  const [customSkins, setCustomSkins] = useState<NinjaSkinDef[]>([]);
  const [myQrisOrders, setMyQrisOrders] = useState<QrisOrderDoc[]>([]);
  const [mySeasonClaims, setMySeasonClaims] = useState<SeasonClaimDoc[]>([]);
  const [banRecord, setBanRecord] = useState<BanRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [eventTickNow, setEventTickNow] = useState(() => Date.now());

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
      snowflakes: 0,
      souls: 0,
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
            coins: 0,
            crystals: 0,
            snowflakes: 0,
            souls: 0,
            eventTokens: 0,
            ownedSkins: ['default'],
            equippedSkin: 'default',
            ownedEmotes: ['wave'],
            ownedNickStyles: ['default'],
            equippedNickStyle: 'default',
            bio: '',
            specialTitle: null,
          });
        });
    });
    return unsub;
  }, []);

  // Subscribe to GM global events config, custom skins registry & refresh WIB clock every 30s
  useEffect(() => {
    const unsubEvents = subscribeGlobalEvents(setEventsConfig);
    const unsubSkins = subscribeCustomSkins((skins) => {
      registerCustomSkins(skins);
      setCustomSkins(skins);
    });
    const interval = window.setInterval(() => setEventTickNow(Date.now()), 30000);
    return () => {
      unsubEvents();
      unsubSkins();
      window.clearInterval(interval);
    };
  }, []);

  // Subscribe to per-user ban status, season reward claims, and QRIS orders
  useEffect(() => {
    if (!profile?.uid) {
      setBanRecord(null);
      setMySeasonClaims([]);
      setMyQrisOrders([]);
      return;
    }
    const uid = profile.uid;
    let active = true;
    void checkUserBan(uid).then((rec) => {
      if (active) setBanRecord(rec);
    });
    const unsubClaims = subscribeMySeasonClaims(uid, setMySeasonClaims);
    const unsubOrders = subscribeMyQrisOrders(uid, setMyQrisOrders);
    return () => {
      active = false;
      unsubClaims();
      unsubOrders();
    };
  }, [profile?.uid]);

  // Sync GM-selected global BGM track
  useEffect(() => {
    setActiveBgmTrack(eventsConfig.activeBgmId || 'default', false);
  }, [eventsConfig.activeBgmId]);

  // Subscribe to friendships & unread chat notification counts
  useEffect(() => {
    if (!profile?.uid) {
      setFriendPairIds([]);
      setFriendUnreadTotal(0);
      setFriendUnreadByPair({});
      setGuildUnreadCount(0);
      return;
    }
    const unsubFriends = subscribeFriendships(profile.uid, (list) => {
      setFriendPairIds(list.map((f) => f.pairId));
    });
    const unsubGuildUnread = subscribeGuildUnreadCount(
      profile.uid,
      profile.guildId,
      setGuildUnreadCount
    );
    return () => {
      unsubFriends();
      unsubGuildUnread();
    };
  }, [profile?.uid, profile?.guildId]);

  useEffect(() => {
    if (!profile?.uid || friendPairIds.length === 0) {
      setFriendUnreadTotal(0);
      setFriendUnreadByPair({});
      return;
    }
    return subscribeFriendUnreadCount(profile.uid, friendPairIds, (total, byPair) => {
      setFriendUnreadTotal(total);
      setFriendUnreadByPair(byPair);
    });
  }, [profile?.uid, friendPairIds]);

  // Online presence heartbeat (every 25s while visible + focus/online + pagehide offline signal)
  useEffect(() => {
    if (!profile?.uid) return;
    const uid = profile.uid;
    void updateMyPresence(uid, true);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void updateMyPresence(uid, true);
      }
    }, 25_000);
    const onVisChange = () => {
      void updateMyPresence(uid, document.visibilityState === 'visible');
    };
    const onFocusOrOnline = () => {
      void updateMyPresence(uid, true);
    };
    const onPageHide = () => {
      void updateMyPresence(uid, false);
    };
    document.addEventListener('visibilitychange', onVisChange);
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisChange);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [profile?.uid]);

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

  // Suspend solo simulation loop while DuelArena or blocking modals are open (saves mobile FPS & battery!)
  const overlayBlocksCanvas =
    inDuel ||
    showShopModal ||
    showGmPanel ||
    showLeaderboard ||
    showSocialModal ||
    showEventModal ||
    showTitleTiersModal ||
    Boolean(inspectTarget) ||
    Boolean(buyingQrisItem);
  useEffect(() => {
    engineRef.current?.setSuspended(overlayBlocksCanvas);
  }, [overlayBlocksCanvas]);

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

  const effectiveCoinRain = useMemo(
    () => getEffectiveCoinRainState(eventsConfig, eventTickNow),
    [eventsConfig, eventTickNow]
  );
  const snowActive = useMemo(
    () => isSnowEventActive(eventsConfig, eventTickNow),
    [eventsConfig, eventTickNow]
  );
  const soulActive = useMemo(
    () => isSoulEventActive(eventsConfig, eventTickNow),
    [eventsConfig, eventTickNow]
  );
  const effectiveSeasonal = useMemo(
    () => getEffectiveSeasonalEvent(eventsConfig, eventTickNow),
    [eventsConfig, eventTickNow]
  );
  const broadcastBannerText = useMemo(
    () =>
      isBroadcastBannerActive(eventsConfig, eventTickNow)
        ? eventsConfig.broadcastBanner?.text ?? null
        : null,
    [eventsConfig, eventTickNow]
  );
  const hasActiveEvent =
    effectiveCoinRain.active || snowActive || soulActive || effectiveSeasonal.active;
  const activePickupTheme = effectiveSeasonal.active
    ? effectiveSeasonal.theme
    : snowActive
      ? 'snow'
      : 'none';
  const activeTokenLabel =
    effectiveSeasonal.active && effectiveSeasonal.theme !== 'snow'
      ? effectiveSeasonal.tokenName
      : 'Token Event';

  useEffect(() => {
    engineRef.current?.setSkin(profile?.equippedSkin ?? 'default');
  }, [profile?.equippedSkin]);

  useEffect(() => {
    engineRef.current?.setEventState({
      coinMultiplier: effectiveCoinRain.multiplier,
      snowActive: snowActive || effectiveSeasonal.active,
      soulActive,
      seasonalTheme: activePickupTheme,
    });
  }, [effectiveCoinRain.multiplier, snowActive, soulActive, effectiveSeasonal.active, activePickupTheme]);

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
      // Record activity timestamp to reset Legenda Rembulan decay timer
      void touchLastPlayedAt(profile.uid);

      // Persist collected Coins, Snowflakes / Seasonal Tokens, and +1 Crystal on Kilat Puncak victory!
      const crystalBonus = summary.mode === 'rush' && summary.outcome === 'victory' ? 1 : 0;
      const isCustomToken = effectiveSeasonal.active && effectiveSeasonal.theme !== 'snow';
      if (
        summary.coins > 0 ||
        summary.snowflakes > 0 ||
        summary.souls > 0 ||
        crystalBonus > 0
      ) {
        void addWalletCurrency(profile, {
          coins: summary.coins,
          crystals: crystalBonus,
          snowflakes: isCustomToken ? 0 : summary.snowflakes,
          souls: summary.souls,
          eventTokens: isCustomToken ? summary.snowflakes : 0,
        }).then((nextWallet) => {
          if (!cancelled) {
            setProfile((prev) => (prev ? { ...prev, ...nextWallet } : prev));
          }
        });
      }

      // Record height toward active Guild Mission (if player is in a guild)
      if (
        profile.guildId &&
        summary.height > 0 &&
        eventsConfig.guildMission &&
        isGuildMissionActive(eventsConfig, Date.now())
      ) {
        void recordGuildMissionClimb(
          profile.guildId,
          eventsConfig.guildMission,
          profile.uid,
          profile.username,
          summary.height
        );
      }

      const rank = getTitleRank(profile.trophies, profile.isGameMaster, profile.specialTitle);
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
  }, [hud.runSummary, profile, refreshLeaderboards, topClassic, topRush, eventsConfig, effectiveSeasonal]);

  // Close overlays via Escape
  useEffect(() => {
    if (
      !showLeaderboard &&
      !showAuthModal &&
      !showDuelLobby &&
      !showSocialModal &&
      !showShopModal &&
      !showEventModal &&
      !showGmPanel &&
      !showTitleTiersModal &&
      !inspectTarget &&
      !buyingQrisItem
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        if (buyingQrisItem) setBuyingQrisItem(null);
        else if (inspectTarget) setInspectTarget(null);
        else if (showAuthModal) setShowAuthModal(false);
        else if (showGmPanel) setShowGmPanel(false);
        else if (showTitleTiersModal) setShowTitleTiersModal(false);
        else if (showShopModal) setShowShopModal(false);
        else if (showEventModal) setShowEventModal(false);
        else if (showSocialModal) {
          setShowSocialModal(false);
          setSocialFromDuelLobby(false);
        } else if (showLeaderboard) setShowLeaderboard(false);
        else if (showDuelLobby) setShowDuelLobby(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    showLeaderboard,
    showAuthModal,
    showDuelLobby,
    showSocialModal,
    showShopModal,
    showEventModal,
    showGmPanel,
    showTitleTiersModal,
    inspectTarget,
    buyingQrisItem,
  ]);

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

  const handleWalletUpdated = useCallback(
    (wallet: {
      coins: number;
      crystals: number;
      snowflakes: number;
      souls?: number;
      eventTokens?: number;
    }) => {
      setProfile((prev) => (prev ? { ...prev, ...wallet } : prev));
    },
    []
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3200);
  }, []);

  const handleClaimTopSeason = useCallback(async () => {
    if (!profile || mySeasonClaims.length === 0) return;
    const claim = mySeasonClaims[0];
    try {
      const patch = await claimSeasonReward(profile, claim);
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
      showToast(
        `Hadiah ${claim.seasonLabel} (#${claim.rank}): +${claim.trophies} Trofi, +${claim.coins} Koin, +${claim.crystals} Crystal!`
      );
    } catch {
      showToast('Gagal mengklaim hadiah musim.');
    }
  }, [profile, mySeasonClaims, showToast]);

  const handleTriggerLobbyEmote = useCallback((emoteId: EmoteId) => {
    engineRef.current?.triggerEmote(emoteId);
  }, []);

  const handleProfilePatched = useCallback((patch: Partial<PlayerProfile>) => {
    setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const handleGuildIdChanged = useCallback((guildId: string | null) => {
    setProfile((prev) => (prev ? { ...prev, guildId } : prev));
  }, []);

  const handleDuelComplete = useCallback(
    (winnerUid: string) => {
      if (activeWarContext) {
        void recordGuildWarRoundResult(activeWarContext.warId, activeWarContext.slot, winnerUid);
      }
    },
    [activeWarContext]
  );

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
      {!inDuel &&
        hud.phase === 'title' &&
        !showLeaderboard &&
        !showAuthModal &&
        !showDuelLobby &&
        !showSocialModal &&
        !showShopModal &&
        !showEventModal &&
        !showGmPanel &&
        !showTitleTiersModal && (
          <TitleOverlay
            selectedMode={selectedMode}
            onSelectMode={setSelectedMode}
            bestScore={bestScore}
            profile={profile}
            muted={hud.muted}
            hasActiveEvent={hasActiveEvent}
            socialUnreadCount={friendUnreadTotal + guildUnreadCount}
            broadcastBannerText={broadcastBannerText}
            pendingClaimsCount={mySeasonClaims.length}
            onClaimTopSeason={() => {
              void handleClaimTopSeason();
            }}
            onOpenGmPanel={profile?.isGameMaster ? () => setShowGmPanel(true) : undefined}
            onTriggerEmote={handleTriggerLobbyEmote}
            onBuyEmote={(emote) =>
              setBuyingQrisItem({
                itemType: 'emote',
                itemId: emote.id,
                itemName: emote.name,
                description: emote.description,
                priceIdr: emote.priceIdr,
                icon: emote.icon,
              })
            }
            onToggleMute={handleToggleMute}
            onStart={handleStart}
            onOpenLeaderboard={() => handleOpenLeaderboard(selectedMode === 'rush' ? 'rush' : 'classic')}
            onOpenAuth={() => setShowAuthModal(true)}
            onOpenOwnProfile={
              profile
                ? () => setInspectTarget({ uid: profile.uid, isSelf: true })
                : undefined
            }
            onOpenSocial={() => {
              setSocialInitialTab('friends');
              setSocialFromDuelLobby(false);
              setShowSocialModal(true);
            }}
            onOpenShop={() => setShowShopModal(true)}
            onOpenEvent={() => setShowEventModal(true)}
            onOpenTitleTiers={() => setShowTitleTiersModal(true)}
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
          onInspectPlayer={(target) => setInspectTarget(target)}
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
          onOpenFriendChat={() => {
            setSocialInitialTab('friends');
            setSocialFromDuelLobby(true);
            setShowSocialModal(true);
          }}
          onEnterDuel={(room) => {
            setShowSocialModal(false);
            setSocialFromDuelLobby(false);
            setShowDuelLobby(false);
            setActiveDuelRoom(room);
          }}
          onClose={() => {
            setShowSocialModal(false);
            setSocialFromDuelLobby(false);
            setShowDuelLobby(false);
          }}
        />
      )}

      {/* Social Modal (Friends, Private Chat, Guild with Gallery Logo & Chat, Guild Wars 3v3) */}
      {!inDuel && showSocialModal && (
        <SocialModal
          profile={profile}
          initialTab={socialInitialTab}
          zIndexClass={socialFromDuelLobby ? 'z-[60]' : 'z-50'}
          friendUnreadByPair={friendUnreadByPair}
          friendUnreadCount={friendUnreadTotal}
          guildUnreadCount={guildUnreadCount}
          eventsConfig={eventsConfig}
          onProfilePatched={handleProfilePatched}
          onGuildIdChanged={handleGuildIdChanged}
          onRequireLogin={() => {
            setShowAuthModal(true);
          }}
          onStartWarDuel={(room, ctx) => {
            setShowSocialModal(false);
            setSocialFromDuelLobby(false);
            setActiveWarContext(ctx);
            setActiveDuelRoom(room);
          }}
          onInspectPlayer={(target) =>
            setInspectTarget({ ...target, isSelf: Boolean(target.uid && target.uid === profile?.uid) })
          }
          onClose={() => {
            setShowSocialModal(false);
            setSocialFromDuelLobby(false);
          }}
        />
      )}

      {/* Shop Skin, Gaya Nick & Emote Modal */}
      {!inDuel && showShopModal && (
        <ShopModal
          profile={profile}
          customSkins={customSkins}
          myQrisOrders={myQrisOrders}
          tokenLabel={activeTokenLabel}
          snowActive={snowActive}
          seasonalActive={effectiveSeasonal.active && effectiveSeasonal.theme !== 'snow'}
          onProfilePatched={handleProfilePatched}
          onBuyQrisItem={(item) => setBuyingQrisItem(item)}
          onPreviewEmote={(emoteId) => {
            setShowShopModal(false);
            handleTriggerLobbyEmote(emoteId);
          }}
          onRequireLogin={() => {
            setShowAuthModal(true);
          }}
          onClose={() => setShowShopModal(false)}
        />
      )}

      {/* Event & Berita Modal (GM Controls & Cosmetic Titles) */}
      {!inDuel && showEventModal && (
        <EventModal
          profile={profile}
          eventsConfig={eventsConfig}
          onClose={() => setShowEventModal(false)}
        />
      )}

      {/* Exclusive GM Control Panel (6 Tabs) */}
      {!inDuel && profile?.isGameMaster && (
        <GmPanelModal
          open={showGmPanel}
          eventsConfig={eventsConfig}
          customSkins={customSkins}
          onClose={() => setShowGmPanel(false)}
        />
      )}

      {/* Player Inspect / Own Profile Modal */}
      {inspectTarget && (
        <PlayerInspectModal
          open={Boolean(inspectTarget)}
          targetUid={inspectTarget.uid}
          targetNinjaId={inspectTarget.ninjaId}
          isSelf={Boolean(
            inspectTarget.isSelf || (inspectTarget.uid && inspectTarget.uid === profile?.uid)
          )}
          onBioSaved={(bio) => handleProfilePatched({ bio })}
          onOpenAccountSettings={() => {
            setInspectTarget(null);
            setShowAuthModal(true);
          }}
          onClose={() => setInspectTarget(null)}
        />
      )}

      {/* Unified QRIS Purchase Modal (Emotes, Demon Skins, 3-Color Nick Styles) */}
      {buyingQrisItem && (
        <QrisPurchaseModal
          item={buyingQrisItem}
          profile={profile}
          pendingOrders={myQrisOrders}
          onClose={() => setBuyingQrisItem(null)}
          onSubmitted={() => {
            showToast('Permintaan QRIS terkirim! Tunggu persetujuan Game Master.');
          }}
        />
      )}

      {/* Title Tiers Modal (opened by clicking lobby TitleCrestBadge) */}
      {!inDuel && showTitleTiersModal && (
        <TitleTiersModal
          profile={profile}
          onClose={() => setShowTitleTiersModal(false)}
        />
      )}

      {/* Auth / Account Modal */}
      {!inDuel && showAuthModal && (
        <AuthModal
          profile={profile}
          onAuthenticated={(p) => {
            setProfile(p);
            void refreshLeaderboards();
          }}
          onSignedOut={() => setProfile(null)}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-[90] -translate-x-1/2 rounded-lg border-2 border-[#ffd43b] bg-[#1a0f2b]/95 px-4 py-2 text-center text-xs font-bold text-[#fff3bf] shadow-xl"
        >
          {toastMsg}
        </div>
      )}

      {/* Full-Screen Ban Notice (never blocks GM) */}
      {banRecord && !profile?.isGameMaster && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0d0614]/95 p-4">
          <div className="pixel-panel flex w-full max-w-sm flex-col items-center gap-3 p-6 text-center">
            <h2 className="font-pixel text-base text-[#ff6b6b]">AKUN DIBEKUKAN</h2>
            <p className="text-xs font-semibold text-[#f8efd4]">
              Alasan: {banRecord.reason}
            </p>
            <p className="text-[11px] text-[#cbb6e2]">
              {banRecord.untilMs
                ? `Hingga: ${new Date(banRecord.untilMs).toLocaleString('id-ID')}`
                : 'Durasi: Permanen'}
            </p>
            <button
              type="button"
              onClick={() => {
                void logoutAccount().then(() => {
                  setProfile(null);
                  setBanRecord(null);
                });
              }}
              className="pixel-btn font-pixel mt-2 cursor-pointer bg-[#d93829] px-5 py-2.5 text-[10px] text-white"
            >
              KELUAR AKUN
            </button>
          </div>
        </div>
      )}

      {/* Duel Kembar Fullscreen Overlay — solo canvas remains alive underneath */}
      {inDuel && activeDuelRoom && profile && (
        <DuelArena
          room={activeDuelRoom}
          profile={profile}
          coinMultiplier={effectiveCoinRain.multiplier}
          snowActive={snowActive || effectiveSeasonal.active}
          soulActive={soulActive}
          seasonalTheme={activePickupTheme}
          isGuildWar={Boolean(activeWarContext)}
          warLabel={activeWarContext?.warLabel}
          onTrophiesUpdated={handleTrophiesUpdated}
          onWalletUpdated={handleWalletUpdated}
          onDuelComplete={handleDuelComplete}
          onLeave={() => {
            const wasWar = Boolean(activeWarContext);
            setActiveDuelRoom(null);
            setActiveWarContext(null);
            setShowDuelLobby(false);
            if (wasWar) {
              setSocialInitialTab('war');
              setSocialFromDuelLobby(false);
              setShowSocialModal(true);
            }
            engineRef.current?.goToTitle();
          }}
        />
      )}
    </main>
  );
}
