import {
  collection,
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
} from 'firebase/firestore';
import { OperationType, auth, db, handleFirestoreError } from '../firebase';
import { rankLeaderboard, rankRushLeaderboard } from '../game/logic';
import { SpecialTitleId, getTitleRank, isValidSpecialTitle } from '../game/ranks';
import {
  LEADERBOARD_LIMIT,
  BiomeId,
  LeaderboardEntry,
  RushLeaderboardEntry,
  Side,
} from '../game/types';

export const SUMMIT_RUSH_HEIGHT = 80;
export const DUEL_SUMMIT_HEIGHT = 100;

export interface DuelRoomData {
  roomId: string;
  status: 'waiting' | 'countdown' | 'playing' | 'finished' | 'cancelled';
  isPublicMatchmaking: boolean;
  seed: number;
  summitHeight: number;
  hostUid: string;
  hostName: string;
  guestUid: string | null;
  guestName: string | null;
  winnerUid: string | null;
  startedAtMs: number | null;
}

export interface DuelPlayerData {
  uid: string;
  name: string;
  role: 'host' | 'guest';
  height: number;
  side: Side;
  stunUntilMs: number;
  hits: number;
  finishedAtMs: number | null;
  skin?: string;
  emoteId?: string | null;
  emoteSeq?: number;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function generateSeed(): number {
  return Math.floor(100000 + Math.random() * 89999999);
}

async function enrichEntriesWithLiveProfiles<
  T extends {
    uid?: string;
    name: string;
    title?: string;
    trophies?: number;
    specialTitle?: SpecialTitleId | null;
    isGameMaster?: boolean;
    nickStyle?: string | null;
  }
>(entries: T[]): Promise<T[]> {
  if (!auth.currentUser || entries.length === 0) {
    return entries;
  }

  const uidSet = new Set<string>();
  for (const e of entries) {
    if (e.uid) uidSet.add(e.uid);
  }
  if (uidSet.size === 0) return entries;

  const profileMap = new Map<
    string,
    {
      name: string;
      title: string;
      trophies: number;
      specialTitle: SpecialTitleId | null;
      isGameMaster: boolean;
      nickStyle: string | null;
    }
  >();
  await Promise.all(
    Array.from(uidSet).map(async (uid) => {
      try {
        const snap = await getDoc(doc(db, 'users', uid, 'public', 'profile'));
        if (!snap.exists()) return;
        const data = snap.data();
        const isGM = Boolean(data.isGameMaster);
        const trophies = Math.max(0, Math.floor(Number(data.trophies || 0)));
        const specialTitle = isValidSpecialTitle(data.specialTitle) ? data.specialTitle : null;
        const rank = getTitleRank(trophies, isGM, specialTitle);
        const liveName = String(data.username || data.displayName || '').trim().slice(0, 16);
        const nickStyle = typeof data.equippedNickStyle === 'string' ? data.equippedNickStyle : null;
        profileMap.set(uid, {
          name: liveName,
          title: rank.label,
          trophies,
          specialTitle,
          isGameMaster: isGM,
          nickStyle,
        });
      } catch {
        // Ignore single profile read failure and keep stored fallback
      }
    })
  );

  return entries.map((entry) => {
    const live = entry.uid ? profileMap.get(entry.uid) : undefined;
    if (!live) return entry;
    return {
      ...entry,
      name: live.name || entry.name,
      title: live.title,
      trophies: live.trophies,
      specialTitle: live.specialTitle,
      isGameMaster: live.isGameMaster,
      nickStyle: live.nickStyle,
    };
  });
}

// --- Cloud Leaderboards (Top 20 Unique Players, Personal Best Only; Top 10 Season Rewards) ---
export async function fetchCloudClassicLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'scores_classic';
  try {
    const q = query(
      collection(db, path),
      where('score', '>=', 1),
      orderBy('score', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    const raw: LeaderboardEntry[] = snap.docs.map((d) => {
      const data = d.data();
      const isGameMaster = Boolean(data.isGameMaster);
      const rawTitle = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined;
      return {
        id: d.id,
        uid: typeof data.uid === 'string' ? data.uid : undefined,
        name: String(data.playerName || 'NINJA'),
        score: Number(data.score || 0),
        height: Number(data.height || 0),
        bestCombo: Number(data.bestCombo || 0),
        biome: (data.biome === 'moonlit' || data.biome === 'crimson' ? data.biome : 'dusk') as BiomeId,
        title: rawTitle,
        isGameMaster,
        createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
    const deduped = rankLeaderboard(raw, LEADERBOARD_LIMIT);
    return await enrichEntriesWithLiveProfiles(deduped);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCloudClassicScore(payload: {
  uid: string;
  playerName: string;
  score: number;
  height: number;
  bestCombo: number;
  biome: BiomeId;
  title?: string;
  isGameMaster?: boolean;
}): Promise<{ id: string; updated: boolean }> {
  const path = `scores_classic/${payload.uid}`;
  const docRef = doc(db, 'scores_classic', payload.uid);
  const safeScore = Math.min(500000, Math.max(1, Math.round(payload.score)));
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const existingScore = Number(existingSnap.data().score || 0);
      if (safeScore <= existingScore) {
        return { id: payload.uid, updated: false };
      }
    }

    const safeTitle = (payload.title || (payload.isGameMaster ? 'Game Master' : 'Pemula Bayangan'))
      .trim()
      .slice(0, 24);

    await setDoc(docRef, {
      uid: payload.uid,
      playerName: payload.playerName.trim().slice(0, 16) || 'NINJA',
      score: safeScore,
      height: Math.min(50000, Math.max(1, Math.round(payload.height))),
      bestCombo: Math.min(50000, Math.max(0, Math.round(payload.bestCombo))),
      biome: payload.biome,
      title: safeTitle,
      isGameMaster: Boolean(payload.isGameMaster),
      createdAt: serverTimestamp(),
    });
    return { id: payload.uid, updated: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudRushLeaderboard(): Promise<RushLeaderboardEntry[]> {
  const path = 'scores_rush';
  try {
    // Query equality filter only (no composite index required), then deduplicate & sort fastest Top 20
    const q = query(
      collection(db, path),
      where('height', '==', SUMMIT_RUSH_HEIGHT),
      limit(100)
    );
    const snap = await getDocs(q);
    const raw: RushLeaderboardEntry[] = snap.docs.map((d) => {
      const data = d.data();
      const isGameMaster = Boolean(data.isGameMaster);
      const rawTitle = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : undefined;
      return {
        id: d.id,
        uid: typeof data.uid === 'string' ? data.uid : undefined,
        name: String(data.playerName || 'NINJA'),
        timeMs: Number(data.timeMs || 60000),
        height: Number(data.height || SUMMIT_RUSH_HEIGHT),
        bestCombo: Number(data.bestCombo || 0),
        title: rawTitle,
        isGameMaster,
        createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
    const deduped = rankRushLeaderboard(raw, LEADERBOARD_LIMIT);
    return await enrichEntriesWithLiveProfiles(deduped);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCloudRushScore(payload: {
  uid: string;
  playerName: string;
  timeMs: number;
  bestCombo: number;
  title?: string;
  isGameMaster?: boolean;
}): Promise<{ id: string; updated: boolean }> {
  const path = `scores_rush/${payload.uid}`;
  const docRef = doc(db, 'scores_rush', payload.uid);
  const safeTimeMs = Math.min(600000, Math.max(1000, Math.round(payload.timeMs)));
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      const existingTimeMs = Number(existingSnap.data().timeMs || 600000);
      if (safeTimeMs >= existingTimeMs) {
        return { id: payload.uid, updated: false };
      }
    }

    const safeTitle = (payload.title || (payload.isGameMaster ? 'Game Master' : 'Pemula Bayangan'))
      .trim()
      .slice(0, 24);

    await setDoc(docRef, {
      uid: payload.uid,
      playerName: payload.playerName.trim().slice(0, 16) || 'NINJA',
      timeMs: safeTimeMs,
      height: SUMMIT_RUSH_HEIGHT,
      bestCombo: Math.min(5000, Math.max(0, Math.round(payload.bestCombo))),
      title: safeTitle,
      isGameMaster: Boolean(payload.isGameMaster),
      createdAt: serverTimestamp(),
    });
    return { id: payload.uid, updated: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Duel Kembar Multiplayer Rooms ---
export async function createDuelRoom(
  hostUid: string,
  hostName: string,
  isPublicMatchmaking: boolean,
  hostSkin: string = 'default'
): Promise<DuelRoomData> {
  const roomId = generateRoomCode();
  const safeName = hostName.trim().slice(0, 20) || 'NINJA';
  const safeSkin = (hostSkin || 'default').slice(0, 64);
  const seed = generateSeed();
  const roomRef = doc(db, 'duel_rooms', roomId);

  try {
    await setDoc(roomRef, {
      roomId,
      status: 'waiting',
      isPublicMatchmaking,
      seed,
      summitHeight: DUEL_SUMMIT_HEIGHT,
      hostUid,
      hostName: safeName,
      guestUid: null,
      guestName: null,
      winnerUid: null,
      startedAtMs: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'duel_rooms', roomId, 'players', hostUid), {
      uid: hostUid,
      name: safeName,
      role: 'host',
      height: 0,
      side: 'left',
      stunUntilMs: 0,
      hits: 0,
      finishedAtMs: null,
      skin: safeSkin,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, roomRef.path);
  }

  return {
    roomId,
    status: 'waiting',
    isPublicMatchmaking,
    seed,
    summitHeight: DUEL_SUMMIT_HEIGHT,
    hostUid,
    hostName: safeName,
    guestUid: null,
    guestName: null,
    winnerUid: null,
    startedAtMs: null,
  };
}

export async function joinDuelRoomByCode(
  rawCode: string,
  guestUid: string,
  guestName: string,
  guestSkin: string = 'default'
): Promise<DuelRoomData> {
  const roomId = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (roomId.length < 4 || roomId.length > 10) {
    throw new Error('Kode room tidak valid.');
  }

  const roomRef = doc(db, 'duel_rooms', roomId);
  let snap;
  try {
    snap = await getDoc(roomRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, roomRef.path);
  }

  if (!snap.exists()) {
    throw new Error('Room tidak ditemukan.');
  }

  const data = snap.data() as DuelRoomData;
  if (data.hostUid === guestUid) {
    return data;
  }
  if (data.status !== 'waiting') {
    throw new Error('Room sudah penuh atau sudah dimulai.');
  }

  const safeName = guestName.trim().slice(0, 20) || 'NINJA';
  const safeSkin = (guestSkin || 'default').slice(0, 64);
  const startedAtMs = Date.now() + 3400; // 3-2-1-GAS countdown

  try {
    await updateDoc(roomRef, {
      guestUid,
      guestName: safeName,
      status: 'countdown',
      startedAtMs,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'duel_rooms', roomId, 'players', guestUid), {
      uid: guestUid,
      name: safeName,
      role: 'guest',
      height: 0,
      side: 'left',
      stunUntilMs: 0,
      hits: 0,
      finishedAtMs: null,
      skin: safeSkin,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, roomRef.path);
  }

  return {
    ...data,
    guestUid,
    guestName: safeName,
    status: 'countdown',
    startedAtMs,
  };
}

export async function findOrCreateQuickDuel(
  uid: string,
  playerName: string,
  playerSkin: string = 'default'
): Promise<{ room: DuelRoomData; joinedExisting: boolean }> {
  const path = 'duel_rooms';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'waiting'),
      where('isPublicMatchmaking', '==', true),
      limit(10)
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data() as DuelRoomData;
      if (data.hostUid !== uid) {
        const joined = await joinDuelRoomByCode(data.roomId, uid, playerName, playerSkin);
        return { room: joined, joinedExisting: true };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const created = await createDuelRoom(uid, playerName, true, playerSkin);
  return { room: created, joinedExisting: false };
}

export async function markDuelRoomPlaying(roomId: string): Promise<void> {
  const roomRef = doc(db, 'duel_rooms', roomId);
  try {
    await updateDoc(roomRef, {
      status: 'playing',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if peer already transitioned room to playing
  }
}

export async function cancelDuelRoom(roomId: string): Promise<void> {
  const roomRef = doc(db, 'duel_rooms', roomId);
  try {
    await updateDoc(roomRef, {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Safe no-op if already started/cancelled
  }
}

export async function declareDuelWinner(roomId: string, winnerUid: string): Promise<void> {
  const roomRef = doc(db, 'duel_rooms', roomId);
  try {
    await updateDoc(roomRef, {
      status: 'finished',
      winnerUid,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Safe no-op if opponent already finalized win
  }
}

export async function pushDuelPlayerState(
  roomId: string,
  uid: string,
  payload: {
    name: string;
    height: number;
    side: Side;
    stunUntilMs: number;
    hits: number;
    finishedAtMs: number | null;
    skin?: string;
    emoteId?: string | null;
    emoteSeq?: number;
  }
): Promise<void> {
  const ref = doc(db, 'duel_rooms', roomId, 'players', uid);
  try {
    const updatePayload: Record<string, unknown> = {
      name: payload.name.trim().slice(0, 20) || 'NINJA',
      height: Math.min(200, Math.max(0, Math.round(payload.height))),
      side: payload.side,
      stunUntilMs: Math.max(0, Math.round(payload.stunUntilMs)),
      hits: Math.max(0, Math.round(payload.hits)),
      finishedAtMs: payload.finishedAtMs ? Math.round(payload.finishedAtMs) : null,
      skin: (payload.skin || 'default').slice(0, 64),
      updatedAt: serverTimestamp(),
    };
    if (payload.emoteId !== undefined) {
      updatePayload.emoteId = payload.emoteId ? String(payload.emoteId).slice(0, 24) : null;
    }
    if (payload.emoteSeq !== undefined) {
      updatePayload.emoteSeq = Math.max(0, Math.floor(payload.emoteSeq));
    }
    await updateDoc(ref, updatePayload);
  } catch {
    // Throttle/transient drop ignored; next climb resyncs full height/side
  }
}

export function subscribeDuelRoom(
  roomId: string,
  onRoom: (room: DuelRoomData | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'duel_rooms', roomId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
        return;
      }
      onRoom(snap.data() as DuelRoomData);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, ref.path);
    }
  );
}

export function subscribeDuelPlayers(
  roomId: string,
  onPlayers: (players: DuelPlayerData[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `duel_rooms/${roomId}/players`;
  return onSnapshot(
    query(collection(db, path), limit(4)),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as DuelPlayerData);
      onPlayers(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
