import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { OperationType, auth, db, googleProvider, handleFirestoreError } from '../firebase';

export interface PlayerProfile {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  email: string;
  emailVerified: boolean;
}

const LOCAL_ID_EMAIL_MAP_KEY = 'kage_climb_id_email_map_v1';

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
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('auth/email-already-in-use')) return 'Email sudah terdaftar. Silakan masuk.';
  if (msg.includes('auth/invalid-email')) return 'Format email tidak valid.';
  if (msg.includes('auth/weak-password')) return 'Kata sandi minimal 6 karakter.';
  if (msg.includes('auth/user-not-found') || msg.includes('auth/invalid-credential')) {
    return 'Email/ID atau kata sandi salah.';
  }
  if (msg.includes('auth/wrong-password')) return 'Kata sandi salah.';
  if (msg.includes('auth/popup-closed-by-user')) return 'Login Google dibatalkan.';
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Login Email/Password belum diaktifkan di Firebase Console.';
  }
  if (msg.includes('auth/too-many-requests')) return 'Terlalu banyak percobaan. Coba lagi sebentar.';
  if (msg.includes('ID Ninja sudah dipakai')) return 'ID Ninja sudah dipakai. Pilih ID lain.';
  return 'Terjadi kesalahan autentikasi. Silakan coba lagi.';
}

export function subscribeAuthState(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function ensureUserProfile(user: User, preferredUsername?: string): Promise<PlayerProfile> {
  const publicRef = doc(db, 'users', user.uid, 'public', 'profile');
  const privateRef = doc(db, 'users', user.uid, 'private', 'account');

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
    if (user.email) saveIdEmailAlias(usernameLower, user.email);
    return {
      uid: user.uid,
      username,
      usernameLower,
      displayName: String(existingPublic.displayName || username),
      email: user.email || '',
      emailVerified: user.emailVerified,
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

  try {
    await setDoc(publicRef, {
      uid: user.uid,
      username: finalUsername,
      usernameLower,
      displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, publicRef.path);
  }

  try {
    await setDoc(privateRef, {
      uid: user.uid,
      email: user.email || `${usernameLower}@local.invalid`,
      usernameLower,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, privateRef.path);
  }

  if (user.email) saveIdEmailAlias(usernameLower, user.email);

  return {
    uid: user.uid,
    username: finalUsername,
    usernameLower,
    displayName,
    email: user.email || '',
    emailVerified: user.emailVerified,
  };
}

export async function loginWithGoogle(): Promise<PlayerProfile> {
  const cred = await signInWithPopup(auth, googleProvider);
  return ensureUserProfile(cred.user);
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
  if (!email.includes('@')) {
    throw new Error('Masukkan alamat email valid untuk verifikasi & reset kata sandi.');
  }
  const usernameLower = username.toLowerCase();

  // Check if ID is already reserved before creating Auth account
  const usernameRef = doc(db, 'usernames', usernameLower);
  const existingName = await getDoc(usernameRef);
  if (existingName.exists()) {
    throw new Error('ID Ninja sudah dipakai');
  }

  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName: username });

  // Reserve username + create split public/private profile atomically
  const batch = writeBatch(db);
  batch.set(usernameRef, {
    uid: cred.user.uid,
    username,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', cred.user.uid, 'public', 'profile'), {
    uid: cred.user.uid,
    username,
    usernameLower,
    displayName: username,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'users', cred.user.uid, 'private', 'account'), {
    uid: cred.user.uid,
    email,
    usernameLower,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `usernames/${usernameLower}`);
  }

  saveIdEmailAlias(usernameLower, email);

  try {
    await sendEmailVerification(cred.user);
  } catch {
    // Verification email optional fallback if provider throttles
  }

  return {
    uid: cred.user.uid,
    username,
    usernameLower,
    displayName: username,
    email,
    emailVerified: cred.user.emailVerified,
  };
}

export async function loginWithIdOrEmail(identifier: string, password: string): Promise<PlayerProfile> {
  const trimmed = identifier.trim();
  let emailToUse = trimmed;
  if (!trimmed.includes('@')) {
    const aliasMap = loadIdEmailMap();
    const resolved = aliasMap[trimmed.toLowerCase()];
    if (!resolved) {
      throw new Error('Untuk login dari perangkat baru, masukkan alamat email terdaftar.');
    }
    emailToUse = resolved;
  }

  const cred = await signInWithEmailAndPassword(auth, emailToUse, password);
  return ensureUserProfile(cred.user);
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

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) throw new Error('Silakan masuk terlebih dahulu.');
  await sendEmailVerification(auth.currentUser);
}

export async function refreshEmailVerified(): Promise<boolean> {
  if (!auth.currentUser) return false;
  await reload(auth.currentUser);
  return auth.currentUser.emailVerified;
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
    let exists = false;
    try {
      const snap = await getDoc(newNameRef);
      exists = snap.exists() && snap.data()?.uid !== currentProfile.uid;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, newNameRef.path);
    }
    if (exists) {
      throw new Error('ID Ninja sudah dipakai');
    }

    const batch = writeBatch(db);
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
    // Only capitalization changed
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

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}
