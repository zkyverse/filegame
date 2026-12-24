import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { DEFAULT_GLOBAL_EVENTS, GlobalEventsConfig } from '../game/events';
import { SpecialTitleId, isValidSpecialTitle } from '../game/ranks';
import { NinjaSkinDef, NinjaSkinId, getNinjaSkin, isSkinUnlocked } from '../game/skins';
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

// ============================================================
// GLOBAL EVENTS (Coin Rain 3x GM / 2x Fri Auto, Snow Theme)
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
      cb({
        coinRainEnabled: Boolean(d.coinRainEnabled),
        coinRainUntilMs: typeof d.coinRainUntilMs === 'number' ? d.coinRainUntilMs : null,
        snowEnabled: Boolean(d.snowEnabled),
        snowUntilMs: typeof d.snowUntilMs === 'number' ? d.snowUntilMs : null,
      });
    },
    () => cb(DEFAULT_GLOBAL_EVENTS)
  );
}

export async function updateGlobalEvents(next: GlobalEventsConfig): Promise<void> {
  await setDoc(doc(db, 'global_config', 'events'), {
    coinRainEnabled: Boolean(next.coinRainEnabled),
    coinRainUntilMs: next.coinRainUntilMs ?? null,
    snowEnabled: Boolean(next.snowEnabled),
    snowUntilMs: next.snowUntilMs ?? null,
    updatedAt: serverTimestamp(),
  });
}

// ============================================================
// GM NEWS BROADCASTS (with optional gallery photo & auto expiry)
// ============================================================

function toMillis(val: unknown): number {
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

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
          // Silently auto-delete expired news when GM views the board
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
    // Non-fatal if target profile doc no longer exists
  }
}

// ============================================================
// WALLET CURRENCIES & SKIN SHOP
// ============================================================

export async function addWalletCurrency(
  profile: PlayerProfile,
  delta: { coins?: number; crystals?: number; snowflakes?: number }
): Promise<{ coins: number; crystals: number; snowflakes: number }> {
  const addC = Math.max(0, Math.floor(delta.coins || 0));
  const addCr = Math.max(0, Math.floor(delta.crystals || 0));
  const addSn = Math.max(0, Math.floor(delta.snowflakes || 0));
  if (addC === 0 && addCr === 0 && addSn === 0) {
    return {
      coins: profile.coins,
      crystals: profile.crystals,
      snowflakes: profile.snowflakes,
    };
  }

  const ref = doc(db, 'users', profile.uid, 'public', 'profile');
  let curC = profile.coins;
  let curCr = profile.crystals;
  let curSn = profile.snowflakes;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const d = snap.data();
      curC = Math.max(0, Math.floor(Number(d.coins || 0)));
      curCr = Math.max(0, Math.floor(Number(d.crystals || 0)));
      curSn = Math.max(0, Math.floor(Number(d.snowflakes || 0)));
    }
  } catch {
    // fallback to cached profile
  }

  const next = {
    coins: Math.min(10000000, curC + addC),
    crystals: Math.min(10000000, curCr + addCr),
    snowflakes: Math.min(10000000, curSn + addSn),
  };

  try {
    await updateDoc(ref, {
      ...next,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal offline tolerance
  }
  return next;
}

export async function buyNinjaSkin(
  profile: PlayerProfile,
  skin: NinjaSkinDef
): Promise<Partial<PlayerProfile>> {
  if (isSkinUnlocked(skin.id, profile.ownedSkins, profile.isGameMaster)) {
    return equipNinjaSkin(profile, skin.id);
  }

  let coins = profile.coins;
  let crystals = profile.crystals;
  let snowflakes = profile.snowflakes;

  if (skin.currency === 'coins') {
    if (coins < skin.price) throw new Error(`Koin kurang! Butuh ${skin.price} Koin.`);
    coins -= skin.price;
  } else if (skin.currency === 'crystals') {
    if (crystals < skin.price) throw new Error(`Crystal kurang! Butuh ${skin.price} Crystal.`);
    crystals -= skin.price;
  } else if (skin.currency === 'snowflakes') {
    if (snowflakes < skin.price) throw new Error(`Keping Salju kurang! Butuh ${skin.price} ❄.`);
    snowflakes -= skin.price;
  }

  const ownedSkins = Array.from(new Set([...profile.ownedSkins, 'default', skin.id]));
  await updateDoc(doc(db, 'users', profile.uid, 'public', 'profile'), {
    coins,
    crystals,
    snowflakes,
    ownedSkins,
    equippedSkin: skin.id,
    updatedAt: serverTimestamp(),
  });

  return {
    coins,
    crystals,
    snowflakes,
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
