import React, { useEffect, useState } from 'react';
import { DUEL_SUMMIT_TARGET } from '../game/types';
import { PlayerProfile } from '../services/authService';
import {
  DuelRoomData,
  cancelDuelRoom,
  createDuelRoom,
  findOrCreateQuickDuel,
  joinDuelRoomByCode,
  subscribeDuelRoom,
} from '../services/gameCloudService';

interface DuelLobbyModalProps {
  profile: PlayerProfile | null;
  onRequireLogin: () => void;
  onOpenFriendChat: () => void;
  onEnterDuel: (room: DuelRoomData) => void;
  onClose: () => void;
}

export const DuelLobbyModal: React.FC<DuelLobbyModalProps> = ({
  profile,
  onRequireLogin,
  onOpenFriendChat,
  onEnterDuel,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [waitingRoom, setWaitingRoom] = useState<DuelRoomData | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  // Listen for opponent joining while waiting in a room
  useEffect(() => {
    if (!waitingRoom) return;
    const unsub = subscribeDuelRoom(waitingRoom.roomId, (nextRoom) => {
      if (!nextRoom) return;
      if (nextRoom.status === 'countdown' || nextRoom.status === 'playing') {
        onEnterDuel(nextRoom);
      } else if (nextRoom.status === 'cancelled') {
        setWaitingRoom(null);
      }
    });
    return unsub;
  }, [waitingRoom, onEnterDuel]);

  const handleQuickMatch = async () => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const { room, joinedExisting } = await findOrCreateQuickDuel(
        profile.uid,
        profile.username,
        profile.equippedSkin ?? 'default'
      );
      if (joinedExisting || room.status === 'countdown' || room.status === 'playing') {
        onEnterDuel(room);
      } else {
        setWaitingRoom(room);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mencari lawan.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!profile) {
      onRequireLogin();
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const room = await createDuelRoom(
        profile.uid,
        profile.username,
        false,
        profile.equippedSkin ?? 'default'
      );
      setWaitingRoom(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      onRequireLogin();
      return;
    }
    if (!joinCode.trim()) {
      setErrorMsg('Masukkan kode room.');
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const room = await joinDuelRoomByCode(
        joinCode,
        profile.uid,
        profile.username,
        profile.equippedSkin ?? 'default'
      );
      onEnterDuel(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke room.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelWaiting = async () => {
    if (!waitingRoom) return;
    await cancelDuelRoom(waitingRoom.roomId);
    setWaitingRoom(null);
  };

  const handleCopyCode = async () => {
    if (!waitingRoom) return;
    try {
      await navigator.clipboard.writeText(waitingRoom.roomId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0816]/82 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="duel-lobby-title"
    >
      <div className="pixel-panel flex w-full max-w-md flex-col gap-4 p-5 sm:p-6">
        <div className="flex items-center justify-between border-b-2 border-[#3b242e] pb-3">
          <div>
            <h2 id="duel-lobby-title" className="font-pixel text-sm sm:text-base text-[#ffd43b]">
              DUEL KEMBAR
            </h2>
            <p className="mt-1 text-xs text-[#cbb9d9]">
              Balapan ke {DUEL_SUMMIT_TARGET}m · Kena dahan pusing 1 detik
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (waitingRoom) void handleCancelWaiting();
              onClose();
            }}
            className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-3 py-1.5 text-[10px] text-[#f8efd4]"
          >
            TUTUP
          </button>
        </div>

        {!profile ? (
          <div className="flex flex-col items-center gap-3 py-6 text-center">
            <p className="text-sm font-semibold text-[#f8efd4]">
              Masuk terlebih dahulu untuk bermain Duel Kembar online!
            </p>
            <button
              type="button"
              onClick={onRequireLogin}
              className="pixel-btn font-pixel cursor-pointer bg-[#d93829] px-6 py-3 text-xs text-[#fff9e6]"
            >
              MASUK / DAFTAR
            </button>
          </div>
        ) : waitingRoom ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <p className="text-sm font-semibold text-[#f8efd4]">
              {waitingRoom.isPublicMatchmaking
                ? 'Mencari ninja lawan secara acak...'
                : 'Menunggu teman bergabung ke room:'}
            </p>
            <div className="flex items-center gap-2 border-2 border-[#d4a359] bg-[#160f24] px-5 py-3">
              <span className="font-pixel text-2xl tracking-[0.22em] text-[#ffd43b]">
                {waitingRoom.roomId}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="pixel-btn cursor-pointer bg-[#2a213d] px-4 py-2 text-xs font-bold text-[#ffe066]"
              >
                {copied ? 'Kode disalin!' : 'Salin Kode Room'}
              </button>
              <button
                type="button"
                onClick={onOpenFriendChat}
                className="pixel-btn cursor-pointer bg-[#2e1e47] px-4 py-2 text-xs font-bold text-[#e5dbff]"
              >
                Chat Teman
              </button>
            </div>
            <button
              type="button"
              onClick={handleCancelWaiting}
              className="cursor-pointer text-xs font-semibold text-[#ff8787] underline underline-offset-4"
            >
              Batalkan & kembali
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={handleQuickMatch}
              className="pixel-btn font-pixel w-full cursor-pointer bg-[#d93829] py-3.5 text-xs text-[#fff9e6]"
            >
              {busy ? 'MENCARI...' : 'CARI LAWAN'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleCreateRoom}
              className="pixel-btn font-pixel w-full cursor-pointer bg-[#2b8a3e] py-3 text-xs text-white"
            >
              BUAT ROOM
            </button>

            <div className="flex items-center gap-2 text-[11px] text-[#a795b8]">
              <span className="h-px flex-1 bg-[#3b242e]" />
              <span>atau gabung room teman</span>
              <span className="h-px flex-1 bg-[#3b242e]" />
            </div>

            <form onSubmit={handleJoinRoom} className="flex gap-2">
              <input
                type="text"
                maxLength={10}
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="KODE ROOM"
                className="font-pixel flex-1 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs uppercase tracking-widest text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-4 py-2 text-[10px] text-[#ffd43b]"
              >
                GABUNG
              </button>
            </form>

            <button
              type="button"
              onClick={onOpenFriendChat}
              className="pixel-btn font-pixel w-full cursor-pointer bg-[#2e1e47] py-2.5 text-[10px] text-[#e5dbff]"
            >
              CHAT TEMAN (KIRIM / MINTA KODE)
            </button>

            {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
