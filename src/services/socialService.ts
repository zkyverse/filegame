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
import { GuildMissionConfig } from '../game/events';
import {
  GUILD_MAX_MEMBERS,
  GUILD_WAR_LOSS_EXP,
  GUILD_WAR_MAX_REPS,
  GUILD_WAR_WIN_EXP,
  GuildRole,
  GuildWarRoundSlot,
  HELP_REQUEST_COOLDOWN_MS,
  HELP_REQUEST_LIMITS,
  HelpRequestCurrency,
  MAX_CHAT_MESSAGES,
  PresenceEntry,
  computeGuildWarScore,
  countUnreadMessages,
  createEmptyWarRounds,
  generateDeterministicGuildTag,
  generateRandomGuildTag,
  getGuildLevelInfo,
  isValidRandomGuildTag,
  makeFriendPairId,
} from '../game/guild';
import { SpecialTitleId, isValidSpecialTitle } from '../game/ranks';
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
  senderTrophies?: number;
  senderIsGameMaster?: boolean;
  senderSpecialTitle?: SpecialTitleId | null;
  senderNickStyle?: string | null;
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
  specialTitle?: SpecialTitleId | null;
  nickStyle?: string | null;
  donationCount?: number;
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
  try {
    const existingFriend = await getDoc(doc(db, 'friendships', pairId));
    if (existingFriend.exists()) {
      throw new Error(`${targetName} sudah menjadi temanmu.`);
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('sudah menjadi temanmu')) {
      throw err;
    }
    // If pair doc doesn't exist or rules check rejects null get, verify via array-contains list
    const myFriendsSnap = await getDocs(
      query(collection(db, 'friendships'), where('uids', 'array-contains', me.uid), limit(50))
    );
    const alreadyFriend = myFriendsSnap.docs.some((d) => {
      const uids = d.data().uids;
      return Array.isArray(uids) && uids.includes(targetUid);
    });
    if (alreadyFriend) {
      throw new Error(`${targetName} sudah menjadi temanmu.`);
    }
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

// ============================================================
// PRESENCE HEARTBEATS (ONLINE / LAST SEEN & PLAYER COUNTS)
// ============================================================

export async function updateMyPresence(uid: string, isOnline = true): Promise<void> {
  if (!uid) return;
  try {
    await setDoc(doc(db, 'presence', uid), {
      uid,
      lastSeenAtMs: Date.now(),
      isOnline,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if offline or transiently unavailable
  }
}

export function subscribePresenceMap(
  cb: (map: Record<string, PresenceEntry>, totalPlayers: number) => void
): () => void {
  const q = query(collection(db, 'presence'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, PresenceEntry> = {};
      for (const d of snap.docs) {
        const data = d.data({ serverTimestamps: 'estimate' });
        const serverMs =
          data.updatedAt &&
          typeof data.updatedAt === 'object' &&
          'toMillis' in data.updatedAt &&
          typeof (data.updatedAt as { toMillis?: unknown }).toMillis === 'function'
            ? (data.updatedAt as { toMillis: () => number }).toMillis()
            : 0;
        const clientMs = Number(data.lastSeenAtMs || 0);
        // Prefer authoritative server timestamp when present so phone clock skew never marks online players offline
        const ms = serverMs > 0 ? serverMs : clientMs;
        if (Number.isFinite(ms) && ms > 0) {
          map[d.id] = {
            lastSeenAtMs: ms,
            isOnline: typeof data.isOnline === 'boolean' ? data.isOnline : undefined,
          };
        }
      }
      cb(map, snap.size);
    },
    () => cb({}, 0)
  );
}

// Local last-read timestamps for unread chat notification badges
const CHAT_LAST_READ_KEY_PREFIX = 'kage_climb_chat_read_';

export function getChatLastReadMs(myUid: string, channelKey: string): number {
  if (typeof window === 'undefined' || !myUid) return 0;
  try {
    const raw = window.localStorage.getItem(`${CHAT_LAST_READ_KEY_PREFIX}${myUid}_${channelKey}`);
    const val = Number(raw || 0);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

export function markChatReadNow(myUid: string, channelKey: string, atMs: number = Date.now()): void {
  if (typeof window === 'undefined' || !myUid) return;
  try {
    window.localStorage.setItem(
      `${CHAT_LAST_READ_KEY_PREFIX}${myUid}_${channelKey}`,
      String(Math.max(Date.now(), atMs))
    );
    window.dispatchEvent(new CustomEvent('kage:chat-read'));
  } catch {
    // ignore storage limits
  }
}

export function subscribeFriendUnreadCount(
  myUid: string,
  friendPairIds: string[],
  cb: (unreadTotal: number, unreadByPair: Record<string, number>) => void
): () => void {
  if (!myUid || friendPairIds.length === 0) {
    cb(0, {});
    return () => {};
  }
  const latestMsgsByPair = new Map<string, Array<{ senderUid: string; createdAtMs: number }>>();
  const recompute = () => {
    const byPair: Record<string, number> = {};
    let total = 0;
    for (const pairId of friendPairIds) {
      const msgs = latestMsgsByPair.get(pairId) || [];
      const lastRead = getChatLastReadMs(myUid, `dm_${pairId}`);
      const c = countUnreadMessages(msgs, myUid, lastRead);
      if (c > 0) {
        byPair[pairId] = c;
        total += c;
      }
    }
    cb(total, byPair);
  };

  const unsubs = friendPairIds.slice(0, 15).map((pairId) => {
    const q = query(
      collection(db, 'friend_chats', pairId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(15)
    );
    return onSnapshot(
      q,
      (snap) => {
        latestMsgsByPair.set(
          pairId,
          snap.docs.map((d) => {
            const data = d.data({ serverTimestamps: 'estimate' });
            return {
              senderUid: String(data.senderUid || ''),
              createdAtMs:
                data.createdAt?.toMillis?.() ?? Number(data.createdAtMs || 0),
            };
          })
        );
        recompute();
      },
      () => undefined
    );
  });

  const onReadEvent = () => recompute();
  window.addEventListener('kage:chat-read', onReadEvent);

  return () => {
    unsubs.forEach((u) => u());
    window.removeEventListener('kage:chat-read', onReadEvent);
  };
}

export function subscribeGuildUnreadCount(
  myUid: string,
  guildId: string | null | undefined,
  cb: (unreadCount: number) => void
): () => void {
  if (!myUid || !guildId) {
    cb(0);
    return () => {};
  }
  let latest: Array<{ senderUid: string; createdAtMs: number }> = [];
  const recompute = () => {
    const lastRead = getChatLastReadMs(myUid, `guild_${guildId}`);
    cb(countUnreadMessages(latest, myUid, lastRead));
  };
  const q = query(
    collection(db, 'guilds', guildId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(20)
  );
  const unsub = onSnapshot(
    q,
    (snap) => {
      latest = snap.docs.map((d) => {
        const data = d.data({ serverTimestamps: 'estimate' });
        return {
          senderUid: String(data.senderUid || ''),
          createdAtMs: data.createdAt?.toMillis?.() ?? Number(data.createdAtMs || 0),
        };
      });
      recompute();
    },
    () => cb(0)
  );
  const onReadEvent = () => recompute();
  window.addEventListener('kage:chat-read', onReadEvent);
  return () => {
    unsub();
    window.removeEventListener('kage:chat-read', onReadEvent);
  };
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
          const data = d.data({ serverTimestamps: 'estimate' });
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Ninja'),
            senderIsGameMaster: Boolean(data.senderIsGameMaster),
            senderNickStyle:
              typeof data.senderNickStyle === 'string' ? data.senderNickStyle : null,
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
    senderIsGameMaster: Boolean(me.isGameMaster),
    senderNickStyle: me.equippedNickStyle || 'default',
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
  const rawTag = typeof data.tag === 'string' ? data.tag.trim().replace(/^#/, '').toUpperCase() : '';
  const hasRandomTag = isValidRandomGuildTag(rawTag);
  const tag = hasRandomTag ? rawTag : generateDeterministicGuildTag(id);
  const rawTagNum = Number(data.tagNumber);
  const hasTagNum = Number.isFinite(rawTagNum) && rawTagNum >= 1;
  return {
    guildId: id,
    name: String(data.name || 'Guild'),
    tag,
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

export async function fetchAllGuilds(): Promise<GuildData[]> {
  const q = query(collection(db, 'guilds'), limit(100));
  const snap = await getDocs(q);
  const mapped = snap.docs.map((d) => mapGuildDoc(d.id, d.data() as Record<string, unknown>));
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
      const baseList: GuildMemberItem[] = snap.docs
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
            specialTitle: isValidSpecialTitle(data.specialTitle) ? data.specialTitle : null,
            donationCount: Math.max(0, Math.floor(Number(data.donationCount || 0))),
          };
        })
        .sort((a, b) => roleOrder[a.role] - roleOrder[b.role] || b.trophies - a.trophies);

      cb(baseList);

      // Enrich with live public profiles (trophies, specialTitle, isGameMaster, username)
      void Promise.all(
        baseList.map(async (m) => {
          try {
            const pSnap = await getDoc(doc(db, 'users', m.uid, 'public', 'profile'));
            if (!pSnap.exists()) return m;
            const pd = pSnap.data();
            return {
              ...m,
              name: String(pd.username || pd.displayName || m.name).slice(0, 20),
              trophies: Math.max(0, Math.floor(Number(pd.trophies ?? m.trophies))),
              isGameMaster: Boolean(pd.isGameMaster ?? m.isGameMaster),
              specialTitle: isValidSpecialTitle(pd.specialTitle) ? pd.specialTitle : null,
              nickStyle: typeof pd.equippedNickStyle === 'string' ? pd.equippedNickStyle : null,
            };
          } catch {
            return m;
          }
        })
      ).then((enriched) => {
        cb(
          [...enriched].sort(
            (a, b) => roleOrder[a.role] - roleOrder[b.role] || b.trophies - a.trophies
          )
        );
      });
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

  // Collect existing tags so the new random 5-char alphanumeric tag is unique
  const existingTags = new Set<string>();
  try {
    const existingSnap = await getDocs(query(collection(db, 'guilds'), limit(200)));
    for (const d of existingSnap.docs) {
      const t = d.data().tag;
      if (typeof t === 'string' && t.trim()) {
        existingTags.add(t.trim().replace(/^#/, '').toUpperCase());
      }
    }
  } catch {
    // Proceed with random tag generation even if listing briefly fails
  }

  const guildId = genId('GLD').replace(/[^a-zA-Z0-9_\-]/g, '');
  const randomTag = generateRandomGuildTag(existingTags);

  const batch = writeBatch(db);
  batch.set(doc(db, 'guilds', guildId), {
    guildId,
    name,
    tag: randomTag,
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
  batch.set(doc(db, 'guilds', guildId, 'members', me.uid), {
    uid: me.uid,
    name: me.username.slice(0, 20),
    role: 'leader',
    trophies: me.trophies,
    isGameMaster: me.isGameMaster,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', me.uid, 'public', 'profile'), {
    guildId,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  return {
    guildId,
    name,
    tag: randomTag,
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

export async function transferGuildLeadership(
  guild: GuildData,
  currentLeaderUid: string,
  targetMemberUid: string
): Promise<void> {
  if (guild.leaderUid !== currentLeaderUid) {
    throw new Error('Hanya Pemimpin saat ini yang dapat menukar kepemimpinan.');
  }
  if (targetMemberUid === currentLeaderUid || !guild.memberUids.includes(targetMemberUid)) {
    throw new Error('Pilih anggota guild lain yang valid.');
  }

  // Former leader becomes Co-Leader (up to 3 slots); new leader removed from coLeaderUids
  const nextCo = Array.from(
    new Set([currentLeaderUid, ...guild.coLeaderUids.filter((u) => u !== targetMemberUid)])
  ).slice(0, 3);

  const batch = writeBatch(db);
  batch.update(doc(db, 'guilds', guild.guildId), {
    leaderUid: targetMemberUid,
    coLeaderUids: nextCo,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'guilds', guild.guildId, 'members', targetMemberUid), {
    role: 'leader',
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'guilds', guild.guildId, 'members', currentLeaderUid), {
    role: 'co_leader',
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
          const data = d.data({ serverTimestamps: 'estimate' });
          const role: GuildRole =
            data.senderRole === 'leader' || data.senderRole === 'co_leader'
              ? data.senderRole
              : 'member';
          return {
            id: d.id,
            senderUid: String(data.senderUid || ''),
            senderName: String(data.senderName || 'Ninja'),
            senderRole: role,
            senderTrophies: typeof data.senderTrophies === 'number' ? data.senderTrophies : undefined,
            senderIsGameMaster: Boolean(data.senderIsGameMaster),
            senderSpecialTitle: isValidSpecialTitle(data.senderSpecialTitle)
              ? data.senderSpecialTitle
              : null,
            senderNickStyle:
              typeof data.senderNickStyle === 'string' ? data.senderNickStyle : null,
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
    senderTrophies: Math.max(0, Math.floor(me.trophies || 0)),
    senderIsGameMaster: Boolean(me.isGameMaster),
    senderSpecialTitle: isValidSpecialTitle(me.specialTitle) ? me.specialTitle : null,
    senderNickStyle: me.equippedNickStyle || 'default',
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
        skin: (me.equippedSkin || 'default').slice(0, 32),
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
    skin: (me.equippedSkin || 'default').slice(0, 32),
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

// ============================================================
// GUILD MISSIONS (Collective Climb Goal — GM Controlled)
// ============================================================

export interface GuildMissionProgress {
  missionId: string;
  progressMeters: number;
  completed: boolean;
  expAwarded: boolean;
  contributions: Record<string, number>;
  contributorNames: Record<string, string>;
  claimedUids: string[];
}

export function subscribeGuildMissionProgress(
  guildId: string,
  missionId: string,
  cb: (prog: GuildMissionProgress | null) => void
): () => void {
  return onSnapshot(
    doc(db, 'guilds', guildId, 'missions', missionId),
    (snap) => {
      if (!snap.exists()) {
        cb({
          missionId,
          progressMeters: 0,
          completed: false,
          expAwarded: false,
          contributions: {},
          contributorNames: {},
          claimedUids: [],
        });
        return;
      }
      const d = snap.data();
      const contributions =
        d.contributions && typeof d.contributions === 'object'
          ? (d.contributions as Record<string, number>)
          : {};
      const contributorNames =
        d.contributorNames && typeof d.contributorNames === 'object'
          ? (d.contributorNames as Record<string, string>)
          : {};
      cb({
        missionId: String(d.missionId || missionId),
        progressMeters: Math.max(0, Math.floor(Number(d.progressMeters || 0))),
        completed: Boolean(d.completed),
        expAwarded: Boolean(d.expAwarded),
        contributions,
        contributorNames,
        claimedUids: Array.isArray(d.claimedUids) ? (d.claimedUids as string[]) : [],
      });
    },
    () => cb(null)
  );
}

export async function recordGuildMissionClimb(
  guildId: string,
  mission: GuildMissionConfig,
  uid: string,
  username: string,
  meters: number
): Promise<void> {
  const safeMeters = Math.max(0, Math.floor(meters));
  if (!guildId || !mission.active || !mission.id || safeMeters <= 0) return;
  const missionRef = doc(db, 'guilds', guildId, 'missions', mission.id);
  const guildRef = doc(db, 'guilds', guildId);

  let shouldAwardExp = false;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(missionRef);
      const data = snap.exists() ? snap.data() : {};
      const prevTotal = Math.max(0, Math.floor(Number(data.progressMeters || 0)));
      const nextTotal = Math.min(10_000_000, prevTotal + safeMeters);
      const contributions = {
        ...((data.contributions && typeof data.contributions === 'object'
          ? data.contributions
          : {}) as Record<string, number>),
      };
      contributions[uid] = Math.max(0, Math.floor(Number(contributions[uid] || 0))) + safeMeters;
      const contributorNames = {
        ...((data.contributorNames && typeof data.contributorNames === 'object'
          ? data.contributorNames
          : {}) as Record<string, string>),
      };
      contributorNames[uid] = username.slice(0, 20);
      const completed = Boolean(data.completed) || nextTotal >= mission.targetMeters;
      const prevExpAwarded = Boolean(data.expAwarded);
      if (completed && !prevExpAwarded && mission.rewardGuildExp > 0) {
        shouldAwardExp = true;
      }

      tx.set(missionRef, {
        missionId: mission.id,
        progressMeters: nextTotal,
        completed,
        expAwarded: prevExpAwarded || shouldAwardExp,
        contributions,
        contributorNames,
        claimedUids: Array.isArray(data.claimedUids) ? data.claimedUids : [],
        updatedAt: serverTimestamp(),
      });
    });

    if (shouldAwardExp) {
      const gSnap = await getDoc(guildRef);
      if (gSnap.exists()) {
        const gData = gSnap.data();
        const cappedExp = Math.min(500, Math.max(0, Math.floor(mission.rewardGuildExp)));
        const nextExp = Number(gData.exp || 0) + cappedExp;
        const info = getGuildLevelInfo(nextExp);
        await updateDoc(guildRef, {
          exp: nextExp,
          level: info.level,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-fatal if offline or transient contention
  }
}

export async function claimGuildMissionReward(
  profile: PlayerProfile,
  guildId: string,
  mission: GuildMissionConfig
): Promise<Partial<PlayerProfile>> {
  const missionRef = doc(db, 'guilds', guildId, 'missions', mission.id);
  const profileRef = doc(db, 'users', profile.uid, 'public', 'profile');

  const snap = await getDoc(missionRef);
  if (!snap.exists()) {
    throw new Error('Progres misi guild belum ada.');
  }
  const d = snap.data();
  const contributions = (d.contributions || {}) as Record<string, number>;
  const myMeters = Number(contributions[profile.uid] || 0);
  const claimedUids = Array.isArray(d.claimedUids) ? (d.claimedUids as string[]) : [];
  const completed = Boolean(d.completed) || Number(d.progressMeters || 0) >= mission.targetMeters;

  if (!completed) throw new Error('Target misi guild belum tercapai!');
  if (myMeters <= 0) throw new Error('Hanya anggota yang berkontribusi yang bisa klaim!');
  if (claimedUids.includes(profile.uid)) throw new Error('Hadiah misi sudah kamu klaim.');

  const nextCoins = profile.coins + Math.max(0, Math.floor(mission.rewardCoins));
  const nextCrystals = profile.crystals + Math.max(0, Math.floor(mission.rewardCrystals));
  const nextClaimed = Array.from(new Set([...claimedUids, profile.uid]));

  const batch = writeBatch(db);
  batch.update(missionRef, {
    claimedUids: nextClaimed,
    updatedAt: serverTimestamp(),
  });
  batch.update(profileRef, {
    coins: nextCoins,
    crystals: nextCrystals,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  return { coins: nextCoins, crystals: nextCrystals };
}

// ============================================================
// GUILD HELP REQUESTS (Safe Escrow — Zero EXP/Bonus, Counts Donations)
// ============================================================

export interface GuildHelpRequest {
  id: string;
  requesterUid: string;
  requesterName: string;
  currency: HelpRequestCurrency;
  targetAmount: number;
  filledAmount: number;
  unclaimedAmount: number;
  note: string;
  createdAtMs: number;
}

export function subscribeGuildHelpRequests(
  guildId: string,
  cb: (reqs: GuildHelpRequest[]) => void
): () => void {
  const q = query(
    collection(db, 'guilds', guildId, 'help_requests'),
    orderBy('createdAtMs', 'desc'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => {
        const data = d.data();
        const cur: HelpRequestCurrency = data.currency === 'souls' ? 'souls' : 'coins';
        return {
          id: d.id,
          requesterUid: String(data.requesterUid || ''),
          requesterName: String(data.requesterName || 'Ninja'),
          currency: cur,
          targetAmount: Math.max(1, Math.floor(Number(data.targetAmount || 1))),
          filledAmount: Math.max(0, Math.floor(Number(data.filledAmount || 0))),
          unclaimedAmount: Math.max(0, Math.floor(Number(data.unclaimedAmount || 0))),
          note: String(data.note || ''),
          createdAtMs: Number(data.createdAtMs || 0),
        };
      });
      cb(list);
    },
    () => cb([])
  );
}

export async function createGuildHelpRequest(
  me: PlayerProfile,
  guildId: string,
  currency: HelpRequestCurrency,
  rawNote: string,
  existingReqs: GuildHelpRequest[]
): Promise<void> {
  const now = Date.now();
  const recentMine = existingReqs.find(
    (r) => r.requesterUid === me.uid && now - r.createdAtMs < HELP_REQUEST_COOLDOWN_MS
  );
  if (recentMine) {
    const waitMins = Math.max(
      1,
      Math.ceil((HELP_REQUEST_COOLDOWN_MS - (now - recentMine.createdAtMs)) / 60_000)
    );
    throw new Error(`Tunggu ${waitMins} menit lagi sebelum minta bantuan baru.`);
  }
  const spec = HELP_REQUEST_LIMITS[currency];
  await addDoc(collection(db, 'guilds', guildId, 'help_requests'), {
    requesterUid: me.uid,
    requesterName: me.username.slice(0, 20),
    currency,
    targetAmount: spec.maxAmount,
    filledAmount: 0,
    unclaimedAmount: 0,
    note: rawNote.trim().slice(0, 60),
    createdAtMs: now,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Transfers `step` (25 Koin or 1 Soul) from donor into escrow on the help request.
 * Grants ZERO Guild EXP and ZERO bonus rewards — strictly increments donor's donationCount!
 */
export async function donateToGuildHelpRequest(
  donor: PlayerProfile,
  guildId: string,
  req: GuildHelpRequest
): Promise<Partial<PlayerProfile>> {
  if (req.requesterUid === donor.uid) {
    throw new Error('Tidak bisa mengisi permintaanmu sendiri.');
  }
  const remaining = Math.max(0, req.targetAmount - req.filledAmount);
  if (remaining <= 0) {
    throw new Error('Permintaan ini sudah penuh!');
  }

  const spec = HELP_REQUEST_LIMITS[req.currency];
  const amount = Math.min(spec.donateStep, remaining);

  const curBalance = req.currency === 'souls' ? donor.souls || 0 : donor.coins;
  if (curBalance < amount) {
    throw new Error(`${spec.label} kamu kurang! Butuh ${amount} ${spec.label}.`);
  }

  const reqRef = doc(db, 'guilds', guildId, 'help_requests', req.id);
  const memberRef = doc(db, 'guilds', guildId, 'members', donor.uid);
  const donorProfileRef = doc(db, 'users', donor.uid, 'public', 'profile');

  await runTransaction(db, async (tx) => {
    const rSnap = await tx.get(reqRef);
    if (!rSnap.exists()) throw new Error('Permintaan sudah dihapus.');
    const rData = rSnap.data();
    const curFilled = Math.max(0, Math.floor(Number(rData.filledAmount || 0)));
    const target = Math.max(1, Math.floor(Number(rData.targetAmount || req.targetAmount)));
    if (curFilled >= target) throw new Error('Permintaan ini sudah penuh!');
    const actualDonate = Math.min(amount, target - curFilled);
    const curUnclaimed = Math.max(0, Math.floor(Number(rData.unclaimedAmount || 0)));

    const mSnap = await tx.get(memberRef);
    const curDonations = mSnap.exists()
      ? Math.max(0, Math.floor(Number(mSnap.data().donationCount || 0)))
      : 0;

    tx.update(reqRef, {
      filledAmount: curFilled + actualDonate,
      unclaimedAmount: curUnclaimed + actualDonate,
      updatedAt: serverTimestamp(),
    });
    if (mSnap.exists()) {
      tx.update(memberRef, {
        donationCount: curDonations + actualDonate,
        updatedAt: serverTimestamp(),
      });
    }
    tx.update(donorProfileRef, {
      [req.currency]: curBalance - actualDonate,
      updatedAt: serverTimestamp(),
    });
  });

  if (req.currency === 'souls') {
    return { souls: Math.max(0, curBalance - amount) };
  }
  return { coins: Math.max(0, curBalance - amount) };
}

export async function claimHelpRequestPayout(
  requester: PlayerProfile,
  guildId: string,
  req: GuildHelpRequest
): Promise<Partial<PlayerProfile>> {
  if (req.requesterUid !== requester.uid) {
    throw new Error('Hanya pembuat permintaan yang bisa klaim.');
  }
  const reqRef = doc(db, 'guilds', guildId, 'help_requests', req.id);
  const profileRef = doc(db, 'users', requester.uid, 'public', 'profile');

  let claimed = 0;
  await runTransaction(db, async (tx) => {
    const rSnap = await tx.get(reqRef);
    if (!rSnap.exists()) throw new Error('Permintaan sudah tidak ada.');
    const d = rSnap.data();
    claimed = Math.max(0, Math.floor(Number(d.unclaimedAmount || 0)));
    if (claimed <= 0) throw new Error('Belum ada bantuan baru untuk diklaim.');

    const baseVal = req.currency === 'souls' ? requester.souls || 0 : requester.coins;
    tx.update(reqRef, {
      unclaimedAmount: 0,
      updatedAt: serverTimestamp(),
    });
    tx.update(profileRef, {
      [req.currency]: baseVal + claimed,
      updatedAt: serverTimestamp(),
    });
  });

  if (req.currency === 'souls') {
    return { souls: (requester.souls || 0) + claimed };
  }
  return { coins: requester.coins + claimed };
}

