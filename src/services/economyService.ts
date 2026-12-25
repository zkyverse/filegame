import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { EmoteId, getEmoteDef } from '../game/emotes';
import {
  BroadcastBannerConfig,
  DEFAULT_GLOBAL_EVENTS,
  GlobalEventsConfig,
  GuildMissionConfig,
  SeasonalEventConfig,
  SeasonalThemeId,
} from '../game/events';
import { NickStyleDef, getNickStyleDef, isNickStyleUnlocked } from '../game/nickStyles';
import { SpecialTitleId, isValidSpecialTitle } from '../game/ranks';
import {
  SeasonArchiveDoc,
  SeasonArchiveWinner,
  SeasonClaimDoc,
  getCurrentSeasonKey,
  getSeasonLabel,
  getSeasonRewardForRank,
} from '../game/seasons';
import {
  NinjaSkinDef,
  NinjaSkinId,
  RARITY_META,
  SkinCurrency,
  SkinParts,
  SkinRarity,
  getNinjaSkin,
  isSkinUnlocked,
} from '../game/skins';
import { PlayerProfile } from './authService';

export interface NewsItem {
  id: string;
  title: string;
  body: string;
  imageDataUrl: string | null;
  authorName: string;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface SpecialTitleRecord {
  uid: string;
  username: string;
  title: SpecialTitleId;
  assignedAtMs: number;
}

export interface BanRecord {
  uid: string;
  username: string;
  reason: string;
  untilMs: number | null; // null = permanent
  createdAtMs: number;
}

export interface RedeemCodeDoc {
  code: string;
  coins: number;
  crystals: number;
  snowflakes: number;
  eventTokens: number;
  souls?: number;
  skinId: string | null;
  maxUses: number;
  usedCount: number;
  expiresAtMs: number | null;
  createdAtMs: number;
}

export type QrisItemType = 'emote' | 'skin' | 'nick_style';

export interface QrisOrderDoc {
  id: string;
  uid: string;
  username: string;
  itemType: QrisItemType;
  itemId: string;
  itemName: string;
  emoteId?: EmoteId;
  emoteName?: string;
  amountIdr: number;
  senderNote: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAtMs: number;
}

function toMillis(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

// ============================================================
// GLOBAL EVENTS (Coin Raid, Snow, Seasonal Event, Broadcast)
// ============================================================

export function subscribeGlobalEvents(cb: (config: GlobalEventsConfig) => void): () => void {
  const ref = doc(db, 'global_config', 'events');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        cb(DEFAULT_GLOBAL_EVENTS);
        return;
      }
      const d = snap.data();
      const rawMult = Number(d.coinRaidMultiplier);
      const coinRaidMultiplier: 3 | 4 | 5 = rawMult === 5 ? 5 : rawMult === 3 ? 3 : 4;

      const rawSeasonal = d.seasonalEvent as Record<string, unknown> | null | undefined;
      let seasonalEvent: SeasonalEventConfig | null = null;
      if (rawSeasonal && typeof rawSeasonal === 'object' && typeof rawSeasonal.theme === 'string') {
        seasonalEvent = {
          active: Boolean(rawSeasonal.active),
          title: String(rawSeasonal.title || ''),
          theme: rawSeasonal.theme as SeasonalThemeId,
          tokenName: String(rawSeasonal.tokenName || 'Token'),
          untilMs: typeof rawSeasonal.untilMs === 'number' ? rawSeasonal.untilMs : null,
        };
      }

      const rawBanner = d.broadcastBanner as Record<string, unknown> | null | undefined;
      let broadcastBanner: BroadcastBannerConfig | null = null;
      if (rawBanner && typeof rawBanner === 'object' && typeof rawBanner.text === 'string') {
        broadcastBanner = {
          text: rawBanner.text,
          untilMs: typeof rawBanner.untilMs === 'number' ? rawBanner.untilMs : null,
        };
      }

      const rawMission = d.guildMission as Record<string, unknown> | null | undefined;
      let guildMission: GuildMissionConfig | null = null;
      if (rawMission && typeof rawMission === 'object' && typeof rawMission.id === 'string') {
        guildMission = {
          id: rawMission.id,
          active: Boolean(rawMission.active),
          title: String(rawMission.title || 'Misi Guild'),
          targetMeters: Math.max(100, Math.floor(Number(rawMission.targetMeters || 5000))),
          rewardCoins: Math.max(0, Math.floor(Number(rawMission.rewardCoins || 0))),
          rewardCrystals: Math.max(0, Math.floor(Number(rawMission.rewardCrystals || 0))),
          rewardGuildExp: Math.max(0, Math.floor(Number(rawMission.rewardGuildExp || 0))),
          untilMs: typeof rawMission.untilMs === 'number' ? rawMission.untilMs : null,
        };
      }

      cb({
        coinRainEnabled: Boolean(d.coinRainEnabled),
        coinRainUntilMs: typeof d.coinRainUntilMs === 'number' ? d.coinRainUntilMs : null,
        coinRaidMultiplier,
        snowEnabled: Boolean(d.snowEnabled),
        snowUntilMs: typeof d.snowUntilMs === 'number' ? d.snowUntilMs : null,
        soulEnabled: Boolean(d.soulEnabled),
        soulUntilMs: typeof d.soulUntilMs === 'number' ? d.soulUntilMs : null,
        seasonalEvent,
        broadcastBanner,
        activeBgmId:
          typeof d.activeBgmId === 'string' && d.activeBgmId ? d.activeBgmId : 'default',
        lastResetSeasonKey:
          typeof d.lastResetSeasonKey === 'string' ? d.lastResetSeasonKey : null,
        guildMission,
      });
    },
    () => cb(DEFAULT_GLOBAL_EVENTS)
  );
}

