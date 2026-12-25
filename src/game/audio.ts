// Procedural Web Audio API SFX (Hirajoshi pentatonic) + looping GM-selectable MP3 backsounds.
const HIRAJOSHI_HZ = [293.66, 329.63, 349.23, 440.0, 466.16, 587.33, 659.25, 698.46, 880.0];

export interface BgmTrackDef {
  id: string;
  label: string;
  subtitle: string;
  url: string;
}

export const BGM_TRACKS: BgmTrackDef[] = [
  {
    id: 'default',
    label: 'Kage Climb (Klasik)',
    subtitle: 'Tema bawaan ninja',
    url: '/assets/aistudio/backsound_kage_climb_3af1a7d1.mp3',
  },
  {
    id: 'mice_on_venus',
    label: 'Mice on Venus',
    subtitle: 'Tenang & atmosferik',
    url: '/assets/aistudio/1-11._Mice_on_Venus_febca660.mp3',
  },
  {
    id: 'victory',
    label: 'Victory ~ All Aspects',
    subtitle: 'Semangat & penuh energi',
    url: '/assets/aistudio/3-59._Victory____A_Win_in_All_Aspects_7032946a.mp3',
  },
  {
    id: 'dhurke',
    label: 'Dhurke ~ Never Yields',
    subtitle: 'Heroik & dramatis',
    url: '/assets/aistudio/3-49._Dhurke___A_Dragon_Never_Yields__274fbaed.mp3',
  },
];

export function getBgmTrackById(trackId?: string | null): BgmTrackDef {
  if (!trackId) return BGM_TRACKS[0];
  return BGM_TRACKS.find((t) => t.id === trackId) ?? BGM_TRACKS[0];
}

const BGM_VOLUME = 0.34;

// Shared singleton HTMLAudioElement so music flows smoothly across screens & modes
let sharedBgm: HTMLAudioElement | null = null;
let currentTrackId: string = BGM_TRACKS[0].id;
let lastMuted = false;

function getSharedBgm(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedBgm) {
    sharedBgm = new Audio(getBgmTrackById(currentTrackId).url);
    sharedBgm.loop = true;
    sharedBgm.preload = 'none';
    sharedBgm.volume = BGM_VOLUME;
  }
  return sharedBgm;
}

export function setActiveBgmTrack(trackId?: string | null, forceStart = false): void {
  const nextTrack = getBgmTrackById(trackId);
  if (nextTrack.id === currentTrackId) return;
  currentTrackId = nextTrack.id;

  const bgm = getSharedBgm();
  if (!bgm) return;
  const wasPlaying = !bgm.paused || forceStart;
  bgm.pause();
  bgm.src = nextTrack.url;
  bgm.currentTime = 0;
  bgm.muted = lastMuted;
  bgm.volume = BGM_VOLUME;
  bgm.load();
  if (!lastMuted && wasPlaying) {
    void bgm.play().catch(() => {
      // Browser waits for next user gesture
    });
  }
}

export function syncBgmPlayback(muted: boolean, allowStart = false): void {
  lastMuted = muted;
  const bgm = getSharedBgm();
  if (!bgm) return;
  bgm.muted = muted;
  bgm.volume = BGM_VOLUME;
  if (muted) {
    bgm.pause();
    return;
  }
  if (allowStart && bgm.paused) {
    void bgm.play().catch(() => {
      // Browser blocked autoplay until next user gesture; next click/key retries cleanly
    });
  }
}

