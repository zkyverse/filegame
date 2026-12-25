import { RetroAudioEngine } from './audio';
import {
  attemptClimb,
  createInitialGameState,
  getDifficultyParams,
  qualifiesForLeaderboard,
  tickComboTimer,
} from './logic';
import { EmoteId, getEmoteDef } from './emotes';
import type { SeasonalThemeId } from './events';
import { NinjaSkinId, getNinjaSkin } from './skins';
import {
  BIOME_PALETTES,
  drawBranch,
  drawDizzyStars,
  drawEmoteOverlay,
  drawForestGround,
  drawGoldCoin,
  drawNinjaSprite,
  drawPixelArrow,
  drawRetroBackground,
  drawSeasonalAtmosphere,
  drawSeasonalPickup,
  drawSoulAtmosphere,
  drawSoulPickup,
  drawSummitBanner,
  drawTimeBonusPickup,
  drawTrunkSegment,
} from './sprites';
import { loadMuted, saveMuted } from './storage';
import {
  CoreGameState,
  GameMode,
  GamePhase,
  HudSnapshot,
  LeaderboardEntry,
  RUSH_TIME_BONUS_SECONDS,
  RunSummary,
  Side,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  gravity: number;
  color: string;
}

interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ScarfNode {
  x: number;
  y: number;
}

interface AmbientPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

interface Afterimage {
  active: boolean;
  x: number;
  y: number;
  side: Side;
  life: number;
}

const MAX_PARTICLES = 120;
const MAX_FLOATING_TEXT = 16;
const MAX_AFTERIMAGES = 12;
const AMBIENT_PETALS = 26;
const SCARF_NODES = 7;

// Virtual pixel resolution height (scales sharply to viewport while preserving crisp retro pixel aesthetic)
const VIRTUAL_H = 360;
const SEG_H = 38;
const TRUNK_W = 36;
const PLAYER_OFFSET_X = 29; // distance from trunk center to ninja center while climbing
const LOBBY_OFFSET_X = 36; // clear standing spot on the grass beside the tree trunk in lobby
const PLAYER_SCREEN_Y = 236; // vertical anchor of player in virtual space

