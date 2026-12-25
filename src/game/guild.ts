export type GuildRole = 'leader' | 'co_leader' | 'member';

export const GUILD_MAX_MEMBERS = 25;
export const GUILD_WAR_MAX_REPS = 3;
export const GUILD_WAR_WIN_EXP = 120;
export const GUILD_WAR_LOSS_EXP = 35;
export const MAX_CHAT_MESSAGES = 100;
export const ONLINE_THRESHOLD_MS = 180_000;

export interface PresenceEntry {
  lastSeenAtMs: number;
  isOnline?: boolean;
}

export function isPlayerOnline(
  lastSeenAtMs: number | null | undefined,
  nowMs: number = Date.now(),
  explicitOnline?: boolean
): boolean {
  if (explicitOnline === false) return false;
  if (!lastSeenAtMs || !Number.isFinite(lastSeenAtMs) || lastSeenAtMs <= 0) return false;
  // Tolerate minor device clock skew (friend slightly ahead of viewer clock)
  if (lastSeenAtMs > nowMs && lastSeenAtMs - nowMs <= 10 * 60_000) return true;
  const diffMs = nowMs - lastSeenAtMs;
  if (diffMs < 0) return false;
  return diffMs < ONLINE_THRESHOLD_MS;
}

export function formatLastSeen(
  lastSeenAtMs: number | null | undefined,
  nowMs: number = Date.now(),
  explicitOnline?: boolean
): string {
  if (!lastSeenAtMs || !Number.isFinite(lastSeenAtMs) || lastSeenAtMs <= 0) {
    return 'Offline · Belum tercatat';
  }
  if (isPlayerOnline(lastSeenAtMs, nowMs, explicitOnline)) return 'Online';
  const diffMs = Math.max(60_000, nowMs - lastSeenAtMs);
  const mins = Math.floor(diffMs / 60_000);
  const dateObj = new Date(lastSeenAtMs);
  const hh = String(dateObj.getHours()).padStart(2, '0');
  const mm = String(dateObj.getMinutes()).padStart(2, '0');
  const timeStr = `${hh}:${mm}`;

  if (mins < 60) return `Terakhir online ${Math.max(1, mins)} mnt lalu (${timeStr})`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Terakhir online ${hours} jam lalu (${timeStr})`;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const dayStr = `${dateObj.getDate()} ${months[dateObj.getMonth()]}`;
  return `Terakhir online ${dayStr} · ${timeStr}`;
}

export function countUnreadMessages(
  messages: ReadonlyArray<{ senderUid: string; createdAtMs: number }>,
  myUid: string,
  lastReadMs: number
): number {
  let count = 0;
  for (const m of messages) {
    if (m.senderUid === myUid) continue;
    if (m.createdAtMs > lastReadMs) count++;
  }
  return count;
}

export const GUILD_ROLE_LABELS: Record<GuildRole, string> = {
  leader: 'Pemimpin',
  co_leader: 'Wakil Pemimpin',
  member: 'Anggota',
};

export interface GuildLevelInfo {
  level: number;
  currentExp: number;
  nextLevelExp: number;
  totalExp: number;
  progressPct: number;
}

export interface GuildWarRoundSlot {
  slot: number; // 0, 1, 2
  repAUid: string | null;
  repAName: string | null;
  repBUid: string | null;
  repBName: string | null;
  roomId: string | null;
  winnerGuildId: string | null;
  winnerUid: string | null;
}

export interface GuildWarScoreSummary {
  scoreA: number;
  scoreB: number;
  completedRounds: number;
  isComplete: boolean;
  winnerSide: 'A' | 'B' | null;
}

export type GuildTierId = 'pemula' | 'baja' | 'giok' | 'kristal' | 'shogun' | 'legenda';

export interface GuildLevelTier {
  id: GuildTierId;
  label: string;
  rangeLabel: string;
  icon: string;
  accentColor: string;
  gradientCss: string | null;
  glowColor: string | null;
  borderColor: string;
  badgeBg: string;
  animated?: boolean;
}

export function getGuildLevelTier(level: number): GuildLevelTier {
  const lv = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  if (lv >= 20) {
    return {
      id: 'legenda',
      label: 'Legenda',
      rangeLabel: 'Lv.20+',
      icon: '♛',
      accentColor: '#ffd43b',
      gradientCss: 'linear-gradient(90deg, #c084fc 0%, #ffd43b 50%, #f783ac 100%)',
      glowColor: 'rgba(218, 119, 242, 0.72)',
      borderColor: '#da77f2',
      badgeBg: 'rgba(76, 29, 149, 0.72)',
      animated: true,
    };
  }
  if (lv >= 18) {
    return {
      id: 'shogun',
      label: 'Shogun',
      rangeLabel: 'Lv.18–19',
      icon: '✦',
      accentColor: '#ffe066',
      gradientCss: 'linear-gradient(90deg, #ffe066 0%, #f59f00 50%, #fff3bf 100%)',
      glowColor: 'rgba(255, 212, 59, 0.55)',
      borderColor: '#ffd43b',
      badgeBg: 'rgba(115, 65, 8, 0.65)',
    };
  }
  if (lv >= 16) {
    return {
      id: 'kristal',
      label: 'Kristal',
      rangeLabel: 'Lv.16–17',
      icon: '◈',
      accentColor: '#a5d8ff',
      gradientCss: 'linear-gradient(90deg, #a5d8ff 0%, #e3fafc 50%, #66d9e8 100%)',
      glowColor: 'rgba(102, 217, 232, 0.48)',
      borderColor: '#66d9e8',
      badgeBg: 'rgba(12, 58, 74, 0.65)',
    };
  }
  if (lv >= 14) {
    return {
      id: 'giok',
      label: 'Giok',
      rangeLabel: 'Lv.14–15',
      icon: '❖',
      accentColor: '#63e6be',
      gradientCss: 'linear-gradient(90deg, #63e6be 0%, #37b24d 60%, #b2f2bb 100%)',
      glowColor: 'rgba(99, 230, 190, 0.4)',
      borderColor: '#40c057',
      badgeBg: 'rgba(12, 54, 34, 0.65)',
    };
  }
  if (lv >= 11) {
    return {
      id: 'baja',
      label: 'Baja',
      rangeLabel: 'Lv.11–13',
      icon: '◆',
      accentColor: '#74c0fc',
      gradientCss: null,
      glowColor: 'rgba(116, 192, 252, 0.3)',
      borderColor: '#4dabf7',
      badgeBg: 'rgba(20, 42, 74, 0.65)',
    };
  }
  return {
    id: 'pemula',
    label: 'Pemula',
    rangeLabel: 'Lv.1–10',
    icon: '•',
    accentColor: '#e0c097',
    gradientCss: null,
    glowColor: null,
    borderColor: '#8d6e63',
    badgeBg: 'rgba(42, 29, 36, 0.72)',
  };
}

export type HelpRequestCurrency = 'coins' | 'souls';

export const HELP_REQUEST_COOLDOWN_MS = 6 * 60 * 60 * 1000; // 6 hours per player

export const HELP_REQUEST_LIMITS: Record<
  HelpRequestCurrency,
  { label: string; maxAmount: number; donateStep: number; icon: string }
> = {
  coins: { label: 'Koin', maxAmount: 100, donateStep: 25, icon: '●' },
  souls: { label: 'Soul', maxAmount: 5, donateStep: 1, icon: '👻' },
};

/**
 * Steeper guild EXP curve matching tier prestige:
 * Lv.1-10: 100 + (lv-1)*60 | Lv.11-13: 750+ | Lv.14-15: 1500+ | Lv.16-17: 2400+ | Lv.18-19: 3600+ | Lv.20+: 5200+
 */
export function expRequiredForGuildLevel(level: number): number {
  const safeLv = Math.max(1, Math.floor(level));
  if (safeLv <= 10) return 100 + (safeLv - 1) * 60;
  if (safeLv <= 13) return 750 + (safeLv - 11) * 200;
  if (safeLv <= 15) return 1500 + (safeLv - 14) * 350;
  if (safeLv <= 17) return 2400 + (safeLv - 16) * 500;
  if (safeLv <= 19) return 3600 + (safeLv - 18) * 700;
  return 5200 + (safeLv - 20) * 1000;
}

export function getGuildLevelInfo(rawTotalExp: number): GuildLevelInfo {
  const totalExp = Math.max(0, Math.floor(Number.isFinite(rawTotalExp) ? rawTotalExp : 0));
  let level = 1;
  let remaining = totalExp;
  let needed = expRequiredForGuildLevel(level);

  while (remaining >= needed && level < 99) {
    remaining -= needed;
    level++;
    needed = expRequiredForGuildLevel(level);
  }

  return {
    level,
    currentExp: remaining,
    nextLevelExp: needed,
    totalExp,
    progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
  };
}

export function isGuildOfficer(role?: GuildRole | null): boolean {
  return role === 'leader' || role === 'co_leader';
}

export function makeFriendPairId(uidA: string, uidB: string): string {
  return [uidA.trim(), uidB.trim()].sort().join('_');
}

export function sanitizeGuildTag(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 5);
}

export const GUILD_TAG_LENGTH = 5;
const GUILD_TAG_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const GUILD_TAG_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const GUILD_TAG_DIGITS = '0123456789';

/**
 * Generates a random 5-character alphanumeric guild tag (e.g. K87JH).
 * Guarantees at least one letter and one digit so it never looks purely numeric.
 */
export function generateRandomGuildTag(
  existingTags?: ReadonlySet<string>,
  rng: () => number = Math.random
): string {
  const taken = existingTags
    ? new Set(Array.from(existingTags, (t) => t.replace(/^#/, '').toUpperCase()))
    : null;

  for (let attempt = 0; attempt < 40; attempt++) {
    const chars: string[] = [];
    let hasLetter = false;
    let hasDigit = false;
    for (let i = 0; i < GUILD_TAG_LENGTH; i++) {
      const ch = GUILD_TAG_CHARS[Math.floor(rng() * GUILD_TAG_CHARS.length)];
      if (ch >= 'A' && ch <= 'Z') hasLetter = true;
      else hasDigit = true;
      chars.push(ch);
    }
    if (!hasLetter) {
      const idx = Math.floor(rng() * GUILD_TAG_LENGTH);
      chars[idx] = GUILD_TAG_LETTERS[Math.floor(rng() * GUILD_TAG_LETTERS.length)];
    }
    if (!hasDigit) {
      const idx = Math.floor(rng() * GUILD_TAG_LENGTH);
      chars[idx] = GUILD_TAG_DIGITS[Math.floor(rng() * GUILD_TAG_DIGITS.length)];
    }
    const candidate = chars.join('');
    if (!taken || !taken.has(candidate)) {
      return candidate;
    }
  }
  return `${GUILD_TAG_LETTERS[Math.floor(rng() * 26)]}${Date.now().toString(36).toUpperCase().slice(-4)}`.slice(
    0,
    GUILD_TAG_LENGTH
  );
}

/**
 * Deterministically converts a legacy guildId into a stable 5-character alphanumeric tag.
 */
export function generateDeterministicGuildTag(seedStr: string): string {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rng = () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return generateRandomGuildTag(undefined, rng);
}

export function isValidRandomGuildTag(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const cleaned = raw.trim().replace(/^#/, '').toUpperCase();
  return /^[A-Z0-9]{5}$/.test(cleaned) && /[A-Z]/.test(cleaned);
}

/**
 * Formats an auto-assigned sequential guild number into a clean tag like #001, #012, #1000.
 */
export function formatGuildTag(tagNumber: number): string {
  const safe = Math.max(1, Math.floor(Number.isFinite(tagNumber) ? tagNumber : 1));
  return `#${String(safe).padStart(3, '0')}`;
}

