import React, { useEffect, useRef, useState } from 'react';
import { RetroAudioEngine } from '../game/audio';
import {
  attemptClimb,
  createInitialGameState,
  createSeededRng,
  generateNextSegment,
  tickComboTimer,
} from '../game/logic';
import {
  BIOME_PALETTES,
  drawBranch,
  drawDizzyStars,
  drawForestGround,
  drawGoldCoin,
  drawNinjaSprite,
  drawRetroBackground,
  drawSummitBanner,
  drawTrunkSegment,
} from '../game/sprites';
import { loadMuted } from '../game/storage';
import { CoreGameState, DUEL_STUN_SECONDS, Side, formatRaceTime } from '../game/types';
import {
  DuelPlayerData,
  DuelRoomData,
  declareDuelWinner,
  markDuelRoomPlaying,
  pushDuelPlayerState,
  subscribeDuelPlayers,
  subscribeDuelRoom,
} from '../services/gameCloudService';

interface DuelArenaProps {
  room: DuelRoomData;
  myUid: string;
  myName: string;
  onLeave: () => void;
}

const VIRTUAL_W = 480;
const VIRTUAL_H = 340;
const HALF_W = VIRTUAL_W / 2;
const SEG_H = 36;
const TRUNK_W = 30;
const PLAYER_OFFSET_X = 24;
const PLAYER_SCREEN_Y = 230;

