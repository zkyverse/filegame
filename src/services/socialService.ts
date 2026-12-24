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
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  GUILD_MAX_MEMBERS,
  GUILD_WAR_LOSS_EXP,
  GUILD_WAR_MAX_REPS,
  GUILD_WAR_WIN_EXP,
  GuildRole,
  GuildWarRoundSlot,
  MAX_CHAT_MESSAGES,
  computeGuildWarScore,
  createEmptyWarRounds,
  formatGuildTag,
  getGuildLevelInfo,
  makeFriendPairId,
} from '../game/guild';
import { PlayerProfile } from './authService';
import { DUEL_SUMMIT_HEIGHT, DuelRoomData } from './gameCloudService';

export interface FriendRequestItem {
  reqId: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAtMs: number;
}

export interface FriendshipItem {
  pairId: string;
  uids: string[];
  names: Record<string, string>;
  friendUid: string;
  friendName: string;
}

export interface ChatMessageItem {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole?: GuildRole;
  text: string;
  createdAtMs: number;
}

export interface GuildData {
  guildId: string;
  name: string;
  tag: string;
  tagNumber?: number;
  description: string;
  logoDataUrl: string | null;
  leaderUid: string;
  coLeaderUids: string[];
  memberUids: string[];
  memberCount: number;
  exp: number;
  level: number;
  wins: number;
  losses: number;
  createdAtMs: number;
}

export interface GuildMemberItem {
  uid: string;
  name: string;
  role: GuildRole;
  trophies: number;
  isGameMaster: boolean;
}

export interface GuildWarData {
  warId: string;
  guildAId: string;
  guildAName: string;
  guildATag: string;
  guildALogo: string | null;
  guildBId: string;
  guildBName: string;
  guildBTag: string;
  guildBLogo: string | null;
  status: 'pending' | 'active' | 'finished' | 'declined';
  rounds: GuildWarRoundSlot[];
  scoreA: number;
  scoreB: number;
  winnerGuildId: string | null;
  expAwarded: boolean;
  createdByUid: string;
  createdAtMs: number;
}

function genId(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return `${prefix}_${code}_${Date.now().toString(36).slice(-4)}`;
}

// ============================================================
// FRIENDS & PRIVATE CHAT
// ============================================================

export async function sendFriendRequestByNinjaId(
  me: PlayerProfile,
  rawTargetId: string
): Promise<string> {
  const clean = rawTargetId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (clean.length < 3 || clean.length > 16) {
    throw new Error('Masukkan ID Ninja tujuan (3-16 karakter).');
  }
  if (clean === me.usernameLower) {
    throw new Error('Kamu tidak bisa menambahkan diri sendiri.');
  }

  const nameSnap = await getDoc(doc(db, 'usernames', clean));
  if (!nameSnap.exists()) {
    throw new Error('ID Ninja tidak ditemukan.');
  }
  const targetUid = String(nameSnap.data().uid || '');
  const targetName = String(nameSnap.data().username || clean);
  if (!targetUid || targetUid === me.uid) {
    throw new Error('ID Ninja tujuan tidak valid.');
  }

  const pairId = makeFriendPairId(me.uid, targetUid);
  const existingFriend = await getDoc(doc(db, 'friendships', pairId));
  if (existingFriend.exists()) {
    throw new Error(`${targetName} sudah menjadi temanmu.`);
  }

  const reqId = `${me.uid}_${targetUid}`;
  await setDoc(doc(db, 'friend_requests', reqId), {
    reqId,
    fromUid: me.uid,
    fromName: me.username.slice(0, 20),
    toUid: targetUid,
    toName: targetName.slice(0, 20),
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return targetName;
}

export function subscribeIncomingFriendRequests(
  myUid: string,
  cb: (items: FriendRequestItem[]) => void
): () => void {
  const q = query(
    collection(db, 'friend_requests'),
    where('toUid', '==', myUid),
    where('status', '==', 'pending'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      cb(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            reqId: d.id,
            fromUid: String(data.fromUid || ''),
            fromName: String(data.fromName || 'Ninja'),
            toUid: String(data.toUid || ''),
            toName: String(data.toName || 'Ninja'),
            status: 'pending',
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        })
      );
    },
    () => cb([])
  );
}