/**
 * Matches a guild against a search query by name or tag (works with or without leading '#').
 */
export function matchesGuildSearch(
  guild: { name: string; tag: string; tagNumber?: number },
  rawQuery: string
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (guild.name.toLowerCase().includes(q)) return true;
  const tagLower = guild.tag.toLowerCase();
  const qClean = q.replace(/^#/, '');
  const tagClean = tagLower.replace(/^#/, '');
  if (tagLower.includes(q) || tagClean.includes(qClean)) return true;
  if (guild.tagNumber !== undefined && /^\d+$/.test(qClean)) {
    const qNum = Number.parseInt(qClean, 10);
    if (guild.tagNumber === qNum) return true;
  }
  return false;
}

/**
 * Returns true if the message at `index` was sent by the same user as the immediately preceding message.
 */
export function isSameSenderAsPrevious(
  messages: ReadonlyArray<{ senderUid: string }>,
  index: number
): boolean {
  if (index <= 0 || index >= messages.length) return false;
  return messages[index].senderUid === messages[index - 1].senderUid;
}

/**
 * Given messages ordered oldest->newest (or newest->oldest), returns IDs of the oldest messages
 * exceeding `maxCount` so they sink/delete automatically.
 */
export function getExpiredChatMessageIds(
  messages: ReadonlyArray<{ id: string; createdAtMs: number }>,
  maxCount = MAX_CHAT_MESSAGES
): string[] {
  const safeMax = Math.max(1, Math.floor(maxCount));
  if (messages.length <= safeMax) return [];
  const sortedNewestFirst = [...messages].sort((a, b) => b.createdAtMs - a.createdAtMs);
  return sortedNewestFirst.slice(safeMax).map((m) => m.id);
}

export function createEmptyWarRounds(): GuildWarRoundSlot[] {
  return [0, 1, 2].map((slot) => ({
    slot,
    repAUid: null,
    repAName: null,
    repBUid: null,
    repBName: null,
    roomId: null,
    winnerGuildId: null,
    winnerUid: null,
  }));
}

/**
 * Computes score across the 3 guild war representative duels (supports 3-0, 2-1, 1-2, 0-3).
 */
export function computeGuildWarScore(
  rounds: GuildWarRoundSlot[],
  guildAId: string,
  guildBId: string
): GuildWarScoreSummary {
  let scoreA = 0;
  let scoreB = 0;
  let completedRounds = 0;

  for (const r of rounds.slice(0, GUILD_WAR_MAX_REPS)) {
    if (!r.winnerGuildId) continue;
    completedRounds++;
    if (r.winnerGuildId === guildAId) scoreA++;
    else if (r.winnerGuildId === guildBId) scoreB++;
  }

  const isComplete = completedRounds >= GUILD_WAR_MAX_REPS;
  let winnerSide: 'A' | 'B' | null = null;
  if (isComplete) {
    if (scoreA > scoreB) winnerSide = 'A';
    else if (scoreB > scoreA) winnerSide = 'B';
  }

  return { scoreA, scoreB, completedRounds, isComplete, winnerSide };
}

/**
 * Resizes & compresses a user-selected gallery image to a small 96x96 square JPEG data URL
 * so Guild logos save safely and rapidly inside Firestore without Storage bucket overhead.
 */
export function compressGuildLogoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Pilih file gambar (JPG/PNG/WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca gambar dari galeri.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        // Center-crop square
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.fillStyle = '#161124';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        let dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > 28000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        }
        if (dataUrl.length > 40000) {
          reject(new Error('Ukuran gambar terlalu besar. Pilih gambar lain.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}