export const DuelArena: React.FC<DuelArenaProps> = ({ room: initialRoom, myUid, myName, onLeave }) => {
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
  const [elapsedMs, setElapsedMs] = useState(0);

  // Live simulation refs (decoupled from React 60fps loop!)
  const roomRef = useRef<DuelRoomData>(initialRoom);
  const localRngRef = useRef<() => number>(createSeededRng(initialRoom.seed));
  const localStateRef = useRef<CoreGameState>(
    createInitialGameState('playing', localRngRef.current, 'duel', initialRoom.summitHeight)
  );
  const oppTreeRef = useRef((() => {
    const oppRng = createSeededRng(initialRoom.seed);
    const full = createInitialGameState('playing', oppRng, 'duel', initialRoom.summitHeight);
    let nextId = full.nextSegmentId;
    while (full.segments[full.segments.length - 1].index < initialRoom.summitHeight + 16) {
      const last = full.segments[full.segments.length - 1];
      full.segments.push(
        generateNextSegment(nextId++, last.index + 1, last.branch, oppRng, initialRoom.summitHeight, 'duel')
      );
    }
    full.nextSegmentId = nextId;
    return full;
  })());
  const oppDataRef = useRef<{ height: number; side: Side; stunUntilMs: number; name: string }>({
    height: 0,
    side: 'left',
    stunUntilMs: 0,
    name: oppName,
  });

  const lastSyncRef = useRef(0);
  const shakeRef = useRef(0);
  const scrollMyRef = useRef(0);
  const scrollOppRef = useRef(0);
  const myVisualXRef = useRef(-PLAYER_OFFSET_X);
  const oppVisualXRef = useRef(-PLAYER_OFFSET_X);
  const lastCountdownRef = useRef('');

  useEffect(() => {
    audioRef.current = new RetroAudioEngine(loadMuted());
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
          oppDataRef.current = {
            height: p.height,
            side: p.side,
            stunUntilMs: p.stunUntilMs,
            name: p.name,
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
          window.setTimeout(() => setCountdownLabel(''), 550);
        }
      } else if (r.status === 'playing' && countdownLabel === 'GAS!') {
        // let timeout clear
      }
    }, 100);
    return () => window.clearInterval(interval);
  }, [countdownLabel]);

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
    });
  };

  const handleClimb = (side: Side) => {
    const r = roomRef.current;
    if (r.status !== 'playing' && !(r.status === 'countdown' && r.startedAtMs && Date.now() >= r.startedAtMs)) {
      return;
    }
    const st = localStateRef.current;
    if (st.phase !== 'playing' || st.stunRemaining > 0) return;

    const result = attemptClimb(st, side, localRngRef.current);
    if (result.stunned) {
      localStateRef.current = result.nextState;
      shakeRef.current = 1.0;
      setIsStunned(true);
      audioRef.current?.playStun();
      syncMyState(true);
      return;
    }

    if (result.nextState === st) return;

    localStateRef.current = result.nextState;
    setMyHeight(result.nextState.height);
    audioRef.current?.playClimb(result.nextState.comboCount, st.playerSide !== side);
    shakeRef.current = Math.min(1, shakeRef.current + 0.14);

    if (result.reachedSummit) {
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

  // 60fps split-screen Canvas2D renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const off = document.createElement('canvas');
    off.width = VIRTUAL_W;
    off.height = VIRTUAL_H;
    const octx = off.getContext('2d', { alpha: false });
    if (!octx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let time = 0;
    let uiTimer = 0;

    const drawLane = (
      xOffset: number,
      state: CoreGameState,
      scrollPx: number,
      playerX: number,
      playerSide: Side,
      stunActive: boolean,
      stunRatio: number,
      isMe: boolean
    ) => {
      const palette = BIOME_PALETTES[state.biome];
      const cx = HALF_W / 2;

      octx.save();
      octx.beginPath();
      octx.rect(xOffset, 0, HALF_W, VIRTUAL_H);
      octx.clip();
      octx.translate(xOffset, 0);

      if (isMe && shakeRef.current > 0.05) {
        const mag = shakeRef.current * shakeRef.current * 5;
        octx.translate(Math.round((Math.random() * 2 - 1) * mag), Math.round((Math.random() * 2 - 1) * mag));
      }

      drawRetroBackground(octx, HALF_W, VIRTUAL_H, scrollPx, time, palette, state.biome, -10);

      // Trunk
      for (const seg of state.segments) {
        const segY = Math.round(PLAYER_SCREEN_Y - (seg.index * SEG_H - scrollPx) - SEG_H / 2);
        if (segY > VIRTUAL_H + SEG_H || segY < -SEG_H * 2) continue;
        drawTrunkSegment(octx, cx, segY, TRUNK_W, SEG_H, seg.barkVariant, palette, seg.index);
      }

      const baseY = Math.round(PLAYER_SCREEN_Y + scrollPx + SEG_H / 2);
      drawForestGround(octx, HALF_W, VIRTUAL_H, cx, baseY, TRUNK_W, palette, time);

      // Branches & coins
      for (const seg of state.segments) {
        const segY = Math.round(PLAYER_SCREEN_Y - (seg.index * SEG_H - scrollPx) - SEG_H / 2);
        if (segY > VIRTUAL_H + SEG_H || segY < -SEG_H * 2) continue;

        if (seg.branch !== 'none') {
          const isDanger = isMe && seg.index === state.playerIndex + 1;
          drawBranch(octx, cx, segY, TRUNK_W, SEG_H, seg.branch, seg.branchStyle, palette, time, isDanger ? 1 : 0);
        }
        if (seg.coin) {
          const coinX = cx + (seg.coin === 'left' ? -PLAYER_OFFSET_X - 2 : PLAYER_OFFSET_X + 2);
          drawGoldCoin(octx, coinX, segY + SEG_H * 0.52, time);
        }
      }

      // Summit finish torii banner!
      const targetH = roomRef.current.summitHeight;
      const summitY = Math.round(PLAYER_SCREEN_Y - (targetH * SEG_H - scrollPx) - 6);
      if (summitY > -40 && summitY < VIRTUAL_H + 40) {
        drawSummitBanner(octx, cx, summitY);
      }

      // Ninja sprite
      const nx = cx + playerX;
      const ny = PLAYER_SCREEN_Y + (stunActive ? Math.round(Math.sin(time * 28) * 1.5) : 0);
      drawNinjaSprite(octx, nx, ny, playerSide, 0.96, 0.96, 0, stunActive ? 'ko' : 'cling', false, time);

      // Spinning pixel dizzy stars above head during 1-second stun!
      if (stunActive) {
        drawDizzyStars(octx, nx, ny - 18, time);
        // Compact stun countdown bar below ninja
        octx.fillStyle = '#120b1c';
        octx.fillRect(Math.round(nx - 14), Math.round(ny + 18), 28, 5);
        octx.fillStyle = '#ffd43b';
        octx.fillRect(Math.round(nx - 13), Math.round(ny + 19), Math.round(26 * stunRatio), 3);
      }

      octx.restore();
    };

    const renderLoop = (now: number) => {
      const dt = Math.min(Math.max((now - lastTs) / 1000, 0), 0.05);
      lastTs = now;
      time += dt;
      shakeRef.current = Math.max(0, shakeRef.current - dt * 3);

      // Update local state timer & stun countdown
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

      // Opponent deterministic tree is already pre-built from the exact same seed!
      const opp = oppDataRef.current;
      const oppTree = oppTreeRef.current;

      // Smooth interpolation
      const myTargetScroll = localStateRef.current.height * SEG_H;
      scrollMyRef.current += (myTargetScroll - scrollMyRef.current) * Math.min(1, dt * 18);
      const oppTargetScroll = opp.height * SEG_H;
      scrollOppRef.current += (oppTargetScroll - scrollOppRef.current) * Math.min(1, dt * 14);

      const myTargetX = localStateRef.current.playerSide === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X;
      myVisualXRef.current += (myTargetX - myVisualXRef.current) * Math.min(1, dt * 22);
      const oppTargetX = opp.side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X;
      oppVisualXRef.current += (oppTargetX - oppVisualXRef.current) * Math.min(1, dt * 18);

      const myStun = localStateRef.current.stunRemaining;
      const oppStunMsLeft = Math.max(0, opp.stunUntilMs - Date.now());

      // Draw left half (ME) & right half (OPPONENT)
      drawLane(
        0,
        localStateRef.current,
        scrollMyRef.current,
        myVisualXRef.current,
        localStateRef.current.playerSide,
        myStun > 0,
        Math.min(1, myStun / DUEL_STUN_SECONDS),
        true
      );
      drawLane(
        HALF_W,
        {
          ...oppTree,
          playerIndex: opp.height,
          height: opp.height,
          biome: opp.height >= 120 ? 'crimson' : opp.height >= 50 ? 'moonlit' : 'dusk',
        },
        scrollOppRef.current,
        oppVisualXRef.current,
        opp.side,
        oppStunMsLeft > 0,
        Math.min(1, oppStunMsLeft / 1000),
        false
      );

      // Center crisp golden split-screen divider
      octx.fillStyle = '#0d0814';
      octx.fillRect(HALF_W - 3, 0, 6, VIRTUAL_H);
      octx.fillStyle = '#d4a359';
      octx.fillRect(HALF_W - 1, 0, 2, VIRTUAL_H);

      // Blit sharp nearest-neighbor to display canvas (capped to CSS pixels for smooth 60fps on phones)
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w > 0 && h > 0) {
        const targetW = Math.min(w, 960);
        const targetH = Math.min(h, Math.round((h / w) * targetW));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off, 0, 0, VIRTUAL_W, VIRTUAL_H, 0, 0, targetW, targetH);
      }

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
    <div className="relative h-dvh w-screen overflow-hidden bg-[#161124]">
      <canvas ref={canvasRef} className="pixel-canvas block h-full w-full" />
      <div className="scanline-overlay pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Top Split-Screen Duel HUD */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 grid grid-cols-2 gap-3 p-3 sm:p-4">
        {/* Left: Me */}
        <div className="flex flex-col gap-1 pr-2">
          <div className="flex items-baseline justify-between">
            <span className="text-stroke-sm truncate text-xs sm:text-sm font-bold text-[#ffd43b]">
              {myName} (KAMU)
            </span>
            <span className="font-pixel text-stroke-dark tabular-nums text-sm sm:text-lg text-[#fff9e6]">
              {myHeight}/{summit}m
            </span>
          </div>
          <div className="h-3 w-full border-2 border-[#0d0814] bg-[#1a1026]">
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

        {/* Right: Opponent */}
        <div className="flex flex-col gap-1 pl-2">
          <div className="flex items-baseline justify-between">
            <span className="font-pixel text-stroke-dark tabular-nums text-sm sm:text-lg text-[#fff9e6]">
              {oppHeight}/{summit}m
            </span>
            <span className="text-stroke-sm truncate text-xs sm:text-sm font-bold text-[#ff8787]">
              {oppName}
            </span>
          </div>
          <div className="h-3 w-full border-2 border-[#0d0814] bg-[#1a1026]">
            <div
              className="h-full w-full origin-right bg-[#ff6b6b]"
              style={{ transform: `scaleX(${oppPct / 100})` }}
            />
          </div>
        </div>
      </div>

      {/* Center room timer & exit button */}
      <div className="pointer-events-auto fixed left-1/2 top-14 sm:top-4 z-20 flex -translate-x-1/2 items-center gap-2">
        <div className="font-pixel text-stroke-sm bg-[#181124]/85 border-2 border-[#d4a359] px-2.5 py-1 text-[10px] tabular-nums text-[#fff9e6]">
          {formatRaceTime(elapsedMs)}
        </div>
        <button
          type="button"
          onClick={onLeave}
          className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-2.5 py-1 text-[9px] text-[#f8efd4]"
        >
          KELUAR
        </button>
      </div>

      {/* Big Retro Countdown Overlay */}
      {countdownLabel && !isFinished && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
          <span className="font-pixel text-stroke-dark text-5xl sm:text-7xl text-[#ffd43b]">
            {countdownLabel}
          </span>
        </div>
      )}

      {/* Bottom tactile KIRI / KANAN controls — comfortable centered thumb grip in split-screen */}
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

      {/* Duel Winner / Result Modal */}
      {isFinished && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d0816]/80 p-4"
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
                ? `Kamu menaklukkan puncak ${summit}m lebih dulu dari ${oppName}!`
                : `${oppName} mencapai puncak ${summit}m lebih dulu.`}
            </p>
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
              KEMBALI KE LOBI
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
