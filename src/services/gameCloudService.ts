import {
  addDoc,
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
import { OperationType, db, handleFirestoreError } from '../firebase';
import { BiomeId, LeaderboardEntry, RushLeaderboardEntry, Side } from '../game/types';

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

// --- Cloud Leaderboards ---
export async function fetchCloudClassicLeaderboard(): Promise<LeaderboardEntry[]> {
  const path = 'scores_classic';
  try {
    const q = query(
      collection(db, path),
      where('score', '>=', 1),
      orderBy('score', 'desc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.playerName || 'NINJA'),
        score: Number(data.score || 0),
        height: Number(data.height || 0),
        bestCombo: Number(data.bestCombo || 0),
        biome: (data.biome === 'moonlit' || data.biome === 'crimson' ? data.biome : 'dusk') as BiomeId,
        createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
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
}): Promise<string> {
  const path = 'scores_classic';
  try {
    const ref = await addDoc(collection(db, path), {
      uid: payload.uid,
      playerName: payload.playerName.trim().slice(0, 16) || 'NINJA',
      score: Math.min(500000, Math.max(1, Math.round(payload.score))),
      height: Math.min(50000, Math.max(1, Math.round(payload.height))),
      bestCombo: Math.min(50000, Math.max(0, Math.round(payload.bestCombo))),
      biome: payload.biome,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCloudRushLeaderboard(): Promise<RushLeaderboardEntry[]> {
  const path = 'scores_rush';
  try {
    const q = query(
      collection(db, path),
      where('height', '==', SUMMIT_RUSH_HEIGHT),
      orderBy('timeMs', 'asc'),
      limit(15)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.playerName || 'NINJA'),
        timeMs: Number(data.timeMs || 60000),
        height: Number(data.height || SUMMIT_RUSH_HEIGHT),
        bestCombo: Number(data.bestCombo || 0),
        createdAt: data.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitCloudRushScore(payload: {
  uid: string;
  playerName: string;
  timeMs: number;
  bestCombo: number;
}): Promise<string> {
  const path = 'scores_rush';
  try {
    const ref = await addDoc(collection(db, path), {
      uid: payload.uid,
      playerName: payload.playerName.trim().slice(0, 16) || 'NINJA',
      timeMs: Math.min(600000, Math.max(1000, Math.round(payload.timeMs))),
      height: SUMMIT_RUSH_HEIGHT,
      bestCombo: Math.min(5000, Math.max(0, Math.round(payload.bestCombo))),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Duel Kembar Multiplayer Rooms ---
export async function createDuelRoom(
  hostUid: string,
  hostName: string,
  isPublicMatchmaking: boolean
): Promise<DuelRoomData> {
  const roomId = generateRoomCode();
  const safeName = hostName.trim().slice(0, 20) || 'NINJA';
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
  guestName: string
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
  playerName: string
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
        const joined = await joinDuelRoomByCode(data.roomId, uid, playerName);
        return { room: joined, joinedExisting: true };
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const created = await createDuelRoom(uid, playerName, true);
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
  }
): Promise<void> {
  const ref = doc(db, 'duel_rooms', roomId, 'players', uid);
  try {
    await updateDoc(ref, {
      name: payload.name.trim().slice(0, 20) || 'NINJA',
      height: Math.min(200, Math.max(0, Math.round(payload.height))),
      side: payload.side,
      stunUntilMs: Math.max(0, Math.round(payload.stunUntilMs)),
      hits: Math.max(0, Math.round(payload.hits)),
      finishedAtMs: payload.finishedAtMs ? Math.round(payload.finishedAtMs) : null,
      updatedAt: serverTimestamp(),
    });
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