export async function updateGlobalEvents(next: GlobalEventsConfig): Promise<void> {
  await setDoc(doc(db, 'global_config', 'events'), {
    coinRainEnabled: Boolean(next.coinRainEnabled),
    coinRainUntilMs: next.coinRainUntilMs ?? null,
    coinRaidMultiplier: next.coinRaidMultiplier ?? 4,
    snowEnabled: Boolean(next.snowEnabled),
    snowUntilMs: next.snowUntilMs ?? null,
    soulEnabled: Boolean(next.soulEnabled),
    soulUntilMs: next.soulUntilMs ?? null,
    seasonalEvent: next.seasonalEvent ?? null,
    broadcastBanner: next.broadcastBanner ?? null,
    activeBgmId: next.activeBgmId ?? 'default',
    lastResetSeasonKey: next.lastResetSeasonKey ?? null,
    guildMission: next.guildMission ?? null,
    updatedAt: serverTimestamp(),
  });
}

// ============================================================
// CUSTOM SKINS STUDIO (No-Code GM Skins)
// ============================================================

export function subscribeCustomSkins(cb: (skins: NinjaSkinDef[]) => void): () => void {
  const q = query(collection(db, 'custom_skins'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: NinjaSkinDef[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        const rarity = (['common', 'rare', 'epic', 'legend'].includes(String(data.rarity))
          ? String(data.rarity)
          : 'rare') as SkinRarity;
        const meta = RARITY_META[rarity];
        const parts = (data.parts || {
          headgear: 'none',
          face: 'classic',
          scarf: 'long',
          aura: 'none',
        }) as SkinParts;
        const palette = data.palette as NinjaSkinDef['palette'];
        if (!palette || typeof palette.suitMid !== 'string') continue;

        list.push({
          id: d.id,
          name: String(data.name || 'Skin Kustom'),
          rarity,
          rarityLabel: String(data.rarityLabel || meta.label),
          rarityColor: String(data.rarityColor || meta.color),
          currency: (data.currency || 'coins') as SkinCurrency,
          price: Math.max(0, Math.floor(Number(data.price || 0))),
          description: String(data.description || 'Kreasi spesial Game Master.'),
          yearBadge: typeof data.yearBadge === 'string' && data.yearBadge ? data.yearBadge : undefined,
          parts,
          palette,
          isCustom: true,
          active: data.active !== false,
        });
      }
      cb(list);
    },
    () => cb([])
  );
}

export async function saveCustomSkin(skin: NinjaSkinDef): Promise<void> {
  const safeId =
    skin.id
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 48) || `custom_${Date.now()}`;
  const meta = RARITY_META[skin.rarity] || RARITY_META.rare;

  await setDoc(doc(db, 'custom_skins', safeId), {
    id: safeId,
    name: skin.name.trim().slice(0, 28) || 'Skin Kustom',
    rarity: skin.rarity,
    rarityLabel: meta.label,
    rarityColor: meta.color,
    currency: skin.currency,
    price: Math.max(0, Math.floor(skin.price)),
    description: skin.description.trim().slice(0, 120),
    yearBadge: skin.yearBadge ? skin.yearBadge.trim().slice(0, 8) : '',
    parts: skin.parts || { headgear: 'none', face: 'classic', scarf: 'long', aura: 'none' },
    palette: skin.palette,
    active: skin.active !== false,
    updatedAt: serverTimestamp(),
  });
}