export class KageClimbEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private offscreen: HTMLCanvasElement;
  private offCtx: CanvasRenderingContext2D;
  private audio: RetroAudioEngine;

  private rafId: number | null = null;
  private lastTs = 0;
  private resizeObserver: ResizeObserver | null = null;

  private virtualW = 640;
  private virtualH = VIRTUAL_H;
  private animTime = 0;

  private state: CoreGameState;
  private bestScore = 0;
  private leaderboardEntries: LeaderboardEntry[] = [];
  private suspended = false;
  private skinId: NinjaSkinId = 'default';
  private coinMultiplier: number = 1;
  private snowActive = false;
  private soulActive = false;
  private seasonalTheme: SeasonalThemeId = 'none';
  private activeEmote: { id: EmoteId; remaining: number; duration: number } | null = null;
  private runSummary: RunSummary | null = null;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private lastHudPush = 0;

  // Input buffer for crisp responsive climbing
  private inputQueue: Side[] = [];
  private climbCooldown = 0;
  private heldKeys = new Set<string>();

  // Smooth visual & game-feel state
  private scrollY = 0; // visual camera index * SEG_H
  private playerVisualX = -LOBBY_OFFSET_X;
  private playerJumpArc = 0; // 0..1 hop progress
  private playerJumpFromX = -LOBBY_OFFSET_X;
  private playerJumpTargetX = -LOBBY_OFFSET_X;
  private squashX = 1;
  private squashY = 1;
  private hitstopTimer = 0;
  private hitFlashTimer = 0;
  private shakeTrauma = 0;

  // KO tumble animation
  private koBeatTimer = 0; // 0.55s beat before showing Game Over modal
  private pendingGameOverModal = false;
  private koVx = 0;
  private koVy = 0;
  private koOffsetX = 0;
  private koOffsetY = 0;
  private koRot = 0;

  // Pooled zero-GC particles & visual trails
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private afterimages: Afterimage[] = [];
  private ambientPetals: AmbientPetal[] = [];
  private scarf: ScarfNode[] = [];

  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleBlurBound: () => void;
  private handleVisibilityBound: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    initialLeaderboard: LeaderboardEntry[]
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;

    this.offscreen = document.createElement('canvas');
    const offCtx = this.offscreen.getContext('2d', { alpha: false });
    if (!offCtx) throw new Error('Offscreen canvas 2D context unavailable');
    this.offCtx = offCtx;

    this.audio = new RetroAudioEngine(loadMuted());
    this.onHudUpdate = onHudUpdate;
    this.state = createInitialGameState('title');
    this.setLeaderboard(initialLeaderboard);
    this.initPools();
    this.resetScarf();
    this.syncBodyState('title');

    this.handleKeyDownBound = this.handleKeyDown.bind(this);
    this.handleKeyUpBound = this.handleKeyUp.bind(this);
    this.handleBlurBound = this.clearHeldInputs.bind(this);
    this.handleVisibilityBound = this.clearHeldInputs.bind(this);

    window.addEventListener('keydown', this.handleKeyDownBound, { passive: false });
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    document.addEventListener('visibilitychange', this.handleVisibilityBound);

    this.updateCanvasSize();
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
      if (this.canvas.parentElement) {
        this.resizeObserver.observe(this.canvas.parentElement);
      }
    }

    this.pushHudSnapshot(true);
    this.startLoop();
  }

  private initPools(): void {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      life: 0,
      maxLife: 0.4,
      gravity: 160,
      color: '#fff',
    }));

    this.floatingTexts = Array.from({ length: MAX_FLOATING_TEXT }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -30,
      text: '',
      color: '#ffe066',
      life: 0,
      maxLife: 0.65,
    }));

    this.afterimages = Array.from({ length: MAX_AFTERIMAGES }, () => ({
      active: false,
      x: 0,
      y: 0,
      side: 'left' as Side,
      life: 0,
    }));

    this.ambientPetals = Array.from({ length: AMBIENT_PETALS }, () => ({
      x: Math.random() * 640,
      y: Math.random() * VIRTUAL_H,
      vx: 14 + Math.random() * 20,
      vy: 10 + Math.random() * 14,
      size: Math.random() > 0.55 ? 3 : 2,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  private resetScarf(): void {
    const cx = this.virtualW / 2 + this.playerVisualX;
    this.scarf = Array.from({ length: SCARF_NODES }, (_, i) => ({
      x: cx - i * 4,
      y: PLAYER_SCREEN_Y - 4 + i,
    }));
  }

  private syncBodyState(phase: GamePhase): void {
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.state = phase;
    }
  }

  public setLeaderboard(entries: LeaderboardEntry[]): void {
    this.leaderboardEntries = entries;
    this.bestScore = entries.length > 0 ? entries[0].score : 0;
    this.pushHudSnapshot(true);
  }

  public setSkin(skinId: NinjaSkinId): void {
    this.skinId = skinId;
  }

  public setEventState(opts: {
    coinMultiplier: number;
    snowActive: boolean;
    soulActive?: boolean;
    seasonalTheme?: SeasonalThemeId;
  }): void {
    this.coinMultiplier = opts.coinMultiplier;
    this.snowActive = opts.snowActive;
    this.soulActive = Boolean(opts.soulActive);
    this.seasonalTheme = opts.seasonalTheme ?? (opts.snowActive ? 'snow' : 'none');
  }

  public triggerEmote(emoteId: EmoteId): void {
    const def = getEmoteDef(emoteId);
    this.activeEmote = { id: emoteId, remaining: def.durationSec, duration: def.durationSec };
    this.audio.playEmoteSound(emoteId);
  }

  public setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (suspended) {
      this.clearHeldInputs();
      this.inputQueue = [];
    } else {
      this.lastTs = performance.now();
      this.updateCanvasSize();
      this.pushHudSnapshot(true);
    }
  }

  public updateCanvasSize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    if (width <= 0 || height <= 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));

    // Calculate virtual width preserving crisp square pixels across any aspect ratio
    const aspect = width / height;
    this.virtualH = VIRTUAL_H;
    this.virtualW = Math.max(220, Math.min(720, Math.round(VIRTUAL_H * aspect)));

    this.offscreen.width = this.virtualW;
    this.offscreen.height = this.virtualH;
    this.offCtx.imageSmoothingEnabled = false;
    this.ctx.imageSmoothingEnabled = false;
  }

  public startGame(fromUserGesture = true, mode: GameMode = this.state.mode): void {
    if (fromUserGesture) {
      this.audio.unlock();
      this.audio.playUiBlip(true);
    }
    this.clearHeldInputs();
    this.inputQueue = [];
    this.climbCooldown = 0;

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    this.state = createInitialGameState(
      'playing',
      Math.random,
      mode,
      undefined,
      this.coinMultiplier,
      this.snowActive,
      this.soulActive
    );
    this.runSummary = null;
    this.pendingGameOverModal = false;
    this.koBeatTimer = 0;
    this.koOffsetX = 0;
    this.koOffsetY = 0;
    this.koRot = 0;
    this.scrollY = 0;
    this.playerVisualX = -PLAYER_OFFSET_X;
    this.playerJumpFromX = -PLAYER_OFFSET_X;
    this.playerJumpTargetX = -PLAYER_OFFSET_X;
    this.playerJumpArc = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.hitstopTimer = 0;
    this.hitFlashTimer = 0;
    this.shakeTrauma = 0;

    for (const p of this.particles) p.active = false;
    for (const f of this.floatingTexts) f.active = false;
    for (const a of this.afterimages) a.active = false;
    this.resetScarf();

    this.syncBodyState('playing');
    this.pushHudSnapshot(true);
  }

  public goToTitle(): void {
    this.audio.playUiBlip(false);
    this.clearHeldInputs();
    this.inputQueue = [];
    this.state = createInitialGameState('title');
    this.runSummary = null;
    this.pendingGameOverModal = false;
    this.scrollY = 0;
    this.playerVisualX = -LOBBY_OFFSET_X;
    this.playerJumpFromX = -LOBBY_OFFSET_X;
    this.playerJumpTargetX = -LOBBY_OFFSET_X;
    this.koOffsetX = 0;
    this.koOffsetY = 0;
    this.koRot = 0;
    this.resetScarf();
    this.syncBodyState('title');
    this.pushHudSnapshot(true);
  }

  public togglePause(): void {
    if (this.state.phase === 'playing') {
      this.audio.playUiBlip(false);
      this.clearHeldInputs();
      this.state = { ...this.state, phase: 'paused' };
      this.syncBodyState('paused');
      this.pushHudSnapshot(true);
    } else if (this.state.phase === 'paused') {
      this.audio.playUiBlip(true);
      this.clearHeldInputs();
      this.state = { ...this.state, phase: 'playing' };
      this.syncBodyState('playing');
      this.pushHudSnapshot(true);
    }
  }

  public toggleMute(): void {
    const muted = this.audio.toggleMute();
    saveMuted(muted);
    this.pushHudSnapshot(true);
  }

  public triggerClimb(side: Side): void {
    if (this.state.phase !== 'playing' || this.pendingGameOverModal) return;
    if (this.inputQueue.length < 2) {
      this.inputQueue.push(side);
    }
  }

  private clearHeldInputs(): void {
    this.heldKeys.clear();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    // Allow normal typing when user is entering their ninja name in leaderboard input
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
      return;
    }

    const code = e.code;

    if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Space') {
      e.preventDefault();
    }

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.state.phase === 'playing' || this.state.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && !e.repeat) {
      if (this.state.phase === 'playing' || this.state.phase === 'paused' || this.state.phase === 'gameover') {
        this.startGame();
      }
      return;
    }

    if (this.state.phase === 'title') {
      if ((code === 'Enter' || code === 'Space') && !e.repeat) {
        this.startGame();
      }
      return;
    }

    if (this.state.phase === 'playing' && !e.repeat) {
      this.heldKeys.add(code);
      if (code === 'ArrowLeft' || code === 'KeyA') {
        this.triggerClimb('left');
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.triggerClimb('right');
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.heldKeys.delete(e.code);
  }

  private processClimbInput(side: Side): void {
    const prevSide = this.state.playerSide;
    const result = attemptClimb(
      this.state,
      side,
      Math.random,
      this.coinMultiplier,
      this.snowActive,
      this.soulActive
    );
    const crossedTrunk = prevSide !== side;

    if (result.hitBranch) {
      this.state = result.nextState;
      this.hitstopTimer = 0.068;
      this.hitFlashTimer = 0.085;
      this.shakeTrauma = 1.0;
      this.pendingGameOverModal = true;
      this.koBeatTimer = 0.56;
      this.koOffsetX = 0;
      this.koOffsetY = 0;
      this.koVx = side === 'left' ? -88 : 88;
      this.koVy = -145;
      this.koRot = 0;

      const hitX = this.virtualW / 2 + (side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X);
      const hitY = PLAYER_SCREEN_Y - SEG_H + 8;
      this.spawnBurst(hitX, hitY, 22, ['#7a4d32', '#3d2217', '#6ba353', '#ff6b6b', '#ffe58f'], 155);
      this.audio.playHitBranch();
      this.pushHudSnapshot(true);
      return;
    }

    if (result.nextState === this.state) return;

    // Spawn golden/cyan afterimage trail when jumping across or in high combo
    if (crossedTrunk || result.nextState.comboMultiplier >= 2) {
      this.spawnAfterimage(this.virtualW / 2 + this.playerVisualX, PLAYER_SCREEN_Y, prevSide);
    }

    this.state = result.nextState;
    this.climbCooldown = 0.032; // ultra-snappy buffer rate

    this.playerJumpFromX = this.playerVisualX;
    this.playerJumpTargetX = side === 'left' ? -PLAYER_OFFSET_X : PLAYER_OFFSET_X;
    this.playerJumpArc = 1;

    // Weight-scaled squash-and-stretch on climb hop
    this.squashX = crossedTrunk ? 0.78 : 0.85;
    this.squashY = crossedTrunk ? 1.24 : 1.18;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.14);

    // Bark/leaf dust puff at takeoff point
    const dustX = this.virtualW / 2 + (side === 'left' ? -TRUNK_W / 2 - 2 : TRUNK_W / 2 + 2);
    const palette = BIOME_PALETTES[this.state.biome];
    this.spawnBurst(dustX, PLAYER_SCREEN_Y + 8, 5, [palette.barkHighlight, palette.leafLight, '#f8efd4'], 65);

    this.audio.playClimb(this.state.comboCount, crossedTrunk);

    if (result.collectedCoin) {
      const cx = this.virtualW / 2 + this.playerJumpTargetX;
      this.spawnBurst(cx, PLAYER_SCREEN_Y - 10, 12, ['#ffd43b', '#fff9db', '#f59f00'], 110);
      this.spawnFloatingText(cx, PLAYER_SCREEN_Y - 18, '+5', '#ffe066');
      this.audio.playCoin();
    }

    if (result.collectedSnowflake) {
      const cx = this.virtualW / 2 + this.playerJumpTargetX;
      this.spawnBurst(cx, PLAYER_SCREEN_Y - 10, 12, ['#d0ebff', '#74c0fc', '#ffffff'], 105);
      this.spawnFloatingText(cx, PLAYER_SCREEN_Y - 22, '❄+1', '#a5d8ff');
      this.audio.playCoin();
    }

    if (result.collectedSoul) {
      const cx = this.virtualW / 2 + this.playerJumpTargetX;
      this.spawnBurst(cx, PLAYER_SCREEN_Y - 10, 14, ['#66d9e8', '#c084fc', '#e3fafc'], 115);
      this.spawnFloatingText(cx, PLAYER_SCREEN_Y - 24, 'SOUL+1', '#99e9f2');
      this.audio.playCoin();
    }

    if (result.collectedTimeBonus) {
      const cx = this.virtualW / 2 + this.playerJumpTargetX;
      this.spawnBurst(cx, PLAYER_SCREEN_Y - 12, 16, ['#38d9a9', '#96f2d7', '#ffd43b', '#e6fcf5'], 125);
      this.spawnFloatingText(cx, PLAYER_SCREEN_Y - 22, `+${RUSH_TIME_BONUS_SECONDS}d`, '#63e6be');
      this.audio.playCoin();
    }

    if (result.leveledUpCombo) {
      const cx = this.virtualW / 2 + this.playerJumpTargetX;
      this.spawnFloatingText(cx, PLAYER_SCREEN_Y - 30, `x${this.state.comboMultiplier}!`, '#ff922b');
      this.audio.playComboUp(this.state.comboMultiplier);
    }

    if (result.biomeChanged) {
      this.audio.playBiomeShift();
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
    }

    if (result.reachedSummit) {
      this.audio.playVictory();
      this.spawnBurst(this.virtualW / 2, PLAYER_SCREEN_Y - 16, 28, ['#ffd43b', '#fff9db', '#ff6b6b', '#51cf66'], 160);
      this.runSummary = {
        mode: this.state.mode,
        outcome: 'victory',
        score: this.state.score,
        height: this.state.height,
        targetHeight: this.state.targetHeight,
        timeMs: Math.round(this.state.timeElapsed * 1000),
        timeRemainingMs: Math.round(this.state.timeRemaining * 1000),
        timedOut: false,
        bestCombo: this.state.bestCombo,
        coins: this.state.coins,
        snowflakes: this.state.snowflakes,
        souls: this.state.souls,
        hitsTaken: this.state.hitsTaken,
        biome: this.state.biome,
        hitSide: null,
        isNewBest: true,
        qualifiesForBoard: true,
      };
      this.syncBodyState('gameover');
    }

    this.pushHudSnapshot(true);
  }

  private spawnBurst(x: number, y: number, count: number, colors: string[], speed: number): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        const angle = Math.random() * Math.PI * 2;
        const mag = speed * (0.35 + Math.random() * 0.75);
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * mag;
        p.vy = Math.sin(angle) * mag - 45;
        p.size = Math.random() > 0.5 ? 3 : 2;
        p.life = 0;
        p.maxLife = 0.28 + Math.random() * 0.3;
        p.gravity = 240;
        p.color = colors[spawned % colors.length];
        spawned++;
      }
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    for (const ft of this.floatingTexts) {
      if (!ft.active) {
        ft.active = true;
        ft.x = x;
        ft.y = y;
        ft.vy = -38;
        ft.text = text;
        ft.color = color;
        ft.life = 0;
        ft.maxLife = 0.65;
        return;
      }
    }
  }

  private spawnAfterimage(x: number, y: number, side: Side): void {
    for (const img of this.afterimages) {
      if (!img.active) {
        img.active = true;
        img.x = x;
        img.y = y;
        img.side = side;
        img.life = 0.2;
        return;
      }
    }
  }

  private finalizeGameOver(): void {
    this.pendingGameOverModal = false;
    const finalScore = this.state.score;
    const isNewBest = finalScore > this.bestScore && finalScore > 0;
    const qualifiesForBoard = qualifiesForLeaderboard(this.leaderboardEntries, finalScore);

    this.runSummary = {
      mode: this.state.mode,
      outcome: 'gameover',
      score: finalScore,
      height: this.state.height,
      targetHeight: this.state.targetHeight,
      timeMs: Math.round(this.state.timeElapsed * 1000),
      timeRemainingMs: Math.round(this.state.timeRemaining * 1000),
      timedOut: this.state.timedOut,
      bestCombo: this.state.bestCombo,
      coins: this.state.coins,
      snowflakes: this.state.snowflakes,
      souls: this.state.souls,
      hitsTaken: this.state.hitsTaken,
      biome: this.state.biome,
      hitSide: this.state.hitBranchSide,
      isNewBest,
      qualifiesForBoard,
    };

    this.syncBodyState('gameover');
    this.pushHudSnapshot(true);
  }

  private startLoop(): void {
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      if (!this.suspended) {
        this.update(dt);
        this.render();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number): void {
    // Camera shake & flash always tick smoothly even during hitstop
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.8);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);

    if (this.state.phase === 'paused') {
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.animTime += dt;

    if (this.activeEmote) {
      this.activeEmote.remaining -= dt;
      if (this.activeEmote.remaining <= 0) {
        this.activeEmote = null;
      }
    }

    // Gentle ambient wind/petals always drift for live atmospheric world
    const diff = getDifficultyParams(this.state.height);
    for (const petal of this.ambientPetals) {
      petal.x += (petal.vx * diff.windStrength + Math.sin(this.animTime * 2 + petal.phase) * 8) * dt;
      petal.y += petal.vy * dt;
      if (petal.x > this.virtualW + 10) petal.x = -8;
      if (petal.y > this.virtualH + 10) {
        petal.y = -6;
        petal.x = Math.random() * this.virtualW;
      }
    }

    // Consume buffered climb inputs during playing
    if (this.state.phase === 'playing' && !this.pendingGameOverModal) {
      if (this.climbCooldown > 0) this.climbCooldown = Math.max(0, this.climbCooldown - dt);
      if (this.climbCooldown <= 0 && this.inputQueue.length > 0) {
        const nextSide = this.inputQueue.shift()!;
        this.processClimbInput(nextSide);
      }

      // Tick combo gauge & Kilat Puncak countdown
      const prevCombo = this.state.comboCount;
      const prevPhase = this.state.phase;
      this.state = tickComboTimer(this.state, dt);
      if (prevPhase === 'playing' && this.state.phase === 'gameover' && this.state.timedOut) {
        this.audio.playHitBranch();
        this.shakeTrauma = 0.85;
        this.finalizeGameOver();
      } else if (this.state.comboCount === 0 && prevCombo > 0) {
        this.pushHudSnapshot(true);
      } else if (this.state.comboTimer > 0 || (this.state.mode === 'rush' && this.state.height > 0)) {
        this.pushHudSnapshot(false);
      }
    }

    // KO tumble beat before presenting Game Over modal
    if (this.pendingGameOverModal) {
      this.koVy += 520 * dt;
      this.koOffsetX += this.koVx * dt;
      this.koOffsetY += this.koVy * dt;
      this.koRot += (this.state.hitBranchSide === 'left' ? -8 : 8) * dt;
      this.koBeatTimer -= dt;
      if (this.koBeatTimer <= 0) {
        this.finalizeGameOver();
      }
    }

    // Smooth camera follow (gentle parallax drift on Title Screen!)
    const targetScrollY = this.state.playerIndex * SEG_H;
    this.scrollY += (targetScrollY - this.scrollY) * Math.min(1, dt * 18);

    // Smooth horizontal leap arc
    if (this.playerJumpArc > 0) {
      this.playerJumpArc = Math.max(0, this.playerJumpArc - dt * 11);
      const t = 1 - this.playerJumpArc;
      const eased = 1 - (1 - t) * (1 - t);
      this.playerVisualX = this.playerJumpFromX + (this.playerJumpTargetX - this.playerJumpFromX) * eased;
    } else {
      this.playerVisualX += (this.playerJumpTargetX - this.playerVisualX) * Math.min(1, dt * 22);
    }

    // Damped squash & stretch back to (1, 1)
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 16);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 16);

    // Update physics scarf trail
    const ninjaWorldX = this.virtualW / 2 + this.playerVisualX + this.koOffsetX;
    const ninjaWorldY = PLAYER_SCREEN_Y - Math.sin(this.playerJumpArc * Math.PI) * 7 + this.koOffsetY;
    const scarfDir = this.state.playerSide === 'left' ? -1 : 1;

    if (this.scarf.length > 0) {
      this.scarf[0].x = ninjaWorldX + scarfDir * 5;
      this.scarf[0].y = ninjaWorldY - 6;

      for (let i = 1; i < this.scarf.length; i++) {
        const prev = this.scarf[i - 1];
        const curr = this.scarf[i];
        const windX = (scarfDir * 18 + Math.sin(this.animTime * 9 + i * 0.9) * 16) * dt * (1 + diff.windStrength * 0.25);
        const windY = (14 + Math.cos(this.animTime * 7 + i * 0.8) * 10) * dt;
        curr.x += (prev.x - curr.x) * Math.min(1, dt * 22) + windX * 0.35;
        curr.y += (prev.y - curr.y) * Math.min(1, dt * 22) + windY * 0.35;

        // Keep scarf node spacing taut
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 4.2 && dist > 0.001) {
          curr.x = prev.x + (dx / dist) * 4.2;
          curr.y = prev.y + (dy / dist) * 4.2;
        }
      }
    }

    // Update pooled particles
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Update pooled floating text
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      ft.life += dt;
      if (ft.life >= ft.maxLife) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
    }

    // Update pooled afterimages
    for (const img of this.afterimages) {
      if (!img.active) continue;
      img.life -= dt;
      if (img.life <= 0) img.active = false;
    }
  }

  private render(): void {
    const octx = this.offCtx;
    const w = this.virtualW;
    const h = this.virtualH;
    const palette = BIOME_PALETTES[this.state.biome];
    const centerX = Math.round(w / 2);

    // Subtle decaying trauma shake
    const shakeMag = this.shakeTrauma * this.shakeTrauma * 6;
    const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

    octx.save();
    octx.translate(Math.round(shakeX), Math.round(shakeY));

    // 1. Atmospheric retro sky, moon, pagoda, and bamboo parallax
    const titlePan = this.state.phase === 'title' ? this.animTime * 10 : 0;
    const moonOffsetY = this.state.phase === 'title' ? 14 : -10;
    drawRetroBackground(octx, w, h, this.scrollY + titlePan, this.animTime, palette, this.state.biome, moonOffsetY);

    // 2. Ambient falling petals / embers behind trunk
    for (let i = 0; i < AMBIENT_PETALS; i += 2) {
      const p = this.ambientPetals[i];
      octx.fillStyle = palette.petal;
      octx.fillRect(Math.round(p.x), Math.round(p.y), p.size, Math.max(1, p.size - 1));
    }

    // 3. Draw tree trunk segments
    for (const seg of this.state.segments) {
      const segY = Math.round(PLAYER_SCREEN_Y - (seg.index * SEG_H - this.scrollY) - SEG_H / 2);
      if (segY > h + SEG_H || segY < -SEG_H * 2) continue;

      drawTrunkSegment(octx, centerX, segY, TRUNK_W, SEG_H, seg.barkVariant, palette, seg.index);
    }

    // Full-width lush forest floor, roots, stone lantern & mini torii
    const baseScreenY = Math.round(PLAYER_SCREEN_Y + this.scrollY + SEG_H / 2);
    drawForestGround(octx, w, h, centerX, baseScreenY, TRUNK_W, palette, this.animTime);

    // 4. Draw branches & gold shuriken coins
    for (const seg of this.state.segments) {
      const segY = Math.round(PLAYER_SCREEN_Y - (seg.index * SEG_H - this.scrollY) - SEG_H / 2);
      if (segY > h + SEG_H || segY < -SEG_H * 2) continue;

      if (seg.branch !== 'none') {
        const isNextHazard = this.state.phase === 'playing' && seg.index === this.state.playerIndex + 1;
        drawBranch(
          octx,
          centerX,
          segY,
          TRUNK_W,
          SEG_H,
          seg.branch,
          seg.branchStyle,
          palette,
          this.animTime,
          isNextHazard ? 1 : 0
        );
      }

      if (seg.coin) {
        const coinX = centerX + (seg.coin === 'left' ? -PLAYER_OFFSET_X - 4 : PLAYER_OFFSET_X + 4);
        const coinY = segY + SEG_H * 0.52;
        drawGoldCoin(octx, coinX, coinY, this.animTime);
      }

      if (seg.snowflake) {
        const snowX = centerX + (seg.snowflake === 'left' ? -PLAYER_OFFSET_X - 4 : PLAYER_OFFSET_X + 4);
        const snowY = segY + SEG_H * 0.52;
        drawSeasonalPickup(octx, snowX, snowY, this.animTime, this.seasonalTheme);
      }

      if (seg.soul) {
        const soulX = centerX + (seg.soul === 'left' ? -PLAYER_OFFSET_X - 4 : PLAYER_OFFSET_X + 4);
        const soulY = segY + SEG_H * 0.52;
        drawSoulPickup(octx, soulX, soulY, this.animTime);
      }

      if (seg.timeBonus) {
        const bonusX = centerX + (seg.timeBonus === 'left' ? -PLAYER_OFFSET_X - 4 : PLAYER_OFFSET_X + 4);
        const bonusY = segY + SEG_H * 0.5;
        drawTimeBonusPickup(octx, bonusX, bonusY, this.animTime);
      }
    }

    // Summit finish torii gate in Kilat Puncak mode
    if (this.state.targetHeight !== null) {
      const summitY = Math.round(PLAYER_SCREEN_Y - (this.state.targetHeight * SEG_H - this.scrollY) - 6);
      if (summitY > -40 && summitY < h + 40) {
        drawSummitBanner(octx, centerX, summitY);
      }
    }

    // Crisp pixel-art safe-step chevron arrows on the very first 3 climbs
    if (this.state.phase === 'playing' && this.state.height < 3) {
      const nextSeg = this.state.segments.find((s) => s.index === this.state.playerIndex + 1);
      if (nextSeg) {
        const bob = Math.round(Math.sin(this.animTime * 8) * 2);
        const arrowY = PLAYER_SCREEN_Y - SEG_H + bob + 2;
        if (nextSeg.branch !== 'left') {
          drawPixelArrow(octx, centerX - PLAYER_OFFSET_X - 2, arrowY, 'left');
        }
        if (nextSeg.branch !== 'right') {
          drawPixelArrow(octx, centerX + PLAYER_OFFSET_X + 2, arrowY, 'right');
        }
      }
    }

    // 5. Afterimages (when leaping across or on combo fever)
    const skinDef = getNinjaSkin(this.skinId);
    for (const img of this.afterimages) {
      if (!img.active) continue;
      octx.save();
      octx.globalAlpha = Math.max(0, img.life * 2.1);
      drawNinjaSprite(
        octx,
        img.x,
        img.y,
        img.side,
        1,
        1,
        0,
        'leap',
        true,
        this.animTime,
        this.skinId
      );
      octx.restore();
    }

    // 6. Flowing skin-matched scarf ribbon behind ninja
    for (let i = this.scarf.length - 1; i >= 1; i--) {
      const node = this.scarf[i];
      const sz = i < 3 ? 4 : i < 5 ? 3 : 2;
      octx.fillStyle = i % 2 === 0 ? skinDef.palette.scarfA : skinDef.palette.scarfB;
      octx.fillRect(Math.round(node.x - sz / 2), Math.round(node.y - sz / 2), sz, sz);
    }

    // 7. Player ninja sprite (stands upright in lobby; grips tree once playing)
    const ninjaX = centerX + this.playerVisualX + this.koOffsetX;
    const isLobbyIdle = this.state.phase === 'title';
    const ninjaY =
      (isLobbyIdle ? PLAYER_SCREEN_Y + 2 : PLAYER_SCREEN_Y) -
      Math.sin(this.playerJumpArc * Math.PI) * 7 +
      this.koOffsetY;
    const pose =
      this.pendingGameOverModal || this.state.phase === 'gameover'
        ? 'ko'
        : isLobbyIdle
          ? 'idle'
          : this.playerJumpArc > 0.25
            ? 'leap'
            : 'cling';
    const emoteArg = this.activeEmote
      ? {
          id: this.activeEmote.id,
          progress: 1 - Math.max(0, this.activeEmote.remaining / this.activeEmote.duration),
        }
      : null;

    drawNinjaSprite(
      octx,
      ninjaX,
      ninjaY,
      this.state.playerSide,
      this.squashX,
      this.squashY,
      this.koRot,
      pose,
      this.hitFlashTimer > 0,
      this.animTime,
      this.skinId,
      emoteArg
    );

    if (this.activeEmote && emoteArg) {
      drawEmoteOverlay(octx, ninjaX, ninjaY - 22, emoteArg.id, emoteArg.progress, this.animTime);
    }

    if (this.state.stunRemaining > 0) {
      drawDizzyStars(octx, ninjaX, ninjaY - 19, this.animTime);
    }

    // 8. Pooled impact / bark / leaf particles
    for (const p of this.particles) {
      if (!p.active) continue;
      octx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      octx.fillStyle = p.color;
      octx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    octx.globalAlpha = 1;

    // 9. Foreground ambient petals / seasonal & soul atmospheres
    if (this.seasonalTheme !== 'none') {
      drawSeasonalAtmosphere(octx, w, h, this.animTime, this.seasonalTheme);
    } else if (this.snowActive) {
      drawSeasonalAtmosphere(octx, w, h, this.animTime, 'snow');
    } else if (!this.soulActive) {
      for (let i = 1; i < AMBIENT_PETALS; i += 2) {
        const p = this.ambientPetals[i];
        octx.fillStyle = palette.petal;
        octx.fillRect(Math.round(p.x), Math.round(p.y), p.size, Math.max(1, p.size - 1));
      }
    }
    if (this.soulActive) {
      drawSoulAtmosphere(octx, w, h, this.animTime);
    }

    // 10. Floating retro pixel bonus callouts (+5, x2!)
    octx.font = 'bold 8px "Press Start 2P", monospace';
    octx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      if (!ft.active) continue;
      octx.globalAlpha = Math.max(0, 1 - ft.life / ft.maxLife);
      octx.fillStyle = '#120b1c';
      octx.fillText(ft.text, Math.round(ft.x + 1), Math.round(ft.y + 1));
      octx.fillStyle = ft.color;
      octx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    octx.globalAlpha = 1;

    // Brief white flash overlay on heavy impact
    if (this.hitFlashTimer > 0.04) {
      octx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      octx.fillRect(-10, -10, w + 20, h + 20);
    }

    octx.restore();

    // Blit crisp nearest-neighbor pixel buffer onto main display canvas
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(
      this.offscreen,
      0,
      0,
      this.offscreen.width,
      this.offscreen.height,
      0,
      0,
      this.canvas.width,
      this.canvas.height
    );
  }

  private pushHudSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 75) return;
    this.lastHudPush = now;

    this.onHudUpdate({
      mode: this.state.mode,
      phase: this.state.phase,
      score: this.state.score,
      bestScore: Math.max(this.bestScore, this.state.score),
      height: this.state.height,
      targetHeight: this.state.targetHeight,
      timeElapsedMs: Math.round(this.state.timeElapsed * 1000),
      timeRemainingMs: Math.round(this.state.timeRemaining * 1000),
      coins: this.state.coins,
      snowflakes: this.state.snowflakes,
      souls: this.state.souls,
      comboCount: this.state.comboCount,
      comboMultiplier: this.state.comboMultiplier,
      comboTimer: this.state.comboTimer,
      stunRemaining: this.state.stunRemaining,
      biome: this.state.biome,
      playerSide: this.state.playerSide,
      muted: this.audio.isMuted(),
      runSummary: this.runSummary,
    });
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    document.removeEventListener('visibilitychange', this.handleVisibilityBound);
    this.resizeObserver?.disconnect();
  }
}
