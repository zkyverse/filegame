import React, { useEffect, useState } from 'react';
import {
  PlayerProfile,
  changeUsername,
  friendlyAuthError,
  loginWithGoogle,
  loginWithIdOrEmail,
  logoutAccount,
  refreshEmailVerified,
  registerWithNinjaId,
  resendVerificationEmail,
  sendPasswordReset,
} from '../services/authService';

interface AuthModalProps {
  profile: PlayerProfile | null;
  onAuthenticated: (profile: PlayerProfile) => void;
  onSignedOut: () => void;
  onClose: () => void;
}

type AuthTab = 'login' | 'register' | 'reset';

export const AuthModal: React.FC<AuthModalProps> = ({
  profile,
  onAuthenticated,
  onSignedOut,
  onClose,
}) => {
  const [tab, setTab] = useState<AuthTab>('login');
  const [identifier, setIdentifier] = useState('');
  const [ninjaId, setNinjaId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newUsername, setNewUsername] = useState(profile?.username || '');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    setNewUsername(profile?.username || '');
  }, [profile?.username]);

  const handleGoogle = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      const p = await loginWithGoogle();
      onAuthenticated(p);
      onClose();
    } catch (err) {
      setErrorMsg(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!identifier.trim() || !password) {
      setErrorMsg('Isi ID/Email dan kata sandi.');
      return;
    }
    setBusy(true);
    try {
      const p = await loginWithIdOrEmail(identifier, password);
      onAuthenticated(p);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error && !err.message.includes('Firebase:') ? err.message : friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!ninjaId.trim() || !email.trim() || password.length < 6) {
      setErrorMsg('Isi ID Ninja (3-16 karakter), email valid, dan kata sandi min. 6 karakter.');
      return;
    }
    setBusy(true);
    try {
      const p = await registerWithNinjaId(ninjaId, email, password);
      onAuthenticated(p);
      setInfoMsg('Akun berhasil dibuat! Cek email untuk konfirmasi akun.');
    } catch (err) {
      setErrorMsg(err instanceof Error && !err.message.includes('Firebase:') ? err.message : friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Masukkan email terdaftar.');
      return;
    }
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setInfoMsg('Tautan reset kata sandi sudah dikirim ke emailmu.');
    } catch (err) {
      setErrorMsg(err instanceof Error && !err.message.includes('Firebase:') ? err.message : friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerify = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await resendVerificationEmail();
      setInfoMsg('Email konfirmasi dikirim ulang.');
    } catch (err) {
      setErrorMsg(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerify = async () => {
    setBusy(true);
    try {
      const ok = await refreshEmailVerified();
      if (ok && profile) {
        onAuthenticated({ ...profile, emailVerified: true });
        setInfoMsg('Email sudah terverifikasi!');
      } else {
        setInfoMsg('Belum terverifikasi. Silakan klik tautan di emailmu terlebih dahulu.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleChangeUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setErrorMsg('');
    setInfoMsg('');
    if (!newUsername.trim()) {
      setErrorMsg('Masukkan username baru.');
      return;
    }
    setBusy(true);
    try {
      const updated = await changeUsername(profile, newUsername);
      onAuthenticated(updated);
      setNewUsername(updated.username);
      setInfoMsg(`Username berhasil diubah menjadi @${updated.username}!`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && !err.message.includes('Firebase:')
          ? err.message
          : friendlyAuthError(err)
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await logoutAccount();
      onSignedOut();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d0816]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="pixel-panel flex max-h-[92vh] w-full max-w-md flex-col gap-4 overflow-y-auto p-5 sm:p-6">
        <div className="flex items-center justify-between border-b-2 border-[#3b242e] pb-3">
          <h2 id="auth-modal-title" className="font-pixel text-sm sm:text-base text-[#ffd43b]">
            {profile ? 'AKUN NINJA' : 'MASUK / DAFTAR'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-3 py-1.5 text-[10px] text-[#f8efd4]"
          >
            TUTUP
          </button>
        </div>

        {profile ? (
          <div className="flex flex-col gap-3">
            <div className="bg-[#181124] border-2 border-[#3b242e] p-3.5 text-sm">
              <div className="font-pixel text-xs text-[#ffd43b]">{profile.displayName}</div>
              <div className="mt-1 text-xs text-[#cbb9d9]">ID: @{profile.username}</div>
              {profile.email && (
                <div className="mt-0.5 text-xs text-[#cbb9d9]">{profile.email}</div>
              )}
              <div className="mt-2 text-xs font-semibold">
                {profile.emailVerified ? (
                  <span className="text-[#69db7c]">Email terverifikasi</span>
                ) : (
                  <span className="text-[#ffd43b]">Email belum terverifikasi</span>
                )}
              </div>
            </div>

            {!profile.emailVerified && profile.email && (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerify}
                  className="pixel-btn flex-1 cursor-pointer bg-[#2a213d] py-2 text-xs font-bold text-[#ffe066]"
                >
                  Kirim ulang verifikasi
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckVerify}
                  className="pixel-btn flex-1 cursor-pointer bg-[#2b8a3e] py-2 text-xs font-bold text-white"
                >
                  Cek status
                </button>
              </div>
            )}

            <form
              onSubmit={handleChangeUsername}
              className="flex flex-col gap-2 border-2 border-[#3b242e] bg-[#181124] p-3"
            >
              <label htmlFor="edit-username-input" className="text-xs font-bold text-[#d4a359]">
                Ubah Username / ID Ninja
              </label>
              <div className="flex gap-2">
                <input
                  id="edit-username-input"
                  type="text"
                  maxLength={16}
                  value={newUsername}
                  onChange={(e) => {
                    setNewUsername(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="mis. KageBaru_99"
                  className="min-w-0 flex-1 border-2 border-[#d4a359] bg-[#120b1c] px-3 py-2 text-sm text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="pixel-btn font-pixel cursor-pointer bg-[#2b8a3e] px-3 py-2 text-[10px] text-white whitespace-nowrap shrink-0"
                >
                  SIMPAN ID
                </button>
              </div>
              <span className="text-[11px] text-[#a795b8]">
                3-16 karakter (huruf, angka, atau _).
              </span>
            </form>

            {infoMsg && <p className="text-xs font-semibold text-[#8ce99a]">{infoMsg}</p>}
            {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}

            <button
              type="button"
              disabled={busy}
              onClick={handleLogout}
              className="pixel-btn font-pixel mt-1 w-full cursor-pointer bg-[#b91c1c] py-3 text-xs text-white"
            >
              KELUAR AKUN
            </button>
          </div>
        ) : (
          <>
            {/* Google Gmail login */}
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="pixel-btn flex w-full cursor-pointer items-center justify-center gap-2.5 bg-[#fff9e6] py-3 text-sm font-bold text-[#181124]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12Z" />
              </svg>
              Masuk dengan Gmail / Google
            </button>

            <div className="flex items-center gap-2 text-[11px] text-[#a795b8]">
              <span className="h-px flex-1 bg-[#3b242e]" />
              <span>atau akun ID & sandi</span>
              <span className="h-px flex-1 bg-[#3b242e]" />
            </div>

            {/* Tab selector */}
            <div className="grid grid-cols-3 gap-1 bg-[#160f24] p-1 border-2 border-[#3b242e]">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`cursor-pointer py-1.5 text-xs font-bold ${
                  tab === 'login' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`cursor-pointer py-1.5 text-xs font-bold ${
                  tab === 'register' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
                }`}
              >
                Daftar
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('reset');
                  setErrorMsg('');
                  setInfoMsg('');
                }}
                className={`cursor-pointer py-1.5 text-xs font-bold ${
                  tab === 'reset' ? 'bg-[#d93829] text-[#fff9e6]' : 'text-[#cbb9d9] hover:text-white'
                }`}
              >
                Lupa PW
              </button>
            </div>

            {tab === 'login' && (
              <form onSubmit={handleLogin} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="auth-id" className="text-xs font-bold text-[#d4a359]">
                    Email atau ID Ninja
                  </label>
                  <input
                    id="auth-id"
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="email@gmail.com atau ID"
                    className="border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-sm text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="auth-pw" className="text-xs font-bold text-[#d4a359]">
                    Kata Sandi
                  </label>
                  <input
                    id="auth-pw"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-sm text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="pixel-btn font-pixel mt-1 w-full cursor-pointer bg-[#d93829] py-3 text-xs text-[#fff9e6]"
                >
                  {busy ? 'MEMPROSES...' : 'MASUK'}
                </button>
              </form>
            )}

            {tab === 'register' && (
              <form onSubmit={handleRegister} className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="reg-id" className="text-xs font-bold text-[#d4a359]">
                    ID Ninja (unik)
                  </label>
                  <input
                    id="reg-id"
                    type="text"
                    maxLength={16}
                    value={ninjaId}
                    onChange={(e) => setNinjaId(e.target.value)}
                    placeholder="mis. Kage_07"
                    className="border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-sm text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="reg-email" className="text-xs font-bold text-[#d4a359]">
                    Email (konfirmasi & reset PW)
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@gmail.com"
                    className="border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-sm text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="reg-pw" className="text-xs font-bold text-[#d4a359]">
                    Kata Sandi
                  </label>
                  <input
                    id="reg-pw"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-sm text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="pixel-btn font-pixel mt-1 w-full cursor-pointer bg-[#2b8a3e] py-3 text-xs text-white"
                >
                  {busy ? 'MENDAFTAR...' : 'DAFTAR AKUN'}
                </button>
              </form>
            )}

            {tab === 'reset' && (
              <form onSubmit={handleReset} className="flex flex-col gap-3">
                <p className="text-xs text-[#d8cbe3]">
                  Kami akan mengirimkan tautan konfirmasi reset kata sandi ke email terdaftar.
                </p>
                <div className="flex flex-col gap-1">
                  <label htmlFor="reset-email" className="text-xs font-bold text-[#d4a359]">
                    Email Terdaftar
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@gmail.com"
                    className="border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-sm text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="pixel-btn font-pixel mt-1 w-full cursor-pointer bg-[#d97706] py-3 text-xs text-[#fff9e6]"
                >
                  {busy ? 'MENGIRIM...' : 'KIRIM RESET EMAIL'}
                </button>
              </form>
            )}

            {infoMsg && <p className="text-xs font-semibold text-[#8ce99a]">{infoMsg}</p>}
            {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}
          </>
        )}
      </div>
    </div>
  );
};