export class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
    syncBgmPlayback(initialMuted, false);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    syncBgmPlayback(muted, !muted);
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    syncBgmPlayback(this.muted, !this.muted);
    return this.muted;
  }

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.floor(this.ctx.sampleRate * 0.35);
        const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
      }
    } catch {
      // Audio unavailable in restricted environments
    }
    syncBgmPlayback(this.muted, true);
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  private playNoise(duration: number, filterFreq: number, volume: number, delay = 0): void {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  public playClimb(comboCount: number, crossedTrunk: boolean): void {
    this.unlock();
    const noteIdx = Math.min(HIRAJOSHI_HZ.length - 1, comboCount % HIRAJOSHI_HZ.length);
    const jitter = 0.96 + Math.random() * 0.08;
    const base = HIRAJOSHI_HZ[noteIdx] * (crossedTrunk ? 1.0 : 0.92) * jitter;
    this.playTone(base * 0.85, base * 1.18, 0.075, 'triangle', 0.14);
    this.playNoise(0.045, crossedTrunk ? 1800 : 1200, 0.07);
  }

  public playCoin(): void {
    this.unlock();
    this.playTone(880, 932, 0.06, 'square', 0.075, 0);
    this.playTone(1318.5, 1318.5, 0.14, 'square', 0.065, 0.055);
  }

  public playComboUp(multiplier: number): void {
    this.unlock();
    const root = 293.66 + (multiplier - 2) * 55;
    this.playTone(root, root, 0.08, 'triangle', 0.11, 0);
    this.playTone(root * 1.25, root * 1.25, 0.08, 'triangle', 0.11, 0.05);
    this.playTone(root * 1.5, root * 1.5, 0.16, 'triangle', 0.12, 0.1);
  }

  public playBiomeShift(): void {
    this.unlock();
    this.playTone(196, 146.83, 0.45, 'sine', 0.14, 0);
    this.playTone(293.66, 220, 0.42, 'triangle', 0.08, 0.02);
  }

  public playHitBranch(): void {
    this.unlock();
    this.playNoise(0.22, 650, 0.24, 0);
    this.playTone(220, 58, 0.26, 'sawtooth', 0.16, 0);
    this.playTone(165, 48, 0.38, 'square', 0.1, 0.11);
  }

  public playStun(): void {
    this.unlock();
    this.playNoise(0.12, 820, 0.18, 0);
    this.playTone(300, 120, 0.14, 'sawtooth', 0.12, 0);
    this.playTone(720, 560, 0.12, 'triangle', 0.08, 0.09);
    this.playTone(620, 780, 0.14, 'triangle', 0.08, 0.22);
    this.playTone(740, 520, 0.14, 'triangle', 0.07, 0.36);
  }

  public playVictory(): void {
    this.unlock();
    const notes = [440, 587.33, 659.25, 880];
    notes.forEach((f, idx) => {
      this.playTone(f, f, idx === 3 ? 0.34 : 0.11, 'triangle', 0.13, idx * 0.095);
    });
  }

  public playCountdown(go = false): void {
    this.unlock();
    this.playTone(go ? 880 : 440, go ? 987 : 440, go ? 0.22 : 0.1, 'square', 0.08);
  }

  public playUiBlip(high = false): void {
    this.unlock();
    this.playTone(high ? 660 : 440, high ? 784 : 520, 0.055, 'square', 0.06);
  }

  public playEmoteSound(emoteId: string): void {
    this.unlock();
    switch (emoteId) {
      case 'wave':
        this.playTone(523.25, 659.25, 0.12, 'triangle', 0.1, 0);
        this.playTone(659.25, 783.99, 0.14, 'triangle', 0.09, 0.11);
        break;
      case 'joget': {
        const notes = [392, 523.25, 440, 587.33, 523.25, 659.25, 587.33, 783.99];
        notes.forEach((n, idx) => {
          this.playTone(n, n * 1.03, 0.09, 'square', 0.055, idx * 0.11);
        });
        break;
      }
      case 'taunt_laugh': {
        // Cheeky retro "HA-HA-HA-HA!" laugh rhythm
        const laugh = [784, 659.25, 740, 622.25, 698.46, 587.33];
        laugh.forEach((n, idx) => {
          this.playTone(n, n * 0.86, 0.095, 'sawtooth', 0.075, idx * 0.115);
        });
        break;
      }
      case 'clap':
        for (let i = 0; i < 4; i++) {
          this.playNoise(0.055, 2200, 0.16, i * 0.18);
          this.playTone(420, 260, 0.04, 'triangle', 0.05, i * 0.18);
        }
        break;
      case 'bow':
        this.playTone(293.66, 293.66, 0.16, 'triangle', 0.09, 0);
        this.playTone(440, 440, 0.24, 'triangle', 0.1, 0.16);
        this.playTone(587.33, 587.33, 0.34, 'sine', 0.08, 0.32);
        break;
      case 'sweat':
        this.playTone(980, 420, 0.16, 'sine', 0.11, 0);
        this.playTone(520, 320, 0.18, 'triangle', 0.08, 0.15);
        this.playNoise(0.07, 1400, 0.08, 0.12);
        break;
      default:
        this.playUiBlip(true);
    }
  }
}
