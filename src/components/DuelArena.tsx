import React, { useEffect, useRef, useState } from 'react';
import { RetroAudioEngine } from '../game/audio';
import { EmoteId, getEmoteDef } from '../game/emotes';
import { SeasonalThemeId } from '../game/events';
import {
  attemptClimb,
  createInitialGameState,
  createSeededRng,
  generateNextSegment,
  tickComboTimer,
} from '../game/logic';
import { DUEL_LOSS_TROPHIES, DUEL_WIN_TROPHIES } from '../game/ranks';
import { NinjaSkinId, getNinjaSkin } from '../game/skins';
import {
  BIOME_PALETTES,
  drawBranch,
  drawDizzyStars,
  drawEmoteOverlay,
  drawForestGround,
  drawGoldCoin,
  drawNicknameTag,
  drawNinjaSprite,
  drawPixelArrow,
  drawRetroBackground,
  drawSeasonalAtmosphere,
  drawSeasonalPickup,
  drawSoulAtmosphere,
  drawSoulPickup,
  drawSummitBanner,
  drawTrunkSegment,
} from '../game/sprites';
import { loadMuted } from '../game/storage';
import { CoreGameState, DUEL_STUN_SECONDS, Side, formatRaceTime } from '../game/types';
import { PlayerProfile, awardDuelTrophies, touchLastPlayedAt } from '../services/authService';
import { addWalletCurrency } from '../services/economyService';
import {
  DuelPlayerData,
  DuelRoomData,
  cancelDuelRoom,
  declareDuelWinner,
  markDuelRoomPlaying,
  pushDuelPlayerState,
  subscribeDuelPlayers,
  subscribeDuelRoom,
} from '../services/gameCloudService';
import { EmotePickerPopup } from './EmoteBar';

interface DuelArenaProps {
  room: DuelRoomData;
  profile: PlayerProfile;
  coinMultiplier?: number;
  snowActive?: boolean;
  soulActive?: boolean;
  seasonalTheme?: SeasonalThemeId;
  isGuildWar?: boolean;
  onTrophiesUpdated: (nextTrophies: number) => void;
  onWalletUpdated?: (wallet: {
    coins: number;
    crystals: number;
    snowflakes: number;
    souls?: number;
    eventTokens?: number;
  }) => void;
  onDuelComplete?: (winnerUid: string, room: DuelRoomData) => void;
  warLabel?: string;
  onLeave: () => void;
}