export async function toggleCustomSkinActive(skinId: string, active: boolean): Promise<void> {
  await updateDoc(doc(db, 'custom_skins', skinId), {
    active,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCustomSkin(skinId: string): Promise<void> {
  await deleteDoc(doc(db, 'custom_skins', skinId));
}

// ============================================================
// GM NEWS BROADCASTS (with optional gallery photo & auto expiry)
// ============================================================

export function subscribeNews(
  isGM: boolean,
  cb: (items: NewsItem[]) => void
): () => void {
  const q = query(collection(db, 'news'), orderBy('createdAt', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const active: NewsItem[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        const expiresAtMs = Number(data.expiresAtMs || 0);
        if (expiresAtMs > 0 && expiresAtMs <= now) {
          if (isGM) {
            void deleteDoc(d.ref).catch(() => undefined);
          }
          continue;
        }
        active.push({
          id: d.id,
          title: String(data.title || 'Pengumuman'),
          body: String(data.body || ''),
          imageDataUrl:
            typeof data.imageDataUrl === 'string' && data.imageDataUrl ? data.imageDataUrl : null,
          authorName: 'Game Master',
          createdAtMs: toMillis(data.createdAt),
          expiresAtMs,
        });
      }
      cb(active);
    },
    () => cb([])
  );
}

export async function publishNews(payload: {
  title: string;
  body: string;
  imageDataUrl: string | null;
  durationMs: number;
}): Promise<void> {
  const title = payload.title.trim().slice(0, 80);
  const body = payload.body.trim().slice(0, 600);
  if (!title || !body) {
    throw new Error('Judul dan isi berita wajib diisi.');
  }
  const safeDuration = Math.max(60 * 60 * 1000, Math.min(30 * 24 * 60 * 60 * 1000, payload.durationMs));
  await addDoc(collection(db, 'news'), {
    title,
    body,
    imageDataUrl: payload.imageDataUrl || null,
    authorName: 'Game Master',
    expiresAtMs: Date.now() + safeDuration,
    createdAt: serverTimestamp(),
  });
}

export async function deleteNews(newsId: string): Promise<void> {
  await deleteDoc(doc(db, 'news', newsId));
}

// ============================================================
// GM COSMETIC SPECIAL TITLES (V.I.P, Chairman, CEO)
// ============================================================

export function subscribeSpecialTitles(cb: (records: SpecialTitleRecord[]) => void): () => void {
  const q = query(collection(db, 'special_titles'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: SpecialTitleRecord[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        if (!isValidSpecialTitle(data.title)) continue;
        list.push({
          uid: d.id,
          username: String(data.username || 'Ninja'),
          title: data.title,
          assignedAtMs: toMillis(data.assignedAt),
        });
      }
      list.sort((a, b) => b.assignedAtMs - a.assignedAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function assignSpecialTitleByNinjaId(
  rawNinjaId: string,
  title: SpecialTitleId
): Promise<SpecialTitleRecord> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) {
    throw new Error('Masukkan ID Ninja tujuan (minimal 3 karakter).');
  }
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) {
    throw new Error('ID Ninja tidak ditemukan.');
  }
  const targetUid = String(nameSnap.data().uid || '');
  const username = String(nameSnap.data().username || cleanLower).slice(0, 20);
  if (!targetUid) {
    throw new Error('Akun tujuan tidak valid.');
  }

  await setDoc(doc(db, 'special_titles', targetUid), {
    uid: targetUid,
    username,
    title,
    assignedAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'users', targetUid, 'public', 'profile'), {
    specialTitle: title,
    updatedAt: serverTimestamp(),
  });

  return { uid: targetUid, username, title, assignedAtMs: Date.now() };
}

export async function revokeSpecialTitle(targetUid: string): Promise<void> {
  await deleteDoc(doc(db, 'special_titles', targetUid));
  try {
    await updateDoc(doc(db, 'users', targetUid, 'public', 'profile'), {
      specialTitle: null,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal
  }
}

// ============================================================
// GM BAN CONTROL & SCORE MODERATION
// ============================================================

export async function checkUserBan(uid: string): Promise<BanRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'bans', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    const untilMs = typeof d.untilMs === 'number' ? d.untilMs : null;
    if (untilMs !== null && untilMs <= Date.now()) {
      return null;
    }
    return {
      uid: snap.id,
      username: String(d.username || 'Ninja'),
      reason: String(d.reason || 'Melanggar aturan permainan.'),
      untilMs,
      createdAtMs: toMillis(d.createdAt),
    };
  } catch {
    return null;
  }
}

export function subscribeBans(cb: (bans: BanRecord[]) => void): () => void {
  const q = query(collection(db, 'bans'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: BanRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          username: String(data.username || 'Ninja'),
          reason: String(data.reason || 'Pelanggaran aturan'),
          untilMs: typeof data.untilMs === 'number' ? data.untilMs : null,
          createdAtMs: toMillis(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function banPlayerByNinjaId(
  rawNinjaId: string,
  reason: string,
  durationMs: number | null
): Promise<BanRecord> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) throw new Error('ID Ninja minimal 3 karakter.');
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) throw new Error('ID Ninja tidak ditemukan.');
  const uid = String(nameSnap.data().uid || '');
  const username = String(nameSnap.data().username || cleanLower);
  if (!uid) throw new Error('UID pemain tidak valid.');

  const untilMs = durationMs && durationMs > 0 ? Date.now() + durationMs : null;
  const safeReason = reason.trim().slice(0, 140) || 'Melanggar aturan Kage Climb.';

  await setDoc(doc(db, 'bans', uid), {
    uid,
    username,
    reason: safeReason,
    untilMs,
    createdAt: serverTimestamp(),
  });

  return { uid, username, reason: safeReason, untilMs, createdAtMs: Date.now() };
}

export async function unbanPlayer(uid: string): Promise<void> {
  await deleteDoc(doc(db, 'bans', uid));
}

export async function gmResetPlayerScoresByNinjaId(rawNinjaId: string): Promise<string> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) throw new Error('ID Ninja minimal 3 karakter.');
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) throw new Error('ID Ninja tidak ditemukan.');
  const uid = String(nameSnap.data().uid || '');
  const username = String(nameSnap.data().username || cleanLower);
  await Promise.all([
    deleteDoc(doc(db, 'scores_classic', uid)).catch(() => undefined),
    deleteDoc(doc(db, 'scores_rush', uid)).catch(() => undefined),
  ]);
  return username;
}

// ============================================================
// REDEEM CODES (GM Generator + Player Claim)
// ============================================================

export function subscribeRedeemCodes(cb: (codes: RedeemCodeDoc[]) => void): () => void {
  const q = query(collection(db, 'redeem_codes'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list: RedeemCodeDoc[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          code: d.id,
          coins: Number(data.coins || 0),
          crystals: Number(data.crystals || 0),
          snowflakes: Number(data.snowflakes || 0),
          eventTokens: Number(data.eventTokens || 0),
          souls: Number(data.souls || 0),
          skinId: typeof data.skinId === 'string' && data.skinId ? data.skinId : null,
          maxUses: Number(data.maxUses || 100),
          usedCount: Number(data.usedCount || 0),
          expiresAtMs: typeof data.expiresAtMs === 'number' ? data.expiresAtMs : null,
          createdAtMs: toMillis(data.createdAt),
        };
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function createRedeemCode(payload: {
  code: string;
  coins: number;
  crystals: number;
  snowflakes: number;
  eventTokens: number;
  souls?: number;
  skinId?: string | null;
  expiresHours?: number | null;
}): Promise<void> {
  const code = payload.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);
  if (code.length < 4) throw new Error('Kode minimal 4 karakter (huruf/angka).');
  const expiresAtMs =
    payload.expiresHours && payload.expiresHours > 0
      ? Date.now() + payload.expiresHours * 60 * 60 * 1000
      : null;

  await setDoc(doc(db, 'redeem_codes', code), {
    code,
    coins: Math.max(0, Math.floor(payload.coins || 0)),
    crystals: Math.max(0, Math.floor(payload.crystals || 0)),
    snowflakes: Math.max(0, Math.floor(payload.snowflakes || 0)),
    eventTokens: Math.max(0, Math.floor(payload.eventTokens || 0)),
    souls: Math.max(0, Math.floor(payload.souls || 0)),
    skinId: payload.skinId ? payload.skinId.trim() : null,
    maxUses: 1000,
    usedCount: 0,
    expiresAtMs,
    createdAt: serverTimestamp(),
  });
}

export async function deleteRedeemCode(code: string): Promise<void> {
  await deleteDoc(doc(db, 'redeem_codes', code));
}

export async function redeemCodeForPlayer(
  profile: PlayerProfile,
  rawCode: string
): Promise<{ patch: Partial<PlayerProfile>; summary: string }> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 4) throw new Error('Masukkan kode redeem yang valid.');

  const codeSnap = await getDoc(doc(db, 'redeem_codes', code));
  if (!codeSnap.exists()) throw new Error('Kode redeem tidak ditemukan.');
  const data = codeSnap.data();

  if (typeof data.expiresAtMs === 'number' && data.expiresAtMs <= Date.now()) {
    throw new Error('Kode redeem sudah kedaluwarsa.');
  }

  const claimRef = doc(db, 'redeem_claims', `${code}_${profile.uid}`);
  const existingClaim = await getDoc(claimRef);
  if (existingClaim.exists()) {
    throw new Error('Kode ini sudah pernah kamu klaim.');
  }

  const addCoins = Math.max(0, Math.floor(Number(data.coins || 0)));
  const addCrystals = Math.max(0, Math.floor(Number(data.crystals || 0)));
  const addSnow = Math.max(0, Math.floor(Number(data.snowflakes || 0)));
  const addTokens = Math.max(0, Math.floor(Number(data.eventTokens || 0)));
  const addSouls = Math.max(0, Math.floor(Number(data.souls || 0)));
  const skinId = typeof data.skinId === 'string' && data.skinId ? data.skinId : null;

  const coins = Math.min(10000000, profile.coins + addCoins);
  const crystals = Math.min(10000000, profile.crystals + addCrystals);
  const snowflakes = Math.min(10000000, profile.snowflakes + addSnow);
  const eventTokens = Math.min(10000000, (profile.eventTokens || 0) + addTokens);
  const souls = Math.min(10000000, (profile.souls || 0) + addSouls);
  const ownedSkins = skinId
    ? Array.from(new Set([...profile.ownedSkins, 'default', skinId]))
    : profile.ownedSkins;

  const batch = writeBatch(db);
  batch.set(claimRef, {
    uid: profile.uid,
    code,
    claimedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', profile.uid, 'public', 'profile'), {
    coins,
    crystals,
    snowflakes,
    eventTokens,
    souls,
    ownedSkins,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  const parts: string[] = [];
  if (addCoins > 0) parts.push(`+${addCoins} Koin`);
  if (addCrystals > 0) parts.push(`+${addCrystals} Crystal`);
  if (addSnow > 0) parts.push(`+${addSnow} Salju`);
  if (addTokens > 0) parts.push(`+${addTokens} Token`);
  if (addSouls > 0) parts.push(`+${addSouls} Soul`);
  if (skinId) parts.push(`Skin ${getNinjaSkin(skinId).name}`);

  return {
    patch: { coins, crystals, snowflakes, eventTokens, souls, ownedSkins },
    summary: parts.length > 0 ? parts.join(' · ') : 'Hadiah diterima!',
  };
}

// ============================================================
// QRIS ORDERS (Emote, Luxury Skin, Nick Style — Manual GM Approval)
// ============================================================

function mapQrisOrderDoc(id: string, data: Record<string, unknown>): QrisOrderDoc {
  const rawType = String(data.itemType || 'emote');
  const itemType: QrisItemType =
    rawType === 'skin' || rawType === 'nick_style' ? rawType : 'emote';
  const itemId = String(data.itemId || data.emoteId || 'wave');
  const itemName = String(data.itemName || data.emoteName || 'Item QRIS');
  return {
    id,
    uid: String(data.uid || ''),
    username: String(data.username || 'Ninja'),
    itemType,
    itemId,
    itemName,
    emoteId: itemType === 'emote' ? (itemId as EmoteId) : undefined,
    emoteName: itemName,
    amountIdr: Number(data.amountIdr || 0),
    senderNote: String(data.senderNote || ''),
    status: (['pending', 'approved', 'rejected'].includes(String(data.status))
      ? data.status
      : 'pending') as QrisOrderDoc['status'],
    createdAtMs: toMillis(data.createdAt),
  };
}

export async function submitQrisItemOrder(
  profile: PlayerProfile,
  item: {
    itemType: QrisItemType;
    itemId: string;
    itemName: string;
    amountIdr: number;
  },
  senderNote: string
): Promise<void> {
  if (item.amountIdr <= 0) throw new Error('Item ini gratis dan tidak perlu QRIS.');
  await addDoc(collection(db, 'qris_orders'), {
    uid: profile.uid,
    username: profile.username,
    itemType: item.itemType,
    itemId: item.itemId.slice(0, 48),
    itemName: item.itemName.slice(0, 48),
    ...(item.itemType === 'emote'
      ? { emoteId: item.itemId, emoteName: item.itemName }
      : {}),
    amountIdr: Math.floor(item.amountIdr),
    senderNote: senderNote.trim().slice(0, 80) || 'Transfer QRIS',
    status: 'pending',
    createdAt: serverTimestamp(),
  });
}

export async function submitQrisOrder(
  profile: PlayerProfile,
  emoteId: EmoteId,
  senderNote: string
): Promise<void> {
  const def = getEmoteDef(emoteId);
  if (def.priceIdr <= 0) throw new Error('Emote ini sudah gratis!');
  await submitQrisItemOrder(
    profile,
    {
      itemType: 'emote',
      itemId: def.id,
      itemName: def.name,
      amountIdr: def.priceIdr,
    },
    senderNote
  );
}

export function subscribeMyQrisOrders(
  uid: string,
  cb: (orders: QrisOrderDoc[]) => void
): () => void {
  const q = query(collection(db, 'qris_orders'), where('uid', '==', uid), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapQrisOrderDoc(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export function subscribeAllQrisOrders(cb: (orders: QrisOrderDoc[]) => void): () => void {
  const q = query(collection(db, 'qris_orders'), limit(80));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) =>
        mapQrisOrderDoc(d.id, d.data() as Record<string, unknown>)
      );
      list.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (b.status === 'pending' && a.status !== 'pending') return 1;
        return b.createdAtMs - a.createdAtMs;
      });
      cb(list);
    },
    () => cb([])
  );
}

export async function approveQrisOrder(order: QrisOrderDoc): Promise<void> {
  const userRef = doc(db, 'users', order.uid, 'public', 'profile');
  const snap = await getDoc(userRef);
  const data = snap.exists() ? snap.data() : {};

  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (order.itemType === 'skin') {
    const cur = Array.isArray(data.ownedSkins)
      ? (data.ownedSkins as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    updatePayload.ownedSkins = Array.from(new Set([...cur, 'default', order.itemId]));
  } else if (order.itemType === 'nick_style') {
    const cur = Array.isArray(data.ownedNickStyles)
      ? (data.ownedNickStyles as string[]).filter((e) => typeof e === 'string')
      : ['default'];
    updatePayload.ownedNickStyles = Array.from(new Set([...cur, 'default', order.itemId]));
  } else {
    const cur = Array.isArray(data.ownedEmotes)
      ? (data.ownedEmotes as string[]).filter((e) => typeof e === 'string')
      : ['wave'];
    updatePayload.ownedEmotes = Array.from(
      new Set([...cur, 'wave', order.itemId || order.emoteId || 'wave'])
    );
  }

  const batch = writeBatch(db);
  batch.update(userRef, updatePayload);
  batch.update(doc(db, 'qris_orders', order.id), {
    status: 'approved',
    reviewedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function rejectQrisOrder(orderId: string): Promise<void> {
  await updateDoc(doc(db, 'qris_orders', orderId), {
    status: 'rejected',
    reviewedAt: serverTimestamp(),
  });
}

// ============================================================
// WEEKLY TOP 10 SEASON RESET & REWARD CLAIMS
// ============================================================

export function subscribeMySeasonClaims(
  uid: string,
  cb: (claims: SeasonClaimDoc[]) => void
): () => void {
  const q = query(collection(db, 'season_claims'), where('uid', '==', uid), limit(15));
  return onSnapshot(
    q,
    (snap) => {
      const list: SeasonClaimDoc[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        if (data.claimed === true) continue;
        list.push({
          id: d.id,
          seasonKey: String(data.seasonKey || ''),
          seasonLabel: String(data.seasonLabel || 'Musim Lalu'),
          uid: String(data.uid || uid),
          mode: data.mode === 'rush' ? 'rush' : 'classic',
          rank: Number(data.rank || 10),
          trophies: Number(data.trophies || 0),
          coins: Number(data.coins || 0),
          crystals: Number(data.crystals || 0),
          claimed: false,
          createdAtMs: Number(data.createdAtMs || Date.now()),
        });
      }
      cb(list);
    },
    () => cb([])
  );
}

export async function claimSeasonReward(
  profile: PlayerProfile,
  claim: SeasonClaimDoc
): Promise<Partial<PlayerProfile>> {
  const nextTrophies = Math.min(1000000, profile.trophies + Math.max(0, claim.trophies));
  const nextCoins = Math.min(10000000, profile.coins + Math.max(0, claim.coins));
  const nextCrystals = Math.min(10000000, profile.crystals + Math.max(0, claim.crystals));
  const prevBest = profile.topBestRank ?? null;
  const topBestRank = prevBest === null ? claim.rank : Math.min(prevBest, claim.rank);
  const top10Count = (profile.top10Count ?? 0) + 1;

  const batch = writeBatch(db);
  batch.update(doc(db, 'season_claims', claim.id), { claimed: true });
  batch.update(doc(db, 'users', profile.uid, 'public', 'profile'), {
    trophies: nextTrophies,
    coins: nextCoins,
    crystals: nextCrystals,
    topBestRank,
    top10Count,
    lastSeasonLabel: claim.seasonLabel.slice(0, 40),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  return {
    trophies: nextTrophies,
    coins: nextCoins,
    crystals: nextCrystals,
    topBestRank,
    top10Count,
    lastSeasonLabel: claim.seasonLabel,
  };
}

export async function executeWeeklySeasonReset(
  currentEvents: GlobalEventsConfig
): Promise<{ seasonLabel: string; classicCount: number; rushCount: number }> {
  const now = Date.now();
  const seasonKey = getCurrentSeasonKey(now);
  const seasonLabel = getSeasonLabel(now);

  const [classicSnap, rushSnap] = await Promise.all([
    getDocs(query(collection(db, 'scores_classic'), orderBy('score', 'desc'), limit(30))),
    getDocs(query(collection(db, 'scores_rush'), where('height', '==', 80), limit(40))),
  ]);

  const classicSorted = classicSnap.docs
    .map((d) => ({ id: d.id, data: d.data() }))
    .sort((a, b) => Number(b.data.score || 0) - Number(a.data.score || 0));
  const rushSorted = rushSnap.docs
    .map((d) => ({ id: d.id, data: d.data() }))
    .sort((a, b) => Number(a.data.timeMs || 999999) - Number(b.data.timeMs || 999999));

  const classicWinners: SeasonArchiveWinner[] = [];
  const rushWinners: SeasonArchiveWinner[] = [];
  const batch = writeBatch(db);

  classicSorted.slice(0, 10).forEach((row, idx) => {
    const rank = idx + 1;
    const reward = getSeasonRewardForRank(rank);
    const uid = String(row.data.uid || row.id);
    const name = String(row.data.playerName || 'Ninja');
    classicWinners.push({
      uid,
      name,
      rank,
      value: Number(row.data.score || 0),
      mode: 'classic',
      trophiesAwarded: reward.trophies,
      coinsAwarded: reward.coins,
      crystalsAwarded: reward.crystals,
    });
    const claimId = `${seasonKey}_classic_${uid}`;
    batch.set(doc(db, 'season_claims', claimId), {
      seasonKey,
      seasonLabel,
      uid,
      mode: 'classic',
      rank,
      trophies: reward.trophies,
      coins: reward.coins,
      crystals: reward.crystals,
      claimed: false,
      createdAtMs: now,
    });
  });

  rushSorted.slice(0, 10).forEach((row, idx) => {
    const rank = idx + 1;
    const reward = getSeasonRewardForRank(rank);
    const uid = String(row.data.uid || row.id);
    const name = String(row.data.playerName || 'Ninja');
    rushWinners.push({
      uid,
      name,
      rank,
      value: Number(row.data.timeMs || 0),
      mode: 'rush',
      trophiesAwarded: reward.trophies,
      coinsAwarded: reward.coins,
      crystalsAwarded: reward.crystals,
    });
    const claimId = `${seasonKey}_rush_${uid}`;
    batch.set(doc(db, 'season_claims', claimId), {
      seasonKey,
      seasonLabel,
      uid,
      mode: 'rush',
      rank,
      trophies: reward.trophies,
      coins: reward.coins,
      crystals: reward.crystals,
      claimed: false,
      createdAtMs: now,
    });
  });

  const archive: SeasonArchiveDoc = {
    seasonKey,
    label: seasonLabel,
    resetAtMs: now,
    classicWinners,
    rushWinners,
  };
  batch.set(doc(db, 'season_archives', seasonKey), archive);

  // Clear scores for the new weekly season
  for (const row of classicSnap.docs) {
    batch.delete(row.ref);
  }
  for (const row of rushSnap.docs) {
    batch.delete(row.ref);
  }

  await batch.commit();

  // Save lastResetSeasonKey so Friday reminder updates
  await updateGlobalEvents({
    ...currentEvents,
    lastResetSeasonKey: seasonKey,
  });

  // Automatically post winner summary news
  const topClassic = classicWinners.slice(0, 3).map((w) => `#${w.rank} ${w.name}`).join(', ') || '-';
  const topRush = rushWinners.slice(0, 3).map((w) => `#${w.rank} ${w.name}`).join(', ') || '-';
  await publishNews({
    title: `Juara ${seasonLabel}!`,
    body: `Papan skor mingguan telah direset!\n\nKlasik Top 3: ${topClassic}\nKilat Puncak Top 3: ${topRush}\n\nPara Top 10 silakan klaim hadiah Trofi, Koin & Crystal di layar lobi!`,
    imageDataUrl: null,
    durationMs: 3 * 24 * 60 * 60 * 1000,
  });

  return {
    seasonLabel,
    classicCount: classicWinners.length,
    rushCount: rushWinners.length,
  };
}

// ============================================================
// WALLET CURRENCIES & SKIN SHOP
// ============================================================

export async function addWalletCurrency(
  profile: PlayerProfile,
  delta: {
    coins?: number;
    crystals?: number;
    snowflakes?: number;
    eventTokens?: number;
    souls?: number;
  }
): Promise<{
  coins: number;
  crystals: number;
  snowflakes: number;
  eventTokens: number;
  souls: number;
}> {
  const addC = Math.max(0, Math.floor(delta.coins || 0));
  const addCr = Math.max(0, Math.floor(delta.crystals || 0));
  const addSn = Math.max(0, Math.floor(delta.snowflakes || 0));
  const addEt = Math.max(0, Math.floor(delta.eventTokens || 0));
  const addSo = Math.max(0, Math.floor(delta.souls || 0));
  if (addC === 0 && addCr === 0 && addSn === 0 && addEt === 0 && addSo === 0) {
    return {
      coins: profile.coins,
      crystals: profile.crystals,
      snowflakes: profile.snowflakes,
      eventTokens: profile.eventTokens || 0,
      souls: profile.souls || 0,
    };
  }

  const ref = doc(db, 'users', profile.uid, 'public', 'profile');
  let curC = profile.coins;
  let curCr = profile.crystals;
  let curSn = profile.snowflakes;
  let curEt = profile.eventTokens || 0;
  let curSo = profile.souls || 0;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      curC = Math.max(0, Math.floor(Number(d.coins || 0)));
      curCr = Math.max(0, Math.floor(Number(d.crystals || 0)));
      curSn = Math.max(0, Math.floor(Number(d.snowflakes || 0)));
      curEt = Math.max(0, Math.floor(Number(d.eventTokens || 0)));
      curSo = Math.max(0, Math.floor(Number(d.souls || 0)));
    }
  } catch {
    // fallback
  }

  const next = {
    coins: Math.min(10000000, curC + addC),
    crystals: Math.min(10000000, curCr + addCr),
    snowflakes: Math.min(10000000, curSn + addSn),
    eventTokens: Math.min(10000000, curEt + addEt),
    souls: Math.min(10000000, curSo + addSo),
  };

  try {
    await updateDoc(ref, {
      ...next,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // offline tolerance
  }
  return next;
}

export async function buyNinjaSkin(
  profile: PlayerProfile,
  skin: NinjaSkinDef
): Promise<Partial<PlayerProfile>> {
  if (skin.gmOnly && !profile.isGameMaster) {
    throw new Error('Skin ini eksklusif hanya untuk Game Master.');
  }
  if (isSkinUnlocked(skin.id, profile.ownedSkins, profile.isGameMaster)) {
    return equipNinjaSkin(profile, skin.id);
  }

  let coins = profile.coins;
  let crystals = profile.crystals;
  let snowflakes = profile.snowflakes;
  let eventTokens = profile.eventTokens || 0;
  let souls = profile.souls || 0;

  if (skin.currency === 'coins') {
    if (coins < skin.price) throw new Error(`Koin kurang! Butuh ${skin.price} Koin.`);
    coins -= skin.price;
  } else if (skin.currency === 'crystals') {
    if (crystals < skin.price) throw new Error(`Crystal kurang! Butuh ${skin.price} Crystal.`);
    crystals -= skin.price;
  } else if (skin.currency === 'snowflakes') {
    if (snowflakes < skin.price) throw new Error(`Keping Salju kurang! Butuh ${skin.price} ❄.`);
    snowflakes -= skin.price;
  } else if (skin.currency === 'event_tokens') {
    if (eventTokens < skin.price) throw new Error(`Token Event kurang! Butuh ${skin.price} Token.`);
    eventTokens -= skin.price;
  } else if (skin.currency === 'souls') {
    if (souls < skin.price) throw new Error(`Soul kurang! Butuh ${skin.price} Soul.`);
    souls -= skin.price;
  }

  const ownedSkins = Array.from(new Set([...profile.ownedSkins, 'default', skin.id]));
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    coins,
    crystals,
    snowflakes,
    eventTokens,
    souls,
    ownedSkins,
    equippedSkin: skin.id,
    updatedAt: serverTimestamp(),
  });

  return {
    coins,
    crystals,
    snowflakes,
    eventTokens,
    souls,
    ownedSkins,
    equippedSkin: skin.id,
  };
}

export async function equipNinjaSkin(
  profile: PlayerProfile,
  skinId: NinjaSkinId
): Promise<Partial<PlayerProfile>> {
  const skin = getNinjaSkin(skinId);
  if (!isSkinUnlocked(skin.id, profile.ownedSkins, profile.isGameMaster)) {
    throw new Error('Skin belum dimiliki.');
  }
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    equippedSkin: skin.id,
    updatedAt: serverTimestamp(),
  });
  return { equippedSkin: skin.id };
}

// ============================================================
// NICKNAME STYLES SHOP (Solid Coins & 3-Color Gradients)
// ============================================================

export async function buyNickStyle(
  profile: PlayerProfile,
  style: NickStyleDef
): Promise<Partial<PlayerProfile>> {
  const owned = profile.ownedNickStyles ?? ['default'];
  if (isNickStyleUnlocked(style.id, owned, profile.isGameMaster)) {
    return equipNickStyle(profile, style.id);
  }
  if (style.currency === 'idr') {
    throw new Error('Gaya nama ini dibeli melalui QRIS.');
  }
  let coins = profile.coins;
  if (style.currency === 'coins') {
    if (coins < style.price) throw new Error(`Koin kurang! Butuh ${style.price} Koin.`);
    coins -= style.price;
  }
  const ownedNickStyles = Array.from(new Set([...owned, 'default', style.id]));
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    coins,
    ownedNickStyles,
    equippedNickStyle: style.id,
    updatedAt: serverTimestamp(),
  });
  return { coins, ownedNickStyles, equippedNickStyle: style.id };
}

export async function equipNickStyle(
  profile: PlayerProfile,
  styleId: string
): Promise<Partial<PlayerProfile>> {
  const def = getNickStyleDef(styleId);
  const owned = profile.ownedNickStyles ?? ['default'];
  if (!isNickStyleUnlocked(def.id, owned, profile.isGameMaster)) {
    throw new Error('Gaya nama belum dimiliki.');
  }
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    equippedNickStyle: def.id,
    updatedAt: serverTimestamp(),
  });
  return { equippedNickStyle: def.id };
}

