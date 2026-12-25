import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';
import {
  SpecialTitleId,
  applyDuelTrophyDelta,
  computeInactivityDecay,
  isGameMasterAccount,
  isValidSpecialTitle,
} from '../game/ranks';
import { NinjaSkinId } from '../game/skins';

export interface PlayerProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  email: string;
  trophies: number;
  isGameMaster: boolean;
  guildId?: string | null;
  coins: number;
  crystals: number;
  snowflakes: number;
  eventTokens: number;
  souls: number;
  ownedSkins: string[];
  equippedSkin: NinjaSkinId;
  ownedEmotes: string[];
  ownedNickStyles?: string[];
  equippedNickStyle?: string;
  bio?: string;
  createdAtMs?: number | null;
  specialTitle?: SpecialTitleId | null;
  lastPlayedAtMs?: number | null;
  topBestRank?: number | null;
  top10Count?: number;
  lastSeasonLabel?: string | null;
}

const LOCAL_ID_EMAIL_MAP_KEY = 'kage_climb_id_email_map_v1';

// Prevents onAuthStateChanged from racing with explicit registration/login writes
let explicitAuthInProgress = false;

export function isExplicitAuthInProgress(): boolean {
  return explicitAuthInProgress;
}

function loadIdEmailMap(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(LOCAL_ID_EMAIL_MAP_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveIdEmailAlias(usernameLower: string, email: string): void {
  try {
    const map = loadIdEmailMap();
    map[usernameLower] = email;
    window.localStorage.setItem(LOCAL_ID_EMAIL_MAP_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function normalizeNinjaId(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 16);
}

export function isValidNinjaIdFormat(id: string): boolean {
  return /^[a-zA-Z0-9_]{3,16}$/.test(id);
}

export function friendlyAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg = err instanceof Error ? err.message : String(err);
  const combined = `${code} ${msg}`;

  if (combined.includes('auth/email-already-in-use')) return 'Email sudah terdaftar. Silakan masuk.';
  if (combined.includes('auth/invalid-email')) return 'Format email tidak valid.';
  if (combined.includes('auth/weak-password')) return 'Kata sandi minimal 6 karakter.';
  if (combined.includes('auth/user-not-found') || combined.includes('auth/invalid-credential')) {
    return 'Email/ID atau kata sandi salah.';
  }
  if (combined.includes('auth/wrong-password')) return 'Kata sandi salah.';
  if (combined.includes('auth/popup-closed-by-user')) return 'Login Google dibatalkan.';
  if (combined.includes('auth/popup-blocked')) {
    return 'Pop-up login diblokir browser. Izinkan pop-up lalu coba lagi.';
  }
  if (combined.includes('auth/unauthorized-domain')) {
    return 'Domain aplikasi belum diizinkan di Firebase Console (Authentication → Settings).';
  }
  if (combined.includes('auth/operation-not-allowed')) {
    return 'Login Email/Password belum diaktifkan di Firebase Console (Authentication → Sign-in method).';
  }
  if (combined.includes('auth/network-request-failed')) {
    return 'Koneksi jaringan bermasalah. Periksa internet lalu coba lagi.';
  }
  if (combined.includes('auth/too-many-requests')) return 'Terlalu banyak percobaan. Coba lagi sebentar.';
  if (combined.includes('permission-denied') || combined.includes('Missing or insufficient permissions')) {
    return 'Akses database ditolak. Coba keluar lalu masuk kembali.';
  }
  if (combined.includes('ID Ninja sudah dipakai')) return 'ID Ninja sudah dipakai. Pilih ID lain.';
  if (
    !msg.includes('Firebase:') &&
    !msg.trim().startsWith('{') &&
    msg.trim().length > 0 &&
    msg.trim().length < 120
  ) {
    return msg;
  }
  return 'Gagal masuk/mendaftar. Periksa data atau coba lagi sebentar.';
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function ensureUserProfile(user: User, preferredUsername?: string): Promise<PlayerProfile> {
  const publicRef = doc(db, 'users', user.uid, 'public', 'profile');
  const privateRef = doc(db, 'users', user.uid, 'private', 'account');
  const isGM = isGameMasterAccount(user.email);

  let existingPublic: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(publicRef);
    if (snap.exists()) existingPublic = snap.data() as Record<string, unknown>;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, publicRef.path);
  }

  if (existingPublic) {
    const username = String(existingPublic.username || 'Ninja');
    const usernameLower = String(existingPublic.usernameLower || username.toLowerCase());
    const trophies = Number.isFinite(Number(existingPublic.trophies))
      ? Math.max(0, Math.floor(Number(existingPublic.trophies)))
      : 0;
    const effectiveGM = isGM || existingPublic.isGameMaster === true;

    // Sync isGameMaster flag once if owner logs in after rules update
    if (isGM && existingPublic.isGameMaster !== true) {
      try {
        await updateDoc(publicRef, {
          isGameMaster: true,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal; UI still shows Game Master badge
      }
    }

    const lastPlayedAtMs =
      typeof existingPublic.lastPlayedAtMs === 'number' && Number.isFinite(existingPublic.lastPlayedAtMs)
        ? existingPublic.lastPlayedAtMs
        : null;

    // Apply automatic inactivity decay for Legenda Rembulan (600+ trophies, floored at 590)
    let effectiveTrophies = trophies;
    const decay = computeInactivityDecay(trophies, lastPlayedAtMs, Date.now());
    if (decay.deducted > 0) {
      effectiveTrophies = decay.newTrophies;
      try {
        await updateDoc(publicRef, {
          trophies: effectiveTrophies,
          lastPlayedAtMs: Date.now(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // non-fatal
      }
    }

    const coins = Number.isFinite(Number(existingPublic.coins))
      ? Math.max(0, Math.floor(Number(existingPublic.coins)))
      : 0;
    const crystals = Number.isFinite(Number(existingPublic.crystals))
      ? Math.max(0, Math.floor(Number(existingPublic.crystals)))
      : 0;
    const snowflakes = Number.isFinite(Number(existingPublic.snowflakes))
      ? Math.max(0, Math.floor(Number(existingPublic.snowflakes)))
      : 0;
    const eventTokens = Number.isFinite(Number(existingPublic.eventTokens))
      ? Math.max(0, Math.floor(Number(existingPublic.eventTokens)))
      : 0;
    const souls = Number.isFinite(Number(existingPublic.souls))
      ? Math.max(0, Math.floor(Number(existingPublic.souls)))
      : 0;
    const ownedSkins = Array.isArray(existingPublic.ownedSkins)
      ? (existingPublic.ownedSkins as string[]).filter((s) => typeof s === 'string')
      : ['default'];
    const ownedEmotes = Array.isArray(existingPublic.ownedEmotes)
      ? (existingPublic.ownedEmotes as string[]).filter((s) => typeof s === 'string')
      : ['wave'];
    const ownedNickStyles = Array.isArray(existingPublic.ownedNickStyles)
      ? (existingPublic.ownedNickStyles as string[]).filter((s) => typeof s === 'string')
      : ['default'];
    const equippedNickStyle =
      typeof existingPublic.equippedNickStyle === 'string' && existingPublic.equippedNickStyle
        ? existingPublic.equippedNickStyle
        : 'default';
    const bio = typeof existingPublic.bio === 'string' ? existingPublic.bio : '';
    const rawCreated = existingPublic.createdAt as { toMillis?: () => number } | undefined;
    const createdAtMs =
      rawCreated && typeof rawCreated.toMillis === 'function' ? rawCreated.toMillis() : null;
    const equippedSkin = (
      typeof existingPublic.equippedSkin === 'string' && existingPublic.equippedSkin
        ? existingPublic.equippedSkin
        : 'default'
    ) as NinjaSkinId;
    const specialTitle = isValidSpecialTitle(existingPublic.specialTitle)
      ? existingPublic.specialTitle
      : null;
    const topBestRank =
      typeof existingPublic.topBestRank === 'number' && existingPublic.topBestRank >= 1
        ? Math.floor(existingPublic.topBestRank)
        : null;
    const top10Count = Number.isFinite(Number(existingPublic.top10Count))
      ? Math.max(0, Math.floor(Number(existingPublic.top10Count)))
      : 0;
    const lastSeasonLabel =
      typeof existingPublic.lastSeasonLabel === 'string' ? existingPublic.lastSeasonLabel : null;

    if (user.email) saveIdEmailAlias(usernameLower, user.email);
    return {
      uid: user.uid,
      username,
      usernameLower,
      displayName: String(existingPublic.displayName || username),
      email: user.email || '',
      trophies: effectiveTrophies,
      isGameMaster: effectiveGM,
      guildId: typeof existingPublic.guildId === 'string' ? existingPublic.guildId : null,
      coins,
      crystals,
      snowflakes,
      eventTokens,
      souls,
      ownedSkins,
      equippedSkin,
      ownedEmotes,
      ownedNickStyles,
      equippedNickStyle,
      bio,
      createdAtMs,
      specialTitle,
      lastPlayedAtMs: decay.deducted > 0 ? Date.now() : lastPlayedAtMs,
      topBestRank,
      top10Count,
      lastSeasonLabel,
    };
  }

  const emailPrefix = user.email ? user.email.split('@')[0] : 'ninja';
  let baseName = normalizeNinjaId(preferredUsername || user.displayName || emailPrefix);
  if (baseName.length < 3) baseName = `ninja_${user.uid.slice(0, 4)}`;
  const uniqueCandidate = preferredUsername
    ? baseName
    : `${baseName.slice(0, 11)}${Math.floor(10 + Math.random() * 89)}`;
  const finalUsername = normalizeNinjaId(uniqueCandidate);
  const usernameLower = finalUsername.toLowerCase();
  const displayName = (user.displayName || finalUsername).trim().slice(0, 20) || finalUsername;

  const batch = writeBatch(db);
  batch.set(publicRef, {
    uid: user.uid,
    username: finalUsername,
    usernameLower,
    displayName,
    trophies: 0,
    isGameMaster: isGM,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(privateRef, {
    uid: user.uid,
    email: user.email || `${usernameLower}@local.invalid`,
    usernameLower,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    try {
      const retry = await getDoc(publicRef);
      if (retry.exists()) {
        const d = retry.data();
        const u = String(d.username || finalUsername);
        const ul = String(d.usernameLower || usernameLower);
        if (user.email) saveIdEmailAlias(ul, user.email);
        return {
          uid: user.uid,
          username: u,
          usernameLower: ul,
          displayName: String(d.displayName || u),
          email: user.email || '',
          trophies: Number(d.trophies || 0),
          isGameMaster: isGM || d.isGameMaster === true,
          coins: Number(d.coins || 0),
          crystals: Number(d.crystals || 0),
          snowflakes: Number(d.snowflakes || 0),
          eventTokens: Number(d.eventTokens || 0),
          souls: Number(d.souls || 0),
          ownedSkins: Array.isArray(d.ownedSkins) ? (d.ownedSkins as string[]) : ['default'],
          ownedEmotes: Array.isArray(d.ownedEmotes) ? (d.ownedEmotes as string[]) : ['wave'],
          equippedSkin: (typeof d.equippedSkin === 'string' ? d.equippedSkin : 'default') as NinjaSkinId,
          specialTitle: isValidSpecialTitle(d.specialTitle) ? d.specialTitle : null,
          lastPlayedAtMs: typeof d.lastPlayedAtMs === 'number' ? d.lastPlayedAtMs : null,
          topBestRank: typeof d.topBestRank === 'number' ? d.topBestRank : null,
          top10Count: Number(d.top10Count || 0),
          lastSeasonLabel: typeof d.lastSeasonLabel === 'string' ? d.lastSeasonLabel : null,
        };
      }
    } catch {
      // fall through
    }
    handleFirestoreError(error, OperationType.WRITE, publicRef.path);
  }

  if (user.email) saveIdEmailAlias(usernameLower, user.email);

  return {
    uid: user.uid,
    username: finalUsername,
    usernameLower,
    displayName,
    email: user.email || '',
    trophies: 0,
    isGameMaster: isGM,
    coins: 0,
    crystals: 0,
    snowflakes: 0,
    eventTokens: 0,
    souls: 0,
    ownedSkins: ['default'],
    ownedEmotes: ['wave'],
    ownedNickStyles: ['default'],
    equippedNickStyle: 'default',
    bio: '',
    createdAtMs: Date.now(),
    equippedSkin: 'default',
    specialTitle: null,
    lastPlayedAtMs: Date.now(),
    topBestRank: null,
    top10Count: 0,
    lastSeasonLabel: null,
  };
}

export async function loginWithGoogle(): Promise<PlayerProfile> {
  explicitAuthInProgress = true;
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return await ensureUserProfile(cred.user);
  } finally {
    explicitAuthInProgress = false;
  }
}

export async function registerWithNinjaId(
  rawId: string,
  rawEmail: string,
  password: string
): Promise<PlayerProfile> {
  const username = normalizeNinjaId(rawId);
  if (!isValidNinjaIdFormat(username)) {
    throw new Error('ID Ninja harus 3-16 karakter (huruf, angka, atau _).');
  }
  const email = rawEmail.trim().toLowerCase();
  if (!email.includes('@') || !email.includes('.')) {
    throw new Error('Masukkan alamat email valid (digunakan jika lupa kata sandi).');
  }
  if (password.length < 6) {
    throw new Error('Kata sandi minimal 6 karakter.');
  }
  const usernameLower = username.toLowerCase();
  const isGM = isGameMasterAccount(email);

  explicitAuthInProgress = true;
  try {
    const usernameRef = doc(db, 'usernames', usernameLower);
    try {
      const existingName = await getDoc(usernameRef);
      if (existingName.exists()) {
        throw new Error('ID Ninja sudah dipakai');
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes('ID Ninja sudah dipakai')) {
        throw error;
      }
    }

    const cred = await createUserWithEmailAndPassword(auth, email, password);

    try {
      await updateProfile(cred.user, { displayName: username });
    } catch {
      // Non-fatal
    }

    const publicRef = doc(db, 'users', cred.user.uid, 'public', 'profile');
    const privateRef = doc(db, 'users', cred.user.uid, 'private', 'account');

    const batch = writeBatch(db);
    batch.set(usernameRef, {
      uid: cred.user.uid,
      username,
      createdAt: serverTimestamp(),
    });
    batch.set(publicRef, {
      uid: cred.user.uid,
      username,
      usernameLower,
      displayName: username,
      trophies: 0,
      isGameMaster: isGM,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(privateRef, {
      uid: cred.user.uid,
      email,
      usernameLower,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch {
      await setDoc(publicRef, {
        uid: cred.user.uid,
        username,
        usernameLower,
        displayName: username,
        trophies: 0,
        isGameMaster: isGM,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(privateRef, {
        uid: cred.user.uid,
        email,
        usernameLower,
        updatedAt: serverTimestamp(),
      });
    }

    saveIdEmailAlias(usernameLower, email);

    return {
      uid: cred.user.uid,
      username,
      usernameLower,
      displayName: username,
      email,
      trophies: 0,
      isGameMaster: isGM,
      coins: 0,
      crystals: 0,
      snowflakes: 0,
      eventTokens: 0,
      souls: 0,
      ownedSkins: ['default'],
      ownedEmotes: ['wave'],
      ownedNickStyles: ['default'],
      equippedNickStyle: 'default',
      bio: '',
      createdAtMs: Date.now(),
      equippedSkin: 'default',
      specialTitle: null,
      lastPlayedAtMs: Date.now(),
      topBestRank: null,
      top10Count: 0,
      lastSeasonLabel: null,
    };
  } finally {
    explicitAuthInProgress = false;
  }
}

export async function loginWithIdOrEmail(identifier: string, password: string): Promise<PlayerProfile> {
  const trimmed = identifier.trim();
  let emailToUse = trimmed;
  if (!trimmed.includes('@')) {
    const aliasMap = loadIdEmailMap();
    const resolved = aliasMap[trimmed.toLowerCase()];
    if (!resolved) {
      throw new Error('Masukkan alamat email terdaftar untuk masuk dari perangkat baru.');
    }
    emailToUse = resolved;
  }

  explicitAuthInProgress = true;
  try {
    const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
    return await ensureUserProfile(cred.user);
  } finally {
    explicitAuthInProgress = false;
  }
}

export async function sendPasswordReset(identifierOrEmail: string): Promise<void> {
  const trimmed = identifierOrEmail.trim();
  let emailToUse = trimmed;
  if (!trimmed.includes('@')) {
    const aliasMap = loadIdEmailMap();
    const resolved = aliasMap[trimmed.toLowerCase()];
    if (!resolved) {
      throw new Error('Masukkan alamat email terdaftar untuk menerima tautan reset.');
    }
    emailToUse = resolved;
  }
  await sendPasswordResetEmail(auth, emailToUse);
}

export async function changeUsername(
  currentProfile: PlayerProfile,
  rawNewId: string
): Promise<PlayerProfile> {
  if (!auth.currentUser || auth.currentUser.uid !== currentProfile.uid) {
    throw new Error('Silakan masuk terlebih dahulu.');
  }

  const newUsername = normalizeNinjaId(rawNewId);
  if (!isValidNinjaIdFormat(newUsername)) {
    throw new Error('Username/ID Ninja harus 3-16 karakter (huruf, angka, atau _).');
  }
  const newLower = newUsername.toLowerCase();

  if (newUsername === currentProfile.username) {
    return currentProfile;
  }

  const publicRef = doc(db, 'users', currentProfile.uid, 'public', 'profile');
  const privateRef = doc(db, 'users', currentProfile.uid, 'private', 'account');

  if (newLower !== currentProfile.usernameLower) {
    const newNameRef = doc(db, 'usernames', newLower);
    const oldNameRef = doc(db, 'usernames', currentProfile.usernameLower);
    let exists = false;
    let ownsOld = false;
    try {
      const [newSnap, oldSnap] = await Promise.all([getDoc(newNameRef), getDoc(oldNameRef)]);
      exists = newSnap.exists() && newSnap.data()?.uid !== currentProfile.uid;
      ownsOld = oldSnap.exists() && oldSnap.data()?.uid === currentProfile.uid;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, newNameRef.path);
    }
    if (exists) {
      throw new Error('ID Ninja sudah dipakai');
    }

    const batch = writeBatch(db);
    if (ownsOld) {
      batch.delete(oldNameRef);
    }
    batch.set(newNameRef, {
      uid: currentProfile.uid,
      username: newUsername,
      createdAt: serverTimestamp(),
    });
    batch.update(publicRef, {
      username: newUsername,
      usernameLower: newLower,
      displayName: newUsername,
      updatedAt: serverTimestamp(),
    });
    batch.update(privateRef, {
      usernameLower: newLower,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, publicRef.path);
    }
  } else {
    const batch = writeBatch(db);
    batch.update(publicRef, {
      username: newUsername,
      displayName: newUsername,
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, publicRef.path);
    }
  }

  try {
    await updateProfile(auth.currentUser, { displayName: newUsername });
  } catch {
    // Profile already saved in Firestore
  }

  // Immediately propagate renamed nickname to online leaderboard docs & guild member entry
  const safeName = newUsername.slice(0, 16);
  const syncTargets = [
    doc(db, 'scores_classic', currentProfile.uid),
    doc(db, 'scores_rush', currentProfile.uid),
  ];
  await Promise.all(
    syncTargets.map(async (ref) => {
      try {
        const snap = await getDoc(ref);
        if (snap.exists() && snap.data().uid === currentProfile.uid) {
          await updateDoc(ref, {
            playerName: safeName,
            createdAt: serverTimestamp(),
          });
        }
      } catch {
        // Non-fatal; enrichEntriesWithLiveProfiles also reflects live username
      }
    })
  );

  if (currentProfile.guildId) {
    try {
      await updateDoc(doc(db, 'guilds', currentProfile.guildId, 'members', currentProfile.uid), {
        name: safeName,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal
    }
  }

  if (currentProfile.email) {
    saveIdEmailAlias(newLower, currentProfile.email);
  }

  return {
    ...currentProfile,
    username: newUsername,
    usernameLower: newLower,
    displayName: newUsername,
  };
}

/**
 * Updates a player's Duel Kembar trophy count (+20 win, -10 loss, min 0) safely in Firestore.
 */
export async function awardDuelTrophies(
  currentProfile: PlayerProfile,
  won: boolean
): Promise<number> {
  const publicRef = doc(db, 'users', currentProfile.uid, 'public', 'profile');
  let latest = currentProfile.trophies;

  try {
    const snap = await getDoc(publicRef);
    if (snap.exists() && Number.isFinite(Number(snap.data().trophies))) {
      latest = Math.max(0, Math.floor(Number(snap.data().trophies)));
    }
  } catch {
    // fallback to currentProfile.trophies
  }

  const nextTrophies = applyDuelTrophyDelta(latest, won);
  try {
    await updateDoc(publicRef, {
      trophies: nextTrophies,
      lastPlayedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal UI fallback
  }
  return nextTrophies;
}

export async function touchLastPlayedAt(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid, 'public', 'profile'), {
      lastPlayedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal offline tolerance
  }
}

export async function updateProfileBio(uid: string, rawBio: string): Promise<string> {
  const bio = rawBio.trim().slice(0, 140);
  await updateDoc(doc(db, 'users', uid, 'public', 'profile'), {
    bio,
    updatedAt: serverTimestamp(),
  });
  return bio;
}

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}