interface Particle {
  active: boolean;
  lane: 0 | 1; // 0 = opp (top), 1 = me (bottom)
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  lane: 0 | 1;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Afterimage {
  active: boolean;
  lane: 0 | 1;
  x: number;
  y: number;
  side: Side;
  life: number;
}

interface ScarfNode {
  x: number;
  y: number;
}

interface LaneVisual {
  scrollY: number;
  visualX: number;
  jumpFromX: number;
  jumpTargetX: number;
  jumpArc: number;
  squashX: number;
  squashY: number;
  hitFlash: number;
  scarf: ScarfNode[];
}

// Vertical Top/Bottom split-screen:
//   TOP HALF    = OPPONENT (LAWAN)
//   BOTTOM HALF = LOCAL PLAYER (KAMU)
const VIRTUAL_H = 440;
const HALF_H = VIRTUAL_H / 2;
const SEG_H = 34;
const TRUNK_W = 32;
const PLAYER_OFFSET_X = 27;
const LANE_PLAYER_Y = 148;
const MAX_PARTICLES = 90;
const MAX_AFTERIMAGES = 24;
const MAX_FLOATING_TEXT = 12;
const SCARF_NODES = 6;

function createLaneVisual(): LaneVisual {
  return {
    scrollY: 0,
    visualX: -PLAYER_OFFSET_X,
    jumpFromX: -PLAYER_OFFSET_X,
    jumpTargetX: -PLAYER_OFFSET_X,
    jumpArc: 0,
    squashX: 1,
    squashY: 1,
    hitFlash: 0,
    scarf: Array.from({ length: SCARF_NODES }, (_, i) => ({
      x: 120 - PLAYER_OFFSET_X - i * 3.8,
      y: LANE_PLAYER_Y - 4 + i,
    })),
  };
}

export const DuelArena: React.FC<DuelArenaProps> = ({
  room: initialRoom,
  profile,
  coinMultiplier = 1,
  snowActive = false,
  soulActive = false,
  seasonalTheme,
  isGuildWar = false,
  onTrophiesUpdated,
  onWalletUpdated,
  onDuelComplete,
  warLabel,
  onLeave,
}) => {
  const effectiveIsGuildWar = Boolean(isGuildWar || onDuelComplete);
  const myUid = profile.uid;
  const myName = profile.username;
  const mySkinRef = useRef(profile.equippedSkin ?? 'default');
  mySkinRef.current = profile.equippedSkin ?? 'default';
  const coinMultRef = useRef<number>(coinMultiplier);
  coinMultRef.current = coinMultiplier;
  const snowActiveRef = useRef(snowActive);
  snowActiveRef.current = snowActive;
  const soulActiveRef = useRef(soulActive);
  soulActiveRef.current = soulActive;
  const resolvedTheme: SeasonalThemeId = seasonalTheme ?? (snowActive ? 'snow' : 'none');
  const seasonalThemeRef = useRef<SeasonalThemeId>(resolvedTheme);
  seasonalThemeRef.current = resolvedTheme;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<RetroAudioEngine | null>(null);

  const [room, setRoom] = useState<DuelRoomData>(initialRoom);
  const [countdownLabel, setCountdownLabel] = useState<string>('');
  const [myHeight, setMyHeight] = useState(0);
  const [oppHeight, setOppHeight] = useState(0);
  const [oppName, setOppName] = useState<string>(
    initialRoom.hostUid === myUid ? initialRoom.guestName || 'Lawan' : initialRoom.hostName
  );
  const [isStunned, setIsStunned] = useState(false);
  const [isOppStunned, setIsOppStunned] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [trophyDelta, setTrophyDelta] = useState<number | null>(null);
  const [emoteOpen, setEmoteOpen] = useState(false);

  const myEmoteRef = useRef<{
    id: EmoteId | null;
    seq: number;
    remaining: number;
    duration: number;
  }>({ id: null, seq: 0, remaining: 0, duration: 1 });
  const oppEmoteRef = useRef<{
    id: EmoteId | null;
    seq: number;
    remaining: number;
    duration: number;
  }>({ id: null, seq: 0, remaining: 0, duration: 1 });

  // Live simulation refs (decoupled from React 60fps loop!)
  const roomRef = useRef<DuelRoomData>(initialRoom);
  const localRngRef = useRef<() => number>(createSeededRng(initialRoom.seed));
  const localStateRef = useRef<CoreGameState>(
    (() => {
      const full = createInitialGameState(
        'playing',
        localRngRef.current,
        'duel',
        initialRoom.summitHeight,
        coinMultiplier,
        snowActive,
        soulActive
      );
      // Pre-generate full deterministic duel tree so both players see 100% identical branches!
      let nextId = full.nextSegmentId;
      while (full.segments[full.segments.length - 1].index < initialRoom.summitHeight + 16) {
        const last = full.segments[full.segments.length - 1];
        full.segments.push(
          generateNextSegment(
            nextId++,
            last.index + 1,
            last.branch,
            localRngRef.current,
            initialRoom.summitHeight,
            'duel',
            coinMultiplier,
            snowActive,
            soulActive
          )
        );
      }
      full.nextSegmentId = nextId;
      return full;
    })()
  );
  const oppTreeRef = useRef(
    (() => {
      const oppRng = createSeededRng(initialRoom.seed);
      const full = createInitialGameState(
        'playing',
        oppRng,
        'duel',
        initialRoom.summitHeight,
        coinMultiplier,
        snowActive,
        soulActive
      );
      let nextId = full.nextSegmentId;
      while (full.segments[full.segments.length - 1].index < initialRoom.summitHeight + 16) {
        const last = full.segments[full.segments.length - 1];
        full.segments.push(
          generateNextSegment(
            nextId++,
            last.index + 1,
            last.branch,
            oppRng,
            initialRoom.summitHeight,
            'duel',
            coinMultiplier,
            snowActive,
            soulActive
          )
        );
      }
      full.nextSegmentId = nextId;
      return full;
    })()
  );

  const myNameRef = useRef(myName);
  myNameRef.current = myName;

  const oppDataRef = useRef<{
    height: number;
    side: Side;
    stunUntilMs: number;
    hits: number;
    name: string;
    skin: NinjaSkinId;
  }>({
    height: 0,
    side: 'left',
    stunUntilMs: 0,
    hits: 0,
    name: oppName,
    skin: 'default',
  });
  const oppInitializedRef = useRef(false);
  const oppLocalStunRef = useRef(0);
  const duelCompleteCalledRef = useRef(false);

  // Lane visual juice state matching solo modes (scarf, hop arc, squash-stretch, afterimages, particles)
  const myVisRef = useRef<LaneVisual>(createLaneVisual());
  const oppVisRef = useRef<LaneVisual>(createLaneVisual());
  const virtualWRef = useRef(260);
  const particlesRef = useRef<Particle[]>(
    Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      lane: 1,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      life: 0,
      maxLife: 0.4,
      color: '#fff',
    }))
  );
  const afterimagesRef = useRef<Afterimage[]>(
    Array.from({ length: MAX_AFTERIMAGES }, () => ({
      active: false,
      lane: 1,
      x: 0,
      y: 0,
      side: 'left' as Side,
      life: 0,
    }))
  );
  const floatTextsRef = useRef<FloatingText[]>(
    Array.from({ length: MAX_FLOATING_TEXT }, () => ({
      active: false,
      lane: 1,
      x: 0,
      y: 0,
      vy: -32,
      text: '',
      color: '#ffe066',
      life: 0,
      maxLife: 0.65,
    }))
  );

  const lastSyncRef = useRef(0);
  const shakeRef = useRef(0);
  const lastCountdownRef = useRef('');
  const trophySettledRef = useRef(false);
  const forfeitedRef = useRef(false);
  const countdownTimerRef = useRef<number | null>(null);

  const spawnBurst = (lane: 0 | 1, x: number, y: number, count: number, colors: string[], speed: number) => {
    let spawned = 0;
    const pool = particlesRef.current;
    for (let i = 0; i < pool.length && spawned < count; i++) {
      const p = pool[i];
      if (!p.active) {
        const angle = Math.random() * Math.PI * 2;
        const mag = speed * (0.35 + Math.random() * 0.75);
        p.active = true;
        p.lane = lane;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * mag;
        p.vy = Math.sin(angle) * mag - 42;
        p.size = Math.random() > 0.5 ? 3 : 2;
        p.life = 0;
        p.maxLife = 0.28 + Math.random() * 0.26;
        p.color = colors[spawned % colors.length];
        spawned++;
      }
    }
  };

  const spawnAfterimage = (lane: 0 | 1, x: number, y: number, side: Side) => {
    const pool = afterimagesRef.current;
    for (const img of pool) {
      if (!img.active) {
        img.active = true;
        img.lane = lane;
        img.x = x;
        img.y = y;
        img.side = side;
        img.life = 0.22;
        return;
      }
    }
  };

  const spawnFloatText = (lane: 0 | 1, x: number, y: number, text: string, color: string) => {
    const pool = floatTextsRef.current;
    for (const ft of pool) {
      if (!ft.active) {
        ft.active = true;
        ft.lane = lane;
        ft.x = x;
        ft.y = y;
        ft.vy = -36;
        ft.text = text;
        ft.color = color;
        ft.life = 0;
        ft.maxLife = 0.6;
        return;
      }
    }
  };

  const triggerLaneHop = (lane: 0 | 1, vis: LaneVisual, prevSide: Side, nextSide: Side, combo: number) => {
    const cx = Math.round(virtualWRef.current / 2);
    const crossed = prevSide !== nextSide;
    if (crossed || combo >= 2) {
      spawnAfterimage(lane, cx + vis.visualX, LANE_PLAYER_Y, prevSide);
    }
    vis.jumpFromX = vis.visualX;
    vis.jumpTargetX = nextSide === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X;
    vis.jumpArc = 1;
    vis.squashX = crossed ? 0.78 : 0.85;
    vis.squashY = crossed ? 1.24 : 1.18;

    const dustX = cx + (nextSide === 'left' ? -TRUNK_W / 2 - 2 : TRUNK_W / 2 + 2);
    const palette = BIOME_PALETTES[lane === 1 ? localStateRef.current.biome : 'dusk'];
    spawnBurst(lane, dustX, LANE_PLAYER_Y + 8, 5, [palette.barkHighlight, palette.leafLight, '#f8efd4'], 62);
  };

  useEffect(() => {
    audioRef.current = new RetroAudioEngine(loadMuted());
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearTimeout(countdownTimerRef.current);
      }
    };
  }, []);

  // Subscribe to Firestore room & players in real time
  useEffect(() => {
    const unsubRoom = subscribeDuelRoom(initialRoom.roomId, (nextRoom) => {
      if (!nextRoom) return;
      roomRef.current = nextRoom;
      setRoom(nextRoom);
      const otherName = nextRoom.hostUid === myUid ? nextRoom.guestName || 'Lawan' : nextRoom.hostName;
      setOppName(otherName);
      oppDataRef.current.name = otherName;
    });

    const unsubPlayers = subscribeDuelPlayers(initialRoom.roomId, (players: DuelPlayerData[]) => {
      for (const p of players) {
        if (p.uid !== myUid) {
          const prev = oppDataRef.current;
          const incomingHits = Number(p.hits || 0);
          if (oppInitializedRef.current && p.height > prev.height) {
            triggerLaneHop(0, oppVisRef.current, prev.side, p.side, p.height);
          }
          // Trigger dizzy stars using monotonic hits counter (zero clock-skew bugs across phones!)
          if (oppInitializedRef.current && incomingHits > prev.hits) {
            const cx = Math.round(virtualWRef.current / 2);
            const hitX = cx + (p.side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X);
            oppVisRef.current.hitFlash = 0.1;
            oppLocalStunRef.current = DUEL_STUN_SECONDS;
            setIsOppStunned(true);
            spawnBurst(0, hitX, LANE_PLAYER_Y - SEG_H + 8, 20, ['#7a4d32', '#3d2217', '#ff6b6b', '#ffe58f'], 150);
            spawnFloatText(0, hitX, LANE_PLAYER_Y - 26, 'PUSING!', '#ff8787');
          } else if (!oppInitializedRef.current && p.stunUntilMs > Date.now()) {
            oppLocalStunRef.current = Math.min(
              DUEL_STUN_SECONDS,
              Math.max(0.25, (p.stunUntilMs - Date.now()) / 1000)
            );
            setIsOppStunned(true);
          }
          oppInitializedRef.current = true;
          const incomingEmoteSeq = Number(p.emoteSeq || 0);
          if (incomingEmoteSeq > oppEmoteRef.current.seq && p.emoteId) {
            const def = getEmoteDef(p.emoteId);
            oppEmoteRef.current = {
              id: def.id,
              seq: incomingEmoteSeq,
              remaining: def.durationSec,
              duration: def.durationSec,
            };
            audioRef.current?.playEmoteSound(def.id);
          } else if (incomingEmoteSeq > oppEmoteRef.current.seq) {
            oppEmoteRef.current.seq = incomingEmoteSeq;
          }
          const resolvedOppSkin = getNinjaSkin(p.skin).id;
          oppDataRef.current = {
            height: p.height,
            side: p.side,
            stunUntilMs: p.stunUntilMs,
            hits: incomingHits,
            name: p.name,
            skin: resolvedOppSkin,
          };
          setOppHeight(p.height);
          setOppName(p.name);
        }
      }
    });

    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [initialRoom.roomId, myUid]);

  // Settle Duel Kembar trophies (+20 win / -10 loss, min 0) and optional Guild War result EXACTLY ONCE!
  useEffect(() => {
    if (room.status !== 'finished' || !room.winnerUid || trophySettledRef.current) return;
    if (forfeitedRef.current) return; // forfeit already settled before leaving
    trophySettledRef.current = true;

    if (onDuelComplete && !duelCompleteCalledRef.current) {
      duelCompleteCalledRef.current = true;
      onDuelComplete(room.winnerUid, room);
    }

    const storageKey = `kage_duel_settled_${room.roomId}_${myUid}`;
    const won = room.winnerUid === myUid;
    try {
      if (window.localStorage.getItem(storageKey) === '1') {
        if (!effectiveIsGuildWar) {
          setTrophyDelta(won ? DUEL_WIN_TROPHIES : -DUEL_LOSS_TROPHIES);
        }
        return;
      }
      window.localStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }

    if (won) audioRef.current?.playVictory();
    else audioRef.current?.playHitBranch();

    if (!effectiveIsGuildWar) {
      setTrophyDelta(won ? DUEL_WIN_TROPHIES : -DUEL_LOSS_TROPHIES);
      void awardDuelTrophies(profile, won).then((nextTrophies) => {
        onTrophiesUpdated(nextTrophies);
      });
    } else {
      setTrophyDelta(null);
    }

    const st = localStateRef.current;
    void touchLastPlayedAt(profile.uid);
    const isCustomToken = seasonalThemeRef.current !== 'none' && seasonalThemeRef.current !== 'snow';
    void addWalletCurrency(profile, {
      coins: st.coins,
      crystals: !effectiveIsGuildWar && won ? 3 : 0,
      snowflakes: isCustomToken ? 0 : st.snowflakes,
      souls: st.souls,
      eventTokens: isCustomToken ? st.snowflakes : 0,
    }).then((nextWallet) => {
      onWalletUpdated?.(nextWallet);
    });
  }, [room, myUid, onTrophiesUpdated, onWalletUpdated, onDuelComplete, effectiveIsGuildWar, profile]);

  // Countdown tick synced to room.startedAtMs
  useEffect(() => {
    const interval = window.setInterval(() => {
      const r = roomRef.current;
      if (r.status === 'countdown' && r.startedAtMs) {
        const diff = r.startedAtMs - Date.now();
        if (diff > 200) {
          const num = String(Math.ceil(diff / 1000));
          if (num !== lastCountdownRef.current) {
            lastCountdownRef.current = num;
            setCountdownLabel(num);
            audioRef.current?.playCountdown(false);
          }
        } else {
          if (lastCountdownRef.current !== 'GAS!') {
            lastCountdownRef.current = 'GAS!';
            setCountdownLabel('GAS!');
            audioRef.current?.playCountdown(true);
            localStateRef.current.timeElapsed = 0;
            void markDuelRoomPlaying(r.roomId);
          }
          countdownTimerRef.current = window.setTimeout(() => setCountdownLabel(''), 550);
        }
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, []);

  const syncMyState = (force = false) => {
    const now = performance.now();
    if (!force && now - lastSyncRef.current < 120) return;
    lastSyncRef.current = now;
    const st = localStateRef.current;
    const stunUntilMs = st.stunRemaining > 0 ? Date.now() + Math.round(st.stunRemaining * 1000) : 0;
    void pushDuelPlayerState(roomRef.current.roomId, myUid, {
      name: myName,
      height: st.height,
      side: st.playerSide,
      stunUntilMs,
      hits: st.hitsTaken,
      finishedAtMs: st.phase === 'victory' ? Date.now() : null,
      skin: mySkinRef.current,
      emoteId: myEmoteRef.current.id,
      emoteSeq: myEmoteRef.current.seq,
    });
  };

  const handleTriggerEmote = (emoteId: EmoteId) => {
    const def = getEmoteDef(emoteId);
    myEmoteRef.current = {
      id: def.id,
      seq: myEmoteRef.current.seq + 1,
      remaining: def.durationSec,
      duration: def.durationSec,
    };
    audioRef.current?.playEmoteSound(def.id);
    syncMyState(true);
  };

  // Auto-end match and forfeit to opponent if leaving mid-duel!
  const handleExitDuel = async () => {
    const r = roomRef.current;
    if (r.status === 'waiting') {
      await cancelDuelRoom(r.roomId);
    } else if ((r.status === 'playing' || r.status === 'countdown') && !trophySettledRef.current) {
      forfeitedRef.current = true;
      trophySettledRef.current = true;
      const opponentUid = r.hostUid === myUid ? r.guestUid : r.hostUid;
      if (opponentUid) {
        await declareDuelWinner(r.roomId, opponentUid);
        if (onDuelComplete && !duelCompleteCalledRef.current) {
          duelCompleteCalledRef.current = true;
          onDuelComplete(opponentUid, { ...r, status: 'finished', winnerUid: opponentUid });
        }
        if (!effectiveIsGuildWar) {
          const nextTrophies = await awardDuelTrophies(profile, false);
          onTrophiesUpdated(nextTrophies);
        }
      } else {
        await cancelDuelRoom(r.roomId);
      }
    }
    onLeave();
  };

  const handleClimb = (side: Side) => {
    const r = roomRef.current;
    if (
      r.status !== 'playing' &&
      !(r.status === 'countdown' && r.startedAtMs && Date.now() >= r.startedAtMs)
    ) {
      return;
    }
    const st = localStateRef.current;
    if (st.phase !== 'playing' || st.stunRemaining > 0) return;

    const prevSide = st.playerSide;
    const result = attemptClimb(
      st,
      side,
      localRngRef.current,
      coinMultRef.current,
      snowActiveRef.current,
      soulActiveRef.current
    );
    const cx = Math.round(virtualWRef.current / 2);

    if (result.stunned) {
      localStateRef.current = result.nextState;
      myVisRef.current.hitFlash = 0.095;
      shakeRef.current = 1.0;
      setIsStunned(true);
      const hitX = cx + (side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X);
      spawnBurst(1, hitX, LANE_PLAYER_Y - SEG_H + 8, 20, ['#7a4d32', '#3d2217', '#ff6b6b', '#ffe58f'], 150);
      spawnFloatText(1, hitX, LANE_PLAYER_Y - 26, 'PUSING!', '#ff8787');
      audioRef.current?.playStun();
      syncMyState(true);
      return;
    }

    if (result.nextState === st) return;

    triggerLaneHop(1, myVisRef.current, prevSide, side, result.nextState.comboCount);
    localStateRef.current = result.nextState;
    setMyHeight(result.nextState.height);
    audioRef.current?.playClimb(result.nextState.comboCount, prevSide !== side);
    shakeRef.current = Math.min(1, shakeRef.current + 0.14);

    if (result.collectedCoin) {
      const coinX = cx + (side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X);
      spawnBurst(1, coinX, LANE_PLAYER_Y - 10, 12, ['#ffd43b', '#fff9db', '#f59f00'], 105);
      spawnFloatText(1, coinX, LANE_PLAYER_Y - 20, '+5', '#ffe066');
      audioRef.current?.playCoin();
    }

    if (result.collectedSnowflake) {
      const snowX = cx + (side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X);
      spawnBurst(1, snowX, LANE_PLAYER_Y - 10, 12, ['#d0ebff', '#74c0fc', '#ffffff'], 100);
      spawnFloatText(1, snowX, LANE_PLAYER_Y - 24, '❄+1', '#a5d8ff');
      audioRef.current?.playCoin();
    }

    if (result.collectedSoul) {
      const soulX = cx + (side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X);
      spawnBurst(1, soulX, LANE_PLAYER_Y - 10, 14, ['#66d9e8', '#b197fc', '#e3fafc'], 115);
      spawnFloatText(1, soulX, LANE_PLAYER_Y - 26, 'SOUL+1', '#99e9f2');
      audioRef.current?.playCoin();
    }

    if (result.leveledUpCombo) {
      const tx = cx + (side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X);
      spawnFloatText(1, tx, LANE_PLAYER_Y - 32, `x${result.nextState.comboMultiplier}!`, '#ff922b');
      audioRef.current?.playComboUp(result.nextState.comboMultiplier);
    }

    if (result.reachedSummit) {
      spawnBurst(1, cx, LANE_PLAYER_Y - 16, 28, ['#ffd43b', '#fff9db', '#ff6b6b', '#51cf66'], 160);
      audioRef.current?.playVictory();
      syncMyState(true);
      void declareDuelWinner(r.roomId, myUid);
      return;
    }

    syncMyState(false);
  };

  // Keyboard bindings (Left/A, Right/D)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        handleClimb('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        handleClimb('right');
      }
    };
    window.addEventListener('keydown', onKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // 60fps vertical top/bottom split-screen Canvas2D renderer with full solo VFX
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const off = document.createElement('canvas');
    const octx = off.getContext('2d', { alpha: false });
    if (!octx) return;

    const syncVirtualSize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w <= 0 || h <= 0) return;
      const aspect = w / h;
      const vw = Math.max(220, Math.min(620, Math.round(VIRTUAL_H * aspect)));
      virtualWRef.current = vw;
      if (off.width !== vw || off.height !== VIRTUAL_H) {
        off.width = vw;
        off.height = VIRTUAL_H;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.min(Math.round(w * dpr), 960);
      const targetH = Math.min(Math.round(h * dpr), Math.round((h / w) * targetW));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      octx.imageSmoothingEnabled = false;
      ctx.imageSmoothingEnabled = false;
    };

    syncVirtualSize();

    let rafId = 0;
    let lastTs = performance.now();
    let time = 0;
    let uiTimer = 0;

    const stepVisual = (vis: LaneVisual, targetH: number, side: Side, dt: number) => {
      const targetScroll = targetH * SEG_H;
      vis.scrollY += (targetScroll - vis.scrollY) * Math.min(1, dt * 18);

      if (vis.jumpArc > 0) {
        vis.jumpArc = Math.max(0, vis.jumpArc - dt * 11);
        const t = 1 - vis.jumpArc;
        const eased = 1 - (1 - t) * (1 - t);
        vis.visualX = vis.jumpFromX + (vis.jumpTargetX - vis.jumpFromX) * eased;
      } else {
        vis.visualX += (vis.jumpTargetX - vis.visualX) * Math.min(1, dt * 22);
      }

      vis.squashX += (1 - vis.squashX) * Math.min(1, dt * 16);
      vis.squashY += (1 - vis.squashY) * Math.min(1, dt * 16);
      if (vis.hitFlash > 0) vis.hitFlash = Math.max(0, vis.hitFlash - dt);

      const cx = Math.round(virtualWRef.current / 2);
      const ninjaX = cx + vis.visualX;
      const ninjaY = LANE_PLAYER_Y - Math.sin(vis.jumpArc * Math.PI) * 6;
      const scarfDir = side === 'left' ? -1 : 1;
      const scarf = vis.scarf;
      if (scarf.length > 0) {
        scarf[0].x = ninjaX + scarfDir * 5;
        scarf[0].y = ninjaY - 6;
        for (let i = 1; i < scarf.length; i++) {
          const prev = scarf[i - 1];
          const curr = scarf[i];
          const windX = (scarfDir * 16 + Math.sin(time * 9 + i * 0.9) * 14) * dt;
          const windY = (14 + Math.cos(time * 7 + i * 0.8) * 9) * dt;
          curr.x += (prev.x - curr.x) * Math.min(1, dt * 22) + windX * 0.35;
          curr.y += (prev.y - curr.y) * Math.min(1, dt * 22) + windY * 0.35;
          const dx = curr.x - prev.x;
          const dy = curr.y - prev.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 4.0 && dist > 0.001) {
            curr.x = prev.x + (dx / dist) * 4.0;
            curr.y = prev.y + (dy / dist) * 4.0;
          }
        }
      }
    };

    const drawLane = (
      laneIdx: 0 | 1,
      yOffset: number,
      state: CoreGameState,
      vis: LaneVisual,
      playerSide: Side,
      stunActive: boolean,
      stunRatio: number,
      nickname: string,
      isMe: boolean
    ) => {
      const vw = virtualWRef.current;
      const palette = BIOME_PALETTES[state.biome];
      const cx = Math.round(vw / 2);

      octx.save();
      octx.beginPath();
      octx.rect(0, yOffset, vw, HALF_H);
      octx.clip();
      octx.translate(0, yOffset);

      if (isMe && shakeRef.current > 0.05) {
        const mag = shakeRef.current * shakeRef.current * 4.5;
        octx.translate(
          Math.round((Math.random() * 2 - 1) * mag),
          Math.round((Math.random() * 2 - 1) * mag)
        );
      }

      drawRetroBackground(octx, vw, HALF_H, vis.scrollY, time, palette, state.biome, -14);

      // Trunk
      for (const seg of state.segments) {
        const segY = Math.round(LANE_PLAYER_Y - (seg.index * SEG_H - vis.scrollY) - SEG_H / 2);
        if (segY > HALF_H + SEG_H || segY < -SEG_H * 2) continue;
        drawTrunkSegment(octx, cx, segY, TRUNK_W, SEG_H, seg.barkVariant, palette, seg.index);
      }

      const baseY = Math.round(LANE_PLAYER_Y + vis.scrollY + SEG_H / 2);
      drawForestGround(octx, vw, HALF_H, cx, baseY, TRUNK_W, palette, time);

      // Branches & coins
      for (const seg of state.segments) {
        const segY = Math.round(LANE_PLAYER_Y - (seg.index * SEG_H - vis.scrollY) - SEG_H / 2);
        if (segY > HALF_H + SEG_H || segY < -SEG_H * 2) continue;

        if (seg.branch !== 'none') {
          const isDanger = isMe && seg.index === state.playerIndex + 1;
          drawBranch(
            octx,
            cx,
            segY,
            TRUNK_W,
            SEG_H,
            seg.branch,
            seg.branchStyle,
            palette,
            time,
            isDanger ? 1 : 0
          );
        }
        if (seg.coin) {
          const coinX = cx + (seg.coin === 'left' ? -PLAYER_OFFSET_X - 2 : PLAYER_OFFSET_X + 2);
          drawGoldCoin(octx, coinX, segY + SEG_H * 0.52, time);
        }
        if (seg.snowflake) {
          const snowX = cx + (seg.snowflake === 'left' ? -PLAYER_OFFSET_X - 2 : PLAYER_OFFSET_X + 2);
          drawSeasonalPickup(octx, snowX, segY + SEG_H * 0.52, time, seasonalThemeRef.current);
        }
        if (seg.soul) {
          const soulX = cx + (seg.soul === 'left' ? -PLAYER_OFFSET_X - 2 : PLAYER_OFFSET_X + 2);
          drawSoulPickup(octx, soulX, segY + SEG_H * 0.52, time);
        }
      }

      // Summit finish torii banner
      const targetH = roomRef.current.summitHeight;
      const summitY = Math.round(LANE_PLAYER_Y - (targetH * SEG_H - vis.scrollY) - 6);
      if (summitY > -40 && summitY < HALF_H + 40) {
        drawSummitBanner(octx, cx, summitY);
      }

      // Safe-step chevron arrows on first 3 climbs of player's lane
      if (isMe && roomRef.current.status === 'playing' && state.height < 3) {
        const nextSeg = state.segments.find((s) => s.index === state.playerIndex + 1);
        if (nextSeg) {
          const bob = Math.round(Math.sin(time * 8) * 2);
          const arrowY = LANE_PLAYER_Y - SEG_H + bob + 2;
          if (nextSeg.branch !== 'left') drawPixelArrow(octx, cx - PLAYER_OFFSET_X - 2, arrowY, 'left');
          if (nextSeg.branch !== 'right') drawPixelArrow(octx, cx + PLAYER_OFFSET_X + 2, arrowY, 'right');
        }
      }

      // Dash shadow afterimages matching solo mode!
      const laneSkinId = isMe ? mySkinRef.current : oppDataRef.current.skin;
      const laneSkinDef = getNinjaSkin(laneSkinId);
      const laneEmote = isMe ? myEmoteRef.current : oppEmoteRef.current;
      const activeEmoteId = laneEmote.remaining > 0 ? laneEmote.id : null;
      for (const img of afterimagesRef.current) {
        if (!img.active || img.lane !== laneIdx) continue;
        octx.save();
        octx.globalAlpha = Math.max(0, img.life * 2.1);
        drawNinjaSprite(octx, img.x, img.y, img.side, 0.96, 0.96, 0, 'leap', true, time, laneSkinId);
        octx.restore();
      }

      // Flowing scarf ribbon behind ninja!
      for (let i = vis.scarf.length - 1; i >= 1; i--) {
        const node = vis.scarf[i];
        const sz = i < 3 ? 4 : i < 5 ? 3 : 2;
        octx.fillStyle =
          i % 2 === 0 ? laneSkinDef.palette.scarfA : laneSkinDef.palette.scarfB;
        octx.fillRect(Math.round(node.x - sz / 2), Math.round(node.y - sz / 2), sz, sz);
      }

      // Ninja sprite with hop arc + squash & stretch + synced Emote
      const nx = cx + vis.visualX;
      const ny =
        LANE_PLAYER_Y -
        Math.sin(vis.jumpArc * Math.PI) * 6 +
        (stunActive ? Math.round(Math.sin(time * 28) * 1.5) : 0);
      const pose = stunActive ? 'ko' : vis.jumpArc > 0.25 ? 'leap' : 'cling';
      const activeEmoteObj =
        activeEmoteId && laneEmote.duration > 0
          ? {
              id: activeEmoteId,
              progress: Math.min(1, Math.max(0, 1 - laneEmote.remaining / laneEmote.duration)),
            }
          : null;
      drawNinjaSprite(
        octx,
        nx,
        ny,
        playerSide,
        vis.squashX * 0.96,
        vis.squashY * 0.96,
        0,
        pose,
        vis.hitFlash > 0,
        time,
        laneSkinId,
        activeEmoteObj
      );

      // Spinning pixel dizzy stars during 1-second stun
      if (stunActive) {
        drawDizzyStars(octx, nx, ny - 18, time);
        octx.fillStyle = '#120b1c';
        octx.fillRect(Math.round(nx - 14), Math.round(ny + 18), 28, 5);
        octx.fillStyle = '#ffd43b';
        octx.fillRect(Math.round(nx - 13), Math.round(ny + 19), Math.round(26 * stunRatio), 3);
      }

      // Synced Emote callout bubble above ninja
      if (activeEmoteId && laneEmote.duration > 0) {
        const progress = Math.min(1, Math.max(0, 1 - laneEmote.remaining / laneEmote.duration));
        drawEmoteOverlay(octx, nx, ny - (stunActive ? 38 : 30), activeEmoteId, progress, time);
      }

      // Crisp nickname directly above each ninja's head (DUEL ONLY!)
      drawNicknameTag(
        octx,
        nx,
        ny - (stunActive ? 30 : 22),
        nickname,
        isMe ? '#ffd43b' : '#ff8787'
      );

      // Pooled burst particles
      for (const p of particlesRef.current) {
        if (!p.active || p.lane !== laneIdx) continue;
        octx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
        octx.fillStyle = p.color;
        octx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      octx.globalAlpha = 1;

      // Floating text callouts (+5, x2!, PUSING!)
      octx.font = 'bold 7px "Press Start 2P", monospace';
      octx.textAlign = 'center';
      for (const ft of floatTextsRef.current) {
        if (!ft.active || ft.lane !== laneIdx) continue;
        octx.globalAlpha = Math.max(0, 1 - ft.life / ft.maxLife);
        octx.fillStyle = '#120b1c';
        octx.fillText(ft.text, Math.round(ft.x + 1), Math.round(ft.y + 1));
        octx.fillStyle = ft.color;
        octx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      }
      octx.globalAlpha = 1;

      // Lightweight seasonal & soul atmosphere overlays
      if (seasonalThemeRef.current !== 'none') {
        drawSeasonalAtmosphere(octx, vw, HALF_H, time, seasonalThemeRef.current);
      }
      if (soulActiveRef.current) {
        drawSoulAtmosphere(octx, vw, HALF_H, time);
      }

      // Impact white flash
      if (vis.hitFlash > 0.045) {
        octx.fillStyle = 'rgba(255, 255, 255, 0.28)';
        octx.fillRect(0, 0, vw, HALF_H);
      }

      octx.restore();
    };

    const renderLoop = (now: number) => {
      syncVirtualSize();

      const dt = Math.min(Math.max((now - lastTs) / 1000, 0), 0.05);
      lastTs = now;
      time += dt;
      shakeRef.current = Math.max(0, shakeRef.current - dt * 3);

      if (roomRef.current.status === 'playing') {
        const prevStun = localStateRef.current.stunRemaining;
        localStateRef.current = tickComboTimer(localStateRef.current, dt);
        if (prevStun > 0 && localStateRef.current.stunRemaining <= 0) {
          setIsStunned(false);
        }
        uiTimer += dt;
        if (uiTimer >= 0.1) {
          uiTimer = 0;
          setElapsedMs(Math.round(localStateRef.current.timeElapsed * 1000));
        }
      }

      const opp = oppDataRef.current;
      const oppTree = oppTreeRef.current;

      stepVisual(myVisRef.current, localStateRef.current.height, localStateRef.current.playerSide, dt);
      stepVisual(oppVisRef.current, opp.height, opp.side, dt);

      for (const p of particlesRef.current) {
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.vy += 220 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (const img of afterimagesRef.current) {
        if (!img.active) continue;
        img.life -= dt;
        if (img.life <= 0) img.active = false;
      }
      for (const ft of floatTextsRef.current) {
        if (!ft.active) continue;
        ft.life += dt;
        if (ft.life >= ft.maxLife) {
          ft.active = false;
          continue;
        }
        ft.y += ft.vy * dt;
      }

      // Decrement opponent local stun timer cleanly (immune to device clock drift!)
      if (oppLocalStunRef.current > 0) {
        oppLocalStunRef.current = Math.max(0, oppLocalStunRef.current - dt);
        if (oppLocalStunRef.current <= 0) {
          setIsOppStunned(false);
        }
      }
      if (myEmoteRef.current.remaining > 0) {
        myEmoteRef.current.remaining = Math.max(0, myEmoteRef.current.remaining - dt);
      }
      if (oppEmoteRef.current.remaining > 0) {
        oppEmoteRef.current.remaining = Math.max(0, oppEmoteRef.current.remaining - dt);
      }

      const myStun = localStateRef.current.stunRemaining;
      const oppStunLeft = oppLocalStunRef.current;

      // TOP HALF: OPPONENT (LAWAN)
      drawLane(
        0,
        0,
        {
          ...oppTree,
          playerIndex: opp.height,
          height: opp.height,
          biome: opp.height >= 120 ? 'crimson' : opp.height >= 50 ? 'moonlit' : 'dusk',
        },
        oppVisRef.current,
        opp.side,
        oppStunLeft > 0,
        Math.min(1, oppStunLeft / DUEL_STUN_SECONDS),
        opp.name || 'Lawan',
        false
      );

      // BOTTOM HALF: LOCAL PLAYER (KAMU)
      drawLane(
        1,
        HALF_H,
        localStateRef.current,
        myVisRef.current,
        localStateRef.current.playerSide,
        myStun > 0,
        Math.min(1, myStun / DUEL_STUN_SECONDS),
        myNameRef.current || 'Kamu',
        true
      );

      // Crisp horizontal golden split-screen divider
      const vw = virtualWRef.current;
      octx.fillStyle = '#0d0814';
      octx.fillRect(0, HALF_H - 3, vw, 6);
      octx.fillStyle = '#d4a359';
      octx.fillRect(0, HALF_H - 1, vw, 2);

      ctx.drawImage(off, 0, 0, vw, VIRTUAL_H, 0, 0, canvas.width, canvas.height);

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const summit = room.summitHeight;
  const myPct = Math.min(100, Math.round((myHeight / summit) * 100));
  const oppPct = Math.min(100, Math.round((oppHeight / summit) * 100));
  const didIWin = room.status === 'finished' && room.winnerUid === myUid;
  const isFinished = room.status === 'finished';

  return (
    <div className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-[#161124]">
      <canvas ref={canvasRef} className="pixel-canvas block h-full w-full" />
      <div className="scanline-overlay pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Top Lane HUD — OPPONENT */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-2.5 sm:p-4">
        <div className="flex w-44 sm:w-56 flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-stroke-sm truncate text-[11px] sm:text-xs font-bold text-[#ff8787]">
              {oppName} (LAWAN)
            </span>
            <span className="font-pixel text-stroke-dark tabular-nums text-xs sm:text-sm text-[#fff9e6]">
              {oppHeight}/{summit}m
            </span>
          </div>
          <div className="h-2.5 w-full border-2 border-[#0d0814] bg-[#1a1026]">
            <div
              className="h-full w-full origin-left bg-[#ff6b6b]"
              style={{ transform: `scaleX(${oppPct / 100})` }}
            />
          </div>
          {isOppStunned && (
            <span className="font-pixel text-stroke-sm text-[10px] text-[#ffd43b]">
              PUSING!
            </span>
          )}
          {warLabel && (
            <span className="text-stroke-sm text-[10px] font-bold text-[#ffd43b]">
              {warLabel}
            </span>
          )}
        </div>

        {/* Timer + exit button cleanly top-right */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <div className="font-pixel text-stroke-sm bg-[#181124]/90 border-2 border-[#d4a359] px-2 py-1 text-[10px] tabular-nums text-[#fff9e6]">
            {formatRaceTime(elapsedMs)}
          </div>
          <button
            type="button"
            onClick={() => {
              void handleExitDuel();
            }}
            className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-2 py-1 text-[9px] text-[#f8efd4]"
          >
            KELUAR
          </button>
        </div>
      </div>

      {/* Bottom Lane HUD — YOU */}
      <div className="pointer-events-none fixed inset-x-0 top-1/2 z-10 flex items-start justify-between p-2.5 pt-2.5 sm:p-4">
        <div className="flex w-44 sm:w-56 flex-col gap-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-stroke-sm truncate text-[11px] sm:text-xs font-bold text-[#ffd43b]">
              {myName} (KAMU)
            </span>
            <span className="font-pixel text-stroke-dark tabular-nums text-xs sm:text-sm text-[#fff9e6]">
              {myHeight}/{summit}m
            </span>
          </div>
          <div className="h-2.5 w-full border-2 border-[#0d0814] bg-[#1a1026]">
            <div
              className="h-full w-full origin-left bg-[#ffd43b]"
              style={{ transform: `scaleX(${myPct / 100})` }}
            />
          </div>
          {isStunned && (
            <span className="font-pixel text-stroke-sm text-[10px] text-[#ff8787]">
              PUSING!
            </span>
          )}
        </div>

        {/* Compact Emote trigger on the right edge of bottom half (clear of KIRI/KANAN!) */}
        {!isFinished && (
          <div className="pointer-events-auto relative flex flex-col items-end">
            <button
              type="button"
              aria-label="Kirim emote"
              onClick={() => setEmoteOpen((prev) => !prev)}
              className="pixel-btn font-pixel flex cursor-pointer items-center gap-1 bg-[#2a1d42]/92 px-2 py-1 text-[9px] text-[#ffe066]"
            >
              <span aria-hidden="true">💃</span>
              <span className="hidden sm:inline">EMOTE</span>
            </button>
            {emoteOpen && (
              <div className="absolute right-0 top-full z-30 mt-1.5">
                <EmotePickerPopup
                  open={emoteOpen}
                  ownedEmotes={profile.ownedEmotes ?? ['wave']}
                  isGameMaster={profile.isGameMaster}
                  compact
                  onSelect={handleTriggerEmote}
                  onClose={() => setEmoteOpen(false)}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Big Retro Countdown Overlay */}
      {countdownLabel && !isFinished && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <span className="font-pixel text-stroke-dark text-5xl sm:text-7xl text-[#ffd43b]">
            {countdownLabel}
          </span>
        </div>
      )}

      {/* Bottom tactile KIRI / KANAN controls */}
      {!isFinished && (
        <div className="pointer-events-auto fixed inset-x-0 bottom-0 z-10 flex items-end justify-center gap-4 sm:gap-8 p-3 pb-4 sm:p-5">
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              handleClimb('left');
            }}
            className="pixel-btn flex h-[58px] w-[132px] sm:h-[62px] sm:w-[152px] cursor-pointer items-center justify-center gap-2 bg-[#2d2240]/92 text-[#fff9e6] touch-manipulation select-none whitespace-nowrap shrink-0"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <path d="M16 4l-9 8 9 8V4Z" fill="#ffd43b" stroke="#0d0814" strokeWidth="1.8" />
            </svg>
            <span className="font-pixel text-[11px] sm:text-xs">KIRI</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => {
              e.preventDefault();
              handleClimb('right');
            }}
            className="pixel-btn flex h-[58px] w-[132px] sm:h-[62px] sm:w-[152px] cursor-pointer items-center justify-center gap-2 bg-[#2d2240]/92 text-[#fff9e6] touch-manipulation select-none whitespace-nowrap shrink-0"
          >
            <span className="font-pixel text-[11px] sm:text-xs">KANAN</span>
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
              <path d="M8 4l9 8-9 8V4Z" fill="#ffd43b" stroke="#0d0814" strokeWidth="1.8" />
            </svg>
          </button>
        </div>
      )}

      {/* Duel Winner / Result Modal with Trophy Delta */}
      {isFinished && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d0816]/82 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="pixel-panel flex w-full max-w-sm flex-col items-center gap-4 p-6 text-center">
            <h2
              className={`font-pixel text-xl tracking-wider ${
                didIWin ? 'text-[#ffd43b]' : 'text-[#ff6b6b]'
              }`}
            >
              {didIWin ? 'MENANG!' : 'KALAH'}
            </h2>
            <p className="text-sm font-semibold text-[#f8efd4]">
              {didIWin
                ? oppHeight < summit
                  ? `Lawan keluar — kamu menang Duel Kembar!`
                  : `Kamu menaklukkan puncak ${summit}m lebih dulu dari ${oppName}!`
                : `${oppName} memenangkan Duel Kembar.`}
            </p>
            {effectiveIsGuildWar ? (
              <div className="font-pixel border-2 border-[#d4a359] bg-[#2a1d10] px-3 py-2 text-[10px] text-[#ffd43b]">
                PERANG GUILD · +EXP CLAN
              </div>
            ) : (
              trophyDelta !== null && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <div
                    className={`font-pixel border-2 px-3 py-2 text-xs tabular-nums ${
                      trophyDelta >= 0
                        ? 'border-[#ffd43b] bg-[#36270e] text-[#ffd43b]'
                        : 'border-[#ff6b6b] bg-[#361116] text-[#ff8787]'
                    }`}
                  >
                    {trophyDelta >= 0 ? `+${trophyDelta} TROFI` : `${trophyDelta} TROFI`}
                  </div>
                  {didIWin && (
                    <div className="font-pixel border-2 border-[#b197fc] bg-[#2a1a45] px-3 py-2 text-xs tabular-nums text-[#e5dbff]">
                      +3 CRYSTAL
                    </div>
                  )}
                </div>
              )
            )}
            <div className="grid w-full grid-cols-2 gap-3 border-y-2 border-[#3b242e] py-3">
              <div>
                <div className="text-[10px] font-bold text-[#d4a359]">KAMU</div>
                <div className="font-pixel mt-1 text-base tabular-nums text-[#ffd43b]">
                  {myHeight}m
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-[#d4a359]">{oppName.toUpperCase()}</div>
                <div className="font-pixel mt-1 text-base tabular-nums text-[#ff8787]">
                  {oppHeight}m
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onLeave}
              className="pixel-btn font-pixel w-full cursor-pointer bg-[#d93829] py-3.5 text-xs text-[#fff9e6]"
            >
              {effectiveIsGuildWar ? 'KEMBALI KE PERANG GUILD' : 'KEMBALI KE UTAMA'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
