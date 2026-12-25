import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { SpecialTitleId, isValidSpecialTitle } from '../game/ranks';

export interface PlayerInspectData {
  uid: string;
  username: string;
  bio: string;
  createdAtMs: number | null;
  trophies: number;
  isGameMaster: boolean;
  specialTitle: SpecialTitleId | null;
  equippedSkin: string;
  equippedNickStyle: string | null;
  guildId: string | null;
  guildName: string | null;
  classicBestScore: number | null;
  classicBestHeight: number | null;
  classicBestCombo: number | null;
  rushBestTimeMs: number | null;
  topBestRank: number | null;
  top10Count: number;
  lastSeasonLabel: string | null;
  lastSeenAtMs: number | null;
  isOnline?: boolean;
}

export async function fetchPlayerInspectByUid(uid: string): Promise<PlayerInspectData | null> {
  if (!uid) return null;
  const profileSnap = await getDoc(doc(db, 'users', uid, 'public', 'profile'));
  if (!profileSnap.exists()) return null;
  const d = profileSnap.data();

  const guildId = typeof d.guildId === 'string' && d.guildId ? d.guildId : null;

  const [guildSnap, classicSnap, rushSnap, presenceSnap] = await Promise.all([
    guildId ? getDoc(doc(db, 'guilds', guildId)).catch(() => null) : Promise.resolve(null),
    getDoc(doc(db, 'scores_classic', uid)).catch(() => null),
    getDoc(doc(db, 'scores_rush', uid)).catch(() => null),
    getDoc(doc(db, 'presence', uid)).catch(() => null),
  ]);

  const classicData = classicSnap && classicSnap.exists() ? classicSnap.data() : null;
  const rushData = rushSnap && rushSnap.exists() ? rushSnap.data() : null;
  const presenceData = presenceSnap && presenceSnap.exists() ? presenceSnap.data({ serverTimestamps: 'estimate' }) : null;
  const guildData = guildSnap && guildSnap.exists() ? guildSnap.data() : null;

  const rawCreated = d.createdAt as { toMillis?: () => number } | undefined;
  const createdAtMs =
    rawCreated && typeof rawCreated.toMillis === 'function' ? rawCreated.toMillis() : null;

  const serverPresenceMs =
    presenceData &&
    presenceData.updatedAt &&
    typeof presenceData.updatedAt === 'object' &&
    'toMillis' in presenceData.updatedAt &&
    typeof (presenceData.updatedAt as { toMillis?: unknown }).toMillis === 'function'
      ? (presenceData.updatedAt as { toMillis: () => number }).toMillis()
      : 0;
  const clientPresenceMs =
    presenceData && typeof presenceData.lastSeenAtMs === 'number'
      ? presenceData.lastSeenAtMs
      : 0;

  return {
    uid,
    username: String(d.username || d.displayName || 'Ninja'),
    bio: typeof d.bio === 'string' ? d.bio : '',
    createdAtMs,
    trophies: Math.max(0, Math.floor(Number(d.trophies || 0))),
    isGameMaster: Boolean(d.isGameMaster),
    specialTitle: isValidSpecialTitle(d.specialTitle) ? d.specialTitle : null,
    equippedSkin: typeof d.equippedSkin === 'string' && d.equippedSkin ? d.equippedSkin : 'default',
    equippedNickStyle: typeof d.equippedNickStyle === 'string' ? d.equippedNickStyle : null,
    guildId,
    guildName: guildData && typeof guildData.name === 'string' ? guildData.name : null,
    classicBestScore: classicData ? Number(classicData.score || 0) : null,
    classicBestHeight: classicData ? Number(classicData.height || 0) : null,
    classicBestCombo: classicData ? Number(classicData.bestCombo || 0) : null,
    rushBestTimeMs: rushData ? Number(rushData.timeMs || 0) : null,
    topBestRank:
      typeof d.topBestRank === 'number' && d.topBestRank >= 1 ? Math.floor(d.topBestRank) : null,
    top10Count: Math.max(0, Math.floor(Number(d.top10Count || 0))),
    lastSeasonLabel: typeof d.lastSeasonLabel === 'string' ? d.lastSeasonLabel : null,
    lastSeenAtMs:
      serverPresenceMs > 0 ? serverPresenceMs : clientPresenceMs > 0 ? clientPresenceMs : null,
    isOnline:
      presenceData && typeof presenceData.isOnline === 'boolean'
        ? presenceData.isOnline
        : undefined,
  };
}

export async function fetchPlayerInspectByNinjaId(
  rawNinjaId: string
): Promise<PlayerInspectData | null> {
  const cleanLower = rawNinjaId.trim().replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
  if (cleanLower.length < 3) return null;
  const nameSnap = await getDoc(doc(db, 'usernames', cleanLower));
  if (!nameSnap.exists()) return null;
  const uid = String(nameSnap.data().uid || '');
  if (!uid) return null;
  return fetchPlayerInspectByUid(uid);
}
