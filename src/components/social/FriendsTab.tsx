import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PresenceEntry,
  formatLastSeen,
  isPlayerOnline,
  isSameSenderAsPrevious,
} from '../../game/guild';
import { PlayerProfile } from '../../services/authService';
import {
  ChatMessageItem,
  FriendRequestItem,
  FriendshipItem,
  markChatReadNow,
  removeFriendship,
  respondFriendRequest,
  sendFriendMessage,
  sendFriendRequestByNinjaId,
  subscribeFriendMessages,
  subscribeFriendships,
  subscribeIncomingFriendRequests,
  subscribePresenceMap,
} from '../../services/socialService';
import { StyledNickname } from '../StyledNickname';

interface FriendsTabProps {
  profile: PlayerProfile;
  unreadByPair?: Record<string, number>;
  onInspectPlayer?: (target: { uid?: string; ninjaId?: string }) => void;
}

export const FriendsTab: React.FC<FriendsTabProps> = ({
  profile,
  unreadByPair = {},
  onInspectPlayer,
}) => {
  const [targetId, setTargetId] = useState('');
  const [requests, setRequests] = useState<FriendRequestItem[]>([]);
  const [friends, setFriends] = useState<FriendshipItem[]>([]);
  const [activeFriend, setActiveFriend] = useState<FriendshipItem | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [presenceMap, setPresenceMap] = useState<Record<string, PresenceEntry>>({});
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsubReq = subscribeIncomingFriendRequests(profile.uid, setRequests);
    const unsubFriends = subscribeFriendships(profile.uid, (list) => {
      setFriends(list);
      setActiveFriend((prev) =>
        prev ? list.find((f) => f.pairId === prev.pairId) || null : null
      );
    });
    const unsubPresence = subscribePresenceMap((map, total) => {
      setPresenceMap(map);
      setTotalPlayers(total);
    });
    const ticker = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      unsubReq();
      unsubFriends();
      unsubPresence();
      window.clearInterval(ticker);
    };
  }, [profile.uid]);

  const onlineCount = useMemo(() => {
    let count = 0;
    for (const entry of Object.values(presenceMap)) {
      if (isPlayerOnline(entry.lastSeenAtMs, nowMs, entry.isOnline)) count++;
    }
    return Math.max(1, count); // Current viewer is online
  }, [presenceMap, nowMs]);

  const totalCountDisplay = Math.max(totalPlayers, onlineCount);

  useEffect(() => {
    if (!activeFriend) {
      setMessages([]);
      return;
    }
    markChatReadNow(profile.uid, `dm_${activeFriend.pairId}`);
    const unsub = subscribeFriendMessages(activeFriend.pairId, (msgs) => {
      setMessages(msgs);
      const latestMs = msgs.length > 0 ? msgs[msgs.length - 1].createdAtMs : Date.now();
      markChatReadNow(profile.uid, `dm_${activeFriend.pairId}`, latestMs);
    });
    return unsub;
  }, [activeFriend, profile.uid]);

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
    const friendEntry = presenceMap[activeFriend.friendUid];
    const friendOnline = isPlayerOnline(
      friendEntry?.lastSeenAtMs,
      nowMs,
      friendEntry?.isOnline
    );
    const friendStatusText = formatLastSeen(
      friendEntry?.lastSeenAtMs,
      nowMs,
      friendEntry?.isOnline
    );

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
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => onInspectPlayer?.({ uid: activeFriend.friendUid })}
                className="truncate font-pixel text-[11px] text-[#ffd43b] hover:underline cursor-pointer"
              >
                {activeFriend.friendName}
              </button>
              <div
                className={`mt-0.5 flex items-center gap-1 text-[10px] font-semibold ${
                  friendOnline ? 'text-[#69db7c]' : 'text-[#a795b8]'
                }`}
              >
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${
                    friendOnline ? 'bg-[#69db7c]' : 'bg-[#6c6278]'
                  }`}
                />
                <span>{friendStatusText}</span>
              </div>
            </div>
          </div>
          <span className="shrink-0 text-[10px] font-semibold text-[#8ce99a]">Chat Pribadi</span>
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
                        {mine ? (
                          'Kamu'
                        ) : (
                          <StyledNickname
                            name={m.senderName}
                            nickStyleId={m.senderNickStyle}
                            isGameMaster={Boolean(m.senderIsGameMaster)}
                            className="font-semibold"
                            wingClassName="h-3 w-3"
                          />
                        )}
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
        <div className="flex flex-wrap items-center justify-between gap-1.5 border border-[#3b242e] bg-[#160f24] px-2.5 py-1.5 text-[10px] font-bold">
          <span className="flex items-center gap-1.5 text-[#69db7c]">
            <span className="inline-block h-2 w-2 rounded-full bg-[#69db7c]" />
            Kage Online: {onlineCount}
          </span>
          {profile.isGameMaster && (
            <span className="text-[#ffd43b]">
              Total Ninja: {totalCountDisplay}
            </span>
          )}
        </div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a359]">
          Daftar Teman ({friends.length})
        </div>
        {friends.length === 0 ? (
          <div className="border-2 border-[#3b242e] bg-[#160f24]/80 py-6 px-3 text-center text-xs text-[#a795b8]">
            Belum ada teman. Tambahkan ninja lain menggunakan ID Ninja mereka!
          </div>
        ) : (
          friends.map((f) => {
            const entry = presenceMap[f.friendUid];
            const online = isPlayerOnline(entry?.lastSeenAtMs, nowMs, entry?.isOnline);
            const statusText = formatLastSeen(entry?.lastSeenAtMs, nowMs, entry?.isOnline);
            const unread = unreadByPair[f.pairId] || 0;
            return (
              <div
                key={f.pairId}
                className="flex items-center justify-between gap-2 border-2 border-[#3b242e] bg-[#181124] px-3 py-2"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onInspectPlayer?.({ uid: f.friendUid })}
                    className="truncate text-xs font-bold text-[#fff9e6] hover:text-[#ffd43b] hover:underline cursor-pointer text-left"
                  >
                    {f.friendName}
                  </button>
                  <div
                    className={`mt-0.5 flex items-center gap-1 text-[10px] font-semibold ${
                      online ? 'text-[#69db7c]' : 'text-[#a795b8]'
                    }`}
                  >
                    <span
                      className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                        online ? 'bg-[#69db7c]' : 'bg-[#6c6278]'
                      }`}
                    />
                    <span className="truncate">{statusText}</span>
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveFriend(f)}
                    className="pixel-btn relative cursor-pointer bg-[#d93829] px-2.5 py-1 text-[10px] font-bold text-white"
                  >
                    CHAT
                    {unread > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex min-w-[16px] items-center justify-center rounded-full border border-[#1a0b24] bg-[#ffd43b] px-1 text-[8px] font-extrabold text-[#1a0b24]">
                        {unread > 9 ? '9+' : unread}
                      </span>
                    )}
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
            );
          })
        )}
      </div>
    </div>
  );
};
