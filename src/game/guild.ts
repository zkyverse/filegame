export type GuildRole = 'leader' | 'co_leader' | 'member';

export const GUILD_MAX_MEMBERS = 25;
export const GUILD_WAR_MAX_REPS = 3;
export const GUILD_WAR_WIN_EXP = 120;
export const GUILD_WAR_LOSS_EXP = 35;
export const MAX_CHAT_MESSAGES = 100;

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

/**
 * Computes required EXP to advance from `level` to `level + 1`.
 * Lv.1->2: 100 EXP, Lv.2->3: 150 EXP, Lv.3->4: 200 EXP, ...
 */
export function expRequiredForGuildLevel(level: number): number {
  const safeLv = Math.max(1, Math.floor(level));
  return 100 + (safeLv - 1) * 50;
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

/**
 * Formats an auto-assigned sequential guild number into a clean tag like #001, #012, #1000.
 */
export function formatGuildTag(tagNumber: number): string {
  const safe = Math.max(1, Math.floor(Number.isFinite(tagNumber) ? tagNumber : 1));
  return `#${String(safe).padStart(3, '0')}`;
}

/**
 * Matches a guild against a search query by name or tag (works with or without leading '#' or leading zeros).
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
