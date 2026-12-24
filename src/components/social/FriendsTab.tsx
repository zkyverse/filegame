import React, { useEffect, useRef, useState } from 'react';
import { isSameSenderAsPrevious } from '../../game/guild';
import { PlayerProfile } from '../../services/authService';
import {
  ChatMessageItem,
  FriendRequestItem,
  FriendshipItem,
  removeFriendship,
  respondFriendRequest,
  sendFriendMessage,
  sendFriendRequestByNinjaId,
  subscribeFriendMessages,
  subscribeFriendships,
  subscribeIncomingFriendRequests,
} from '../../services/socialService';

interface FriendsTabProps {
  profile: PlayerProfile;
}

export const FriendsTab: React.FC<FriendsTabProps> = ({ profile }) => {
  const [targetId, setTargetId] = useState('');
  const [requests, setRequests] = useState<FriendRequestItem[]>([]);
  const [friends, setFriends] = useState<FriendshipItem[]>([]);
  const [activeFriend, setActiveFriend] = useState<FriendshipItem | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubReq = subscribeIncomingFriendRequests(profile.uid, setRequests);
    const unsubFriends = subscribeFriendships(profile.uid, (list) => {
      setFriends(list);
      setActiveFriend((prev) =>
        prev ? list.find((f) => f.pairId === prev.pairId) || null : null
      );
    });
    return () => {
      unsubReq();
      unsubFriends();
    };
  }, [profile.uid]);

  useEffect(() => {
    if (!activeFriend) {
      setMessages([]);
      return;
    }
    const unsub = subscribeFriendMessages(activeFriend.pairId, (msgs) => {
      setMessages(msgs);
    });
    return unsub;
  }, [activeFriend]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!targetId.trim()) return;
    setBusy(true);
    try {
      const sentTo = await sendFriendRequestByNinjaId(profile, targetId);
      setTargetId('');
      setInfoMsg(`Permintaan teman terkirim ke ${sentTo}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim permintaan.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (req: FriendRequestItem, accept: boolean) => {
    setErrorMsg('');
    setInfoMsg('');
    try {
      await respondFriendRequest(req, profile, accept);
      setInfoMsg(accept ? `${req.fromName} sekarang menjadi temanmu!` : 'Permintaan ditolak.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses permintaan.');
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFriend || !draft.trim()) return;
    const text = draft;
    setDraft('');
    try {
      await sendFriendMessage(activeFriend.pairId, profile, text);
    } catch {
      setErrorMsg('Gagal mengirim pesan.');
    }
  };

  if (activeFriend) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[#3b242e] pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setActiveFriend(null)}
              className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-2.5 py-1.5 text-[9px] text-[#f8efd4]"
            >
              ←
            </button>
            <div className="truncate font-pixel text-[11px] text-[#ffd43b]">
              {activeFriend.friendName}
            </div>
          </div>
          <span className="text-[10px] font-semibold text-[#8ce99a]">Chat Pribadi</span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-2 border-[#3b242e] bg-[#140e21] p-2.5">
          {messages.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#9c8ab0]">
              Belum ada pesan. Mulai sapa {activeFriend.friendName}!
            </p>
          ) : (
            <div className="flex flex-col">
              {messages.map((m, idx) => {
                const mine = m.senderUid === profile.uid;
                const sameAsPrev = isSameSenderAsPrevious(messages, idx);
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'} ${
                      idx === 0 ? '' : sameAsPrev ? 'mt-0.5' : 'mt-2.5'
                    }`}
                  >
                    {!sameAsPrev && (
                      <span className="mb-0.5 text-[10px] font-semibold text-[#b8a5cc]">
                        {mine ? 'Kamu' : m.senderName}
                      </span>
                    )}
                    <div
                      className={`max-w-[82%] break-words px-2.5 py-1.5 text-xs ${
                        mine
                          ? 'border border-[#d4a359] bg-[#4a2634] text-[#fff9e6]'
                          : 'border border-[#3f3159] bg-[#241a38] text-[#f1e9fa]'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={handleSendChat} className="flex shrink-0 gap-2 pt-0.5">
          <input
            type="text"
            maxLength={300}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Tulis pesan..."
            className="min-w-0 flex-1 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
          />
          <button
            type="submit"
            className="pixel-btn font-pixel cursor-pointer bg-[#d93829] px-3 py-2 text-[9px] text-white shrink-0"
          >
            KIRIM
          </button>
        </form>
        {errorMsg && <p className="shrink-0 text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
      {/* Add friend form */}
      <form onSubmit={handleAddFriend} className="flex gap-2">
        <input
          type="text"
          maxLength={16}
          value={targetId}
          onChange={(e) => {
            setTargetId(e.target.value);
            if (errorMsg) setErrorMsg('');
          }}
          placeholder="Cari ID Ninja teman..."
          className="min-w-0 flex-1 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="pixel-btn font-pixel cursor-pointer bg-[#2b8a3e] px-3 py-2 text-[9px] text-white whitespace-nowrap shrink-0"
        >
          {busy ? '...' : 'TAMBAH'}
        </button>
      </form>

      {infoMsg && <p className="text-xs font-semibold text-[#8ce99a]">{infoMsg}</p>}
      {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}

      {/* Incoming friend requests */}
      {requests.length > 0 && (
        <div className="flex flex-col gap-1.5 border-2 border-[#d4a359]/60 bg-[#231738] p-2.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#ffd43b]">
            Permintaan Masuk ({requests.length})
          </div>
          {requests.map((req) => (
            <div key={req.reqId} className="flex items-center justify-between gap-2 bg-[#160f24] px-2.5 py-2">
              <span className="truncate text-xs font-bold text-[#fff9e6]">{req.fromName}</span>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleRespond(req, true)}
                  className="cursor-pointer bg-[#2b8a3e] px-2.5 py-1 text-[10px] font-bold text-white"
                >
                  TERIMA
                </button>
                <button
                  type="button"
                  onClick={() => void handleRespond(req, false)}
                  className="cursor-pointer bg-[#5c222e] px-2 py-1 text-[10px] font-bold text-[#ffc9c9]"
                >
                  TOLAK
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Friends list */}
      <div className="flex flex-col gap-1.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a359]">
          Daftar Teman ({friends.length})
        </div>
        {friends.length === 0 ? (
          <div className="border-2 border-[#3b242e] bg-[#160f24]/80 py-6 px-3 text-center text-xs text-[#a795b8]">
            Belum ada teman. Tambahkan ninja lain menggunakan ID Ninja mereka!
          </div>
        ) : (
          friends.map((f) => (
            <div
              key={f.pairId}
              className="flex items-center justify-between gap-2 border-2 border-[#3b242e] bg-[#181124] px-3 py-2"
            >
              <span className="truncate text-xs font-bold text-[#fff9e6]">{f.friendName}</span>
              <div className="flex gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveFriend(f)}
                  className="pixel-btn cursor-pointer bg-[#d93829] px-2.5 py-1 text-[10px] font-bold text-white"
                >
                  CHAT
                </button>
                <button
                  type="button"
                  onClick={() => void removeFriendship(f.pairId)}
                  className="cursor-pointer border border-[#5c222e] bg-[#2a1622] px-2 py-1 text-[10px] font-semibold text-[#ff8787]"
                >
                  HAPUS
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