export async function respondFriendRequest(
  req: FriendRequestItem,
  me: PlayerProfile,
  accept: boolean
): Promise<void> {
  const reqRef = doc(db, 'friend_requests', req.reqId);
  if (!accept) {
    await updateDoc(reqRef, {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
    return;
  }

  const pairId = makeFriendPairId(me.uid, req.fromUid);
  const batch = writeBatch(db);
  batch.set(doc(db, 'friendships', pairId), {
    pairId,
    uids: [me.uid, req.fromUid].sort(),
    names: {
      [me.uid]: me.username.slice(0, 20),
      [req.fromUid]: req.fromName.slice(0, 20),
    },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(reqRef, {
    status: 'accepted',
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export function subscribeFriendships(
  myUid: string,
  cb: (items: FriendshipItem[]) => void
): () => void {
  const q = query(
    collection(db, 'friendships'),
    where('uids', 'array-contains', myUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: FriendshipItem[] = snap.docs.map((d) => {
        const data = d.data();
        const uids = Array.isArray(data.uids) ? (data.uids as string[]) : [];
        const names = (data.names && typeof data.names === 'object'
          ? data.names
          : {}) as Record<string, string>;
        const friendUid = uids.find((u) => u !== myUid) || myUid;
        return {
          pairId: d.id,
          uids,
          names,
          friendUid,
          friendName: names[friendUid] || 'Teman',
        };
      });
      cb(list);
    },
    () => cb([])
  );
}

export async function removeFriendship(pairId: string): Promise<void> {
  await deleteDoc(doc(db, 'friendships', pairId));
}

async function pruneOldChatMessages(colPath: [string, string, string]): Promise<void> {
  try {
    const q = query(
      collection(db, colPath[0], colPath[1], colPath[2]),
      orderBy('createdAt', 'desc'),
      limit(MAX_CHAT_MESSAGES + 25)
    );
    const snap = await getDocs(q);
    if (snap.docs.length <= MAX_CHAT_MESSAGES) return;
    const toDelete = snap.docs.slice(MAX_CHAT_MESSAGES);
    const batch = writeBatch(db);
    for (const d of toDelete) {
      batch.delete(d.ref);
    }
    await batch.commit();
  } catch {
    // Non-fatal: subscription query already caps displayed history at MAX_CHAT_MESSAGES
  }
}

export function subscribeFriendMessages(
  pairId: string,
  cb: (items: ChatMessageItem[]) => void
): () => void {
  const q = query(
    collection(db, 'friend_chats', pairId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(MAX_CHAT_MESSAGES)
  );
  return onSnapshot(
    q,
    (snap) => {
      const msgs = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Ninja'),
            text: String(data.text || ''),
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        })
        .reverse();
      cb(msgs);
    },
    () => cb([])
  );
}

export async function sendFriendMessage(
  pairId: string,
  me: PlayerProfile,
  rawText: string
): Promise<void> {
  const text = rawText.trim().slice(0, 300);
  if (!text) return;
  await addDoc(collection(db, 'friend_chats', pairId, 'messages'), {
    senderUid: me.uid,
    senderName: me.username.slice(0, 20),
    text,
    createdAt: serverTimestamp(),
  });
  void pruneOldChatMessages(['friend_chats', pairId, 'messages']);
}

// ============================================================
// GUILDS, LOGO, ROSTER, ROLES, GUILD CHAT
// ============================================================

function getTimestampMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

function mapGuildDoc(id: string, data: Record<string, unknown>): GuildData {
  const rawTagNum = Number(data.tagNumber);
  const hasTagNum = Number.isFinite(rawTagNum) && rawTagNum >= 1;
  return {
    guildId: id,
    name: String(data.name || 'Guild'),
    tag: hasTagNum ? formatGuildTag(rawTagNum) : String(data.tag || 'GLD'),
    tagNumber: hasTagNum ? Math.floor(rawTagNum) : undefined,
    description: String(data.description || ''),
    logoDataUrl: typeof data.logoDataUrl === 'string' && data.logoDataUrl ? data.logoDataUrl : null,
    leaderUid: String(data.leaderUid || ''),
    coLeaderUids: Array.isArray(data.coLeaderUids) ? (data.coLeaderUids as string[]) : [],
    memberUids: Array.isArray(data.memberUids) ? (data.memberUids as string[]) : [],
    memberCount: Number(data.memberCount || 1),
    exp: Number(data.exp || 0),
    level: Number(data.level || 1),
    wins: Number(data.wins || 0),
    losses: Number(data.losses || 0),
    createdAtMs: getTimestampMs(data.createdAt),
  };
}

function assignFallbackSequentialTags(guilds: GuildData[]): GuildData[] {
  const usedNumbers = new Set<number>();
  for (const g of guilds) {
    if (g.tagNumber && g.tagNumber >= 1) usedNumbers.add(g.tagNumber);
  }
  let cursor = 1;
  const byAge = [...guilds].sort(
    (a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0) || a.guildId.localeCompare(b.guildId)
  );
  const assignedMap = new Map<string, number>();
  for (const g of byAge) {
    if (g.tagNumber && g.tagNumber >= 1) continue;
    while (usedNumbers.has(cursor)) cursor++;
    assignedMap.set(g.guildId, cursor);
    usedNumbers.add(cursor);
    cursor++;
  }
  return guilds.map((g) => {
    const autoNum = g.tagNumber ?? assignedMap.get(g.guildId);
    if (!autoNum) return g;
    return { ...g, tagNumber: autoNum, tag: formatGuildTag(autoNum) };
  });
}

export async function fetchAllGuilds(): Promise<GuildData[]> {
  const q = query(collection(db, 'guilds'), limit(100));
  const snap = await getDocs(q);
  const mapped = assignFallbackSequentialTags(
    snap.docs.map((d) => mapGuildDoc(d.id, d.data() as Record<string, unknown>))
  );
  return mapped.sort((a, b) => b.level - a.level || b.exp - a.exp || b.wins - a.wins);
}

export function subscribeGuild(guildId: string, cb: (g: GuildData | null) => void): () => void {
  return onSnapshot(
    doc(db, 'guilds', guildId),
    (snap) => {
      if (!snap.exists()) {
        cb(null);
        return;
      }
      cb(mapGuildDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    () => cb(null)
  );
}

export function subscribeGuildMembers(
  guildId: string,
  cb: (members: GuildMemberItem[]) => void
): () => void {
  const q = query(collection(db, 'guilds', guildId, 'members'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const roleOrder: Record<GuildRole, number> = { leader: 0, co_leader: 1, member: 2 };
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          const role: GuildRole =
            data.role === 'leader' || data.role === 'co_leader' ? data.role : 'member';
          return {
            uid: d.id,
            name: String(data.name || 'Ninja'),
            role,
            trophies: Number(data.trophies || 0),
            isGameMaster: Boolean(data.isGameMaster),
          };
        })
        .sort((a, b) => roleOrder[a.role] - roleOrder[b.role] || b.trophies - a.trophies);
      cb(list);
    },
    () => cb([])
  );
}

export async function createGuild(
  me: PlayerProfile,
  payload: { name: string; description: string; logoDataUrl: string | null }
): Promise<GuildData> {
  const name = payload.name.trim().slice(0, 24);
  const description = payload.description.trim().slice(0, 120);
  if (name.length < 3) throw new Error('Nama Guild minimal 3 karakter.');

  // Seed next sequential tag number from existing guilds so legacy guilds are counted accurately
  let seedNext = 1;
  try {
    const existingSnap = await getDocs(query(collection(db, 'guilds'), limit(200)));
    let maxNum = 0;
    for (const d of existingSnap.docs) {
      const n = Number(d.data().tagNumber || 0);
      if (Number.isFinite(n) && n > maxNum) maxNum = Math.floor(n);
    }
    seedNext = Math.max(maxNum, existingSnap.docs.length) + 1;
  } catch {
    seedNext = 1;
  }

  const guildId = genId('GLD').replace(/[^a-zA-Z0-9_\-]/g, '');
  const counterRef = doc(db, 'counters', 'guilds');

  const assignedTagNumber = await runTransaction(db, async (tx) => {
    const counterSnap = await tx.get(counterRef);
    const currentNext = counterSnap.exists() ? Number(counterSnap.data().nextNumber || 1) : 1;
    const assigned = Math.max(currentNext, seedNext);
    const autoTag = formatGuildTag(assigned);

    tx.set(counterRef, {
      nextNumber: assigned + 1,
      updatedAt: serverTimestamp(),
    });
    tx.set(doc(db, 'guilds', guildId), {
      guildId,
      name,
      tag: autoTag,
      tagNumber: assigned,
      description,
      logoDataUrl: payload.logoDataUrl || null,
      leaderUid: me.uid,
      coLeaderUids: [],
      memberUids: [me.uid],
      memberCount: 1,
      exp: 0,
      level: 1,
      wins: 0,
      losses: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.set(doc(db, 'guilds', guildId, 'members', me.uid), {
      uid: me.uid,
      name: me.username.slice(0, 20),
      role: 'leader',
      trophies: me.trophies,
      isGameMaster: me.isGameMaster,
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.update(doc(db, 'users', me.uid, 'public', 'profile'), {
      guildId,
      updatedAt: serverTimestamp(),
    });

    return assigned;
  });

  return {
    guildId,
    name,
    tag: formatGuildTag(assignedTagNumber),
    tagNumber: assignedTagNumber,
    description,
    logoDataUrl: payload.logoDataUrl || null,
    leaderUid: me.uid,
    coLeaderUids: [],
    memberUids: [me.uid],
    memberCount: 1,
    exp: 0,
    level: 1,
    wins: 0,
    losses: 0,
    createdAtMs: Date.now(),
  };
}

export async function joinGuild(me: PlayerProfile, guild: GuildData): Promise<void> {
  if (guild.memberUids.includes(me.uid)) return;
  if (guild.memberCount >= GUILD_MAX_MEMBERS) {
    throw new Error('Guild sudah penuh (maks 25 anggota).');
  }
  const nextMembers = Array.from(new Set([...guild.memberUids, me.uid]));
  const batch = writeBatch(db);
  batch.update(doc(db, 'guilds', guild.guildId), {
    memberUids: nextMembers,
    memberCount: nextMembers.length,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'guilds', guild.guildId, 'members', me.uid), {
    uid: me.uid,
    name: me.username.slice(0, 20),
    role: 'member',
    trophies: me.trophies,
    isGameMaster: me.isGameMaster,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', me.uid, 'public', 'profile'), {
    guildId: guild.guildId,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function leaveGuild(me: PlayerProfile, guild: GuildData): Promise<void> {
  const guildRef = doc(db, 'guilds', guild.guildId);
  const profileRef = doc(db, 'users', me.uid, 'public', 'profile');

  if (guild.leaderUid === me.uid) {
    if (guild.memberCount > 1) {
      throw new Error('Pemimpin hanya bisa keluar/membubarkan saat tersisa sendiri.');
    }
    const batch = writeBatch(db);
    batch.delete(doc(db, 'guilds', guild.guildId, 'members', me.uid));
    batch.delete(guildRef);
    batch.update(profileRef, { guildId: null, updatedAt: serverTimestamp() });
    await batch.commit();
    return;
  }

  const nextMembers = guild.memberUids.filter((u) => u !== me.uid);
  const nextCo = guild.coLeaderUids.filter((u) => u !== me.uid);
  const batch = writeBatch(db);
  batch.update(guildRef, {
    memberUids: nextMembers,
    coLeaderUids: nextCo,
    memberCount: nextMembers.length,
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'guilds', guild.guildId, 'members', me.uid));
  batch.update(profileRef, { guildId: null, updatedAt: serverTimestamp() });
  await batch.commit();
}

export async function updateGuildLogo(guildId: string, logoDataUrl: string): Promise<void> {
  await updateDoc(doc(db, 'guilds', guildId), {
    logoDataUrl,
    updatedAt: serverTimestamp(),
  });
}

export async function setGuildMemberRole(
  guild: GuildData,
  memberUid: string,
  newRole: 'co_leader' | 'member'
): Promise<void> {
  const nextCo =
    newRole === 'co_leader'
      ? Array.from(new Set([...guild.coLeaderUids, memberUid])).slice(0, 3)
      : guild.coLeaderUids.filter((u) => u !== memberUid);

  const batch = writeBatch(db);
  batch.update(doc(db, 'guilds', guild.guildId), {
    coLeaderUids: nextCo,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'guilds', guild.guildId, 'members', memberUid), {
    role: newRole,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function kickGuildMember(guild: GuildData, memberUid: string): Promise<void> {
  if (memberUid === guild.leaderUid) return;
  const nextMembers = guild.memberUids.filter((u) => u !== memberUid);
  const nextCo = guild.coLeaderUids.filter((u) => u !== memberUid);
  const batch = writeBatch(db);
  batch.update(doc(db, 'guilds', guild.guildId), {
    memberUids: nextMembers,
    coLeaderUids: nextCo,
    memberCount: nextMembers.length,
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'guilds', guild.guildId, 'members', memberUid));
  await batch.commit();
}

export function subscribeGuildMessages(
  guildId: string,
  cb: (msgs: ChatMessageItem[]) => void
): () => void {
  const q = query(
    collection(db, 'guilds', guildId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(MAX_CHAT_MESSAGES)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          const role: GuildRole =
            data.senderRole === 'leader' || data.senderRole === 'co_leader'
              ? data.senderRole
              : 'member';
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Ninja'),
            senderRole: role,
            text: String(data.text || ''),
            createdAtMs: data.createdAt?.toMillis?.() ?? Date.now(),
          };
        })
        .reverse();
      cb(list);
    },
    () => cb([])
  );
}

export async function sendGuildMessage(
  guildId: string,
  me: PlayerProfile,
  role: GuildRole,
  rawText: string
): Promise<void> {
  const text = rawText.trim().slice(0, 300);
  if (!text) return;
  await addDoc(collection(db, 'guilds', guildId, 'messages'), {
    senderUid: me.uid,
    senderName: me.username.slice(0, 20),
    senderRole: role,
    text,
    createdAt: serverTimestamp(),
  });
  void pruneOldChatMessages(['guilds', guildId, 'messages']);
}

// ============================================================
// GUILD WARS (3 vs 3 Representatives, 3-0 / 2-1 Score, Guild EXP)
// ============================================================

function mapGuildWarDoc(id: string, data: Record<string, unknown>): GuildWarData {
  const rawRounds = Array.isArray(data.rounds) ? data.rounds : [];
  const rounds: GuildWarRoundSlot[] = createEmptyWarRounds().map((fallback, idx) => {
    const r = (rawRounds[idx] || {}) as Partial<GuildWarRoundSlot>;
    return {
      slot: idx,
      repAUid: r.repAUid ?? null,
      repAName: r.repAName ?? null,
      repBUid: r.repBUid ?? null,
      repBName: r.repBName ?? null,
      roomId: r.roomId ?? null,
      winnerGuildId: r.winnerGuildId ?? null,
      winnerUid: r.winnerUid ?? null,
    };
  });

  const status =
    data.status === 'active' || data.status === 'finished' || data.status === 'declined'
      ? data.status
      : 'pending';

  return {
    warId: id,
    guildAId: String(data.guildAId || ''),
    guildAName: String(data.guildAName || 'Guild A'),
    guildATag: String(data.guildATag || 'A'),
    guildALogo: typeof data.guildALogo === 'string' && data.guildALogo ? data.guildALogo : null,
    guildBId: String(data.guildBId || ''),
    guildBName: String(data.guildBName || 'Guild B'),
    guildBTag: String(data.guildBTag || 'B'),
    guildBLogo: typeof data.guildBLogo === 'string' && data.guildBLogo ? data.guildBLogo : null,
    status,
    rounds,
    scoreA: Number(data.scoreA || 0),
    scoreB: Number(data.scoreB || 0),
    winnerGuildId: typeof data.winnerGuildId === 'string' ? data.winnerGuildId : null,
    expAwarded: Boolean(data.expAwarded),
    createdByUid: String(data.createdByUid || ''),
    createdAtMs:
      data.createdAt &&
      typeof data.createdAt === 'object' &&
      'toMillis' in data.createdAt &&
      typeof (data.createdAt as { toMillis?: unknown }).toMillis === 'function'
        ? (data.createdAt as { toMillis: () => number }).toMillis()
        : Date.now(),
  };
}

export function subscribeGuildWars(cb: (wars: GuildWarData[]) => void): () => void {
  const q = query(collection(db, 'guild_wars'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapGuildWarDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      cb(list);
    },
    () => cb([])
  );
}

export async function createGuildWarChallenge(
  me: PlayerProfile,
  myGuild: GuildData,
  targetGuild: GuildData
): Promise<string> {
  if (myGuild.guildId === targetGuild.guildId) {
    throw new Error('Tidak bisa menantang guild sendiri.');
  }
  const warId = genId('WAR').replace(/[^a-zA-Z0-9_\-]/g, '');
  await setDoc(doc(db, 'guild_wars', warId), {
    warId,
    guildAId: myGuild.guildId,
    guildAName: myGuild.name,
    guildATag: myGuild.tag,
    guildALogo: myGuild.logoDataUrl || null,
    guildBId: targetGuild.guildId,
    guildBName: targetGuild.name,
    guildBTag: targetGuild.tag,
    guildBLogo: targetGuild.logoDataUrl || null,
    status: 'pending',
    rounds: createEmptyWarRounds(),
    scoreA: 0,
    scoreB: 0,
    winnerGuildId: null,
    expAwarded: false,
    createdByUid: me.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return warId;
}

export async function respondGuildWarChallenge(warId: string, accept: boolean): Promise<void> {
  await updateDoc(doc(db, 'guild_wars', warId), {
    status: accept ? 'active' : 'declined',
    updatedAt: serverTimestamp(),
  });
}

export async function claimGuildWarSlot(
  war: GuildWarData,
  slotIdx: number,
  side: 'A' | 'B',
  me: PlayerProfile
): Promise<void> {
  if (slotIdx < 0 || slotIdx >= GUILD_WAR_MAX_REPS) return;
  const rounds = war.rounds.map((r) => ({ ...r }));

  // Prevent same player from holding multiple representative slots in the same war
  for (const r of rounds) {
    if (side === 'A' && r.repAUid === me.uid && r.slot !== slotIdx && !r.winnerGuildId) {
      throw new Error('Kamu sudah terdaftar sebagai perwakilan di ronde lain.');
    }
    if (side === 'B' && r.repBUid === me.uid && r.slot !== slotIdx && !r.winnerGuildId) {
      throw new Error('Kamu sudah terdaftar sebagai perwakilan di ronde lain.');
    }
  }

  const slot = rounds[slotIdx];
  if (slot.winnerGuildId) throw new Error('Ronde ini sudah selesai.');

  if (side === 'A') {
    slot.repAUid = me.uid;
    slot.repAName = me.username.slice(0, 20);
  } else {
    slot.repBUid = me.uid;
    slot.repBName = me.username.slice(0, 20);
  }

  await updateDoc(doc(db, 'guild_wars', war.warId), {
    rounds,
    updatedAt: serverTimestamp(),
  });
}

function makeRoomCode(seedStr: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let out = '';
  let v = Math.abs(hash);
  for (let i = 0; i < 6; i++) {
    out += chars[v % chars.length];
    v = Math.floor(v / 7) + i * 13;
  }
  return out;
}

export async function startOrJoinGuildWarDuel(
  war: GuildWarData,
  slotIdx: number,
  me: PlayerProfile
): Promise<DuelRoomData> {
  const slot = war.rounds[slotIdx];
  if (!slot || !slot.repAUid || !slot.repBUid) {
    throw new Error('Kedua guild harus mengisi perwakilan ronde ini dulu.');
  }
  if (me.uid !== slot.repAUid && me.uid !== slot.repBUid) {
    throw new Error('Hanya perwakilan terdaftar di ronde ini yang bisa mulai duel.');
  }

  const roomId = slot.roomId || makeRoomCode(`${war.warId}_R${slotIdx}`);
  const roomRef = doc(db, 'duel_rooms', roomId);
  const existing = await getDoc(roomRef);

  if (existing.exists()) {
    const data = existing.data() as DuelRoomData;
    if (data.hostUid !== me.uid && !data.guestUid && data.status === 'waiting') {
      const startedAtMs = Date.now() + 3400;
      await updateDoc(roomRef, {
        guestUid: me.uid,
        guestName: me.username.slice(0, 20),
        status: 'countdown',
        startedAtMs,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'duel_rooms', roomId, 'players', me.uid), {
        uid: me.uid,
        name: me.username.slice(0, 20),
        role: 'guest',
        height: 0,
        side: 'left',
        stunUntilMs: 0,
        hits: 0,
        finishedAtMs: null,
        updatedAt: serverTimestamp(),
      });
      return {
        ...data,
        guestUid: me.uid,
        guestName: me.username.slice(0, 20),
        status: 'countdown',
        startedAtMs,
      };
    }
    return data;
  }

  const seed = Math.floor(100000 + Math.random() * 89999999);
  const created: DuelRoomData = {
    roomId,
    status: 'waiting',
    isPublicMatchmaking: false,
    seed,
    summitHeight: DUEL_SUMMIT_HEIGHT,
    hostUid: me.uid,
    hostName: me.username.slice(0, 20),
    guestUid: null,
    guestName: null,
    winnerUid: null,
    startedAtMs: null,
  };

  await setDoc(roomRef, {
    ...created,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'duel_rooms', roomId, 'players', me.uid), {
    uid: me.uid,
    name: me.username.slice(0, 20),
    role: 'host',
    height: 0,
    side: 'left',
    stunUntilMs: 0,
    hits: 0,
    finishedAtMs: null,
    updatedAt: serverTimestamp(),
  });

  const nextRounds = war.rounds.map((r, i) => (i === slotIdx ? { ...r, roomId } : { ...r }));
  await updateDoc(doc(db, 'guild_wars', war.warId), {
    rounds: nextRounds,
    updatedAt: serverTimestamp(),
  });

  return created;
}

export async function recordGuildWarRoundResult(
  warId: string,
  slotIdx: number,
  winnerUid: string
): Promise<void> {
  const warRef = doc(db, 'guild_wars', warId);
  const snap = await getDoc(warRef);
  if (!snap.exists()) return;
  const war = mapGuildWarDoc(snap.id, snap.data() as Record<string, unknown>);
  const rounds = war.rounds.map((r) => ({ ...r }));
  const slot = rounds[slotIdx];
  if (!slot || slot.winnerGuildId) return;

  const winnerGuildId =
    winnerUid === slot.repAUid ? war.guildAId : winnerUid === slot.repBUid ? war.guildBId : null;
  if (!winnerGuildId) return;

  slot.winnerUid = winnerUid;
  slot.winnerGuildId = winnerGuildId;

  const summary = computeGuildWarScore(rounds, war.guildAId, war.guildBId);
  const nextStatus = summary.isComplete ? 'finished' : 'active';
  const nextWinnerGuildId =
    summary.winnerSide === 'A'
      ? war.guildAId
      : summary.winnerSide === 'B'
        ? war.guildBId
        : null;

  await updateDoc(warRef, {
    rounds,
    scoreA: summary.scoreA,
    scoreB: summary.scoreB,
    status: nextStatus,
    winnerGuildId: nextWinnerGuildId,
    expAwarded: summary.isComplete ? true : war.expAwarded,
    updatedAt: serverTimestamp(),
  });

  // Award Guild EXP & update win/loss counts exactly once when all 3 rounds finish!
  if (summary.isComplete && !war.expAwarded && nextWinnerGuildId) {
    const loserGuildId = nextWinnerGuildId === war.guildAId ? war.guildBId : war.guildAId;
    await Promise.all([
      grantGuildWarExp(nextWinnerGuildId, true),
      grantGuildWarExp(loserGuildId, false),
    ]);
  }
}

async function grantGuildWarExp(guildId: string, won: boolean): Promise<void> {
  const ref = doc(db, 'guilds', guildId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const curExp = Number(data.exp || 0);
    const nextExp = curExp + (won ? GUILD_WAR_WIN_EXP : GUILD_WAR_LOSS_EXP);
    const info = getGuildLevelInfo(nextExp);
    await updateDoc(ref, {
      exp: nextExp,
      level: info.level,
      wins: Number(data.wins || 0) + (won ? 1 : 0),
      losses: Number(data.losses || 0) + (won ? 0 : 1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if concurrent war update already incremented
  }
}
