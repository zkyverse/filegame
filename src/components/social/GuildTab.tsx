import React, { useEffect, useRef, useState } from 'react';
import { GlobalEventsConfig, isGuildMissionActive } from '../../game/events';
import {
  GUILD_ROLE_LABELS,
  GuildRole,
  HELP_REQUEST_LIMITS,
  HelpRequestCurrency,
  compressGuildLogoFile,
  getGuildLevelInfo,
  isGuildOfficer,
  isSameSenderAsPrevious,
  matchesGuildSearch,
} from '../../game/guild';
import { PlayerProfile } from '../../services/authService';
import {
  ChatMessageItem,
  GuildData,
  GuildHelpRequest,
  GuildMemberItem,
  GuildMissionProgress,
  claimGuildMissionReward,
  claimHelpRequestPayout,
  createGuild,
  createGuildHelpRequest,
  donateToGuildHelpRequest,
  fetchAllGuilds,
  joinGuild,
  kickGuildMember,
  leaveGuild,
  markChatReadNow,
  sendGuildMessage,
  setGuildMemberRole,
  subscribeGuildHelpRequests,
  subscribeGuildMessages,
  subscribeGuildMissionProgress,
  transferGuildLeadership,
  updateGuildLogo,
} from '../../services/socialService';
import { GuildNameBadge } from '../GuildNameBadge';
import { StyledNickname } from '../StyledNickname';
import { TitleCrestBadge } from '../TitleCrestBadge';

interface GuildTabProps {
  profile: PlayerProfile;
  myGuild: GuildData | null;
  members: GuildMemberItem[];
  eventsConfig?: GlobalEventsConfig;
  onProfilePatched?: (patch: Partial<PlayerProfile>) => void;
  onGuildChanged: (guildId: string | null) => void;
  onInspectPlayer?: (target: { uid?: string; ninjaId?: string }) => void;
}

export const GuildLogoThumb: React.FC<{
  logo: string | null;
  tag: string;
  size?: 'sm' | 'md';
}> = ({ logo, tag, size = 'md' }) => {
  const cls = size === 'sm' ? 'h-9 w-9 text-[9px]' : 'h-12 w-12 text-xs';
  if (logo) {
    return (
      <img
        src={logo}
        alt={`Logo ${tag}`}
        className={`${cls} shrink-0 border-2 border-[#d4a359] object-cover bg-[#160f24]`}
      />
    );
  }
  return (
    <div
      className={`${cls} font-pixel shrink-0 flex items-center justify-center border-2 border-[#d4a359] bg-[#2a1d3d] text-[#ffd43b]`}
    >
      {tag.replace(/^#/, '').slice(0, 3)}
    </div>
  );
};

export const GuildTab: React.FC<GuildTabProps> = ({
  profile,
  myGuild,
  members,
  eventsConfig,
  onProfilePatched,
  onGuildChanged,
  onInspectPlayer,
}) => {
  const [subTab, setSubTab] = useState<'chat' | 'help' | 'members'>('chat');
  const [browseList, setBrowseList] = useState<GuildData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  // Create form state (5-char random alphanumeric tag assigned automatically, e.g. K87JH)
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  // Chat state
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState('');

  // Guild Mission & Help Requests state
  const [missionProg, setMissionProg] = useState<GuildMissionProgress | null>(null);
  const [helpRequests, setHelpRequests] = useState<GuildHelpRequest[]>([]);
  const [helpCurrency, setHelpCurrency] = useState<HelpRequestCurrency>('coins');
  const [helpNote, setHelpNote] = useState('');

  const [busy, setBusy] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const createFileRef = useRef<HTMLInputElement | null>(null);
  const editFileRef = useRef<HTMLInputElement | null>(null);

  const activeMission =
    eventsConfig && isGuildMissionActive(eventsConfig, Date.now())
      ? eventsConfig.guildMission ?? null
      : null;

  useEffect(() => {
    if (!myGuild) {
      void fetchAllGuilds().then(setBrowseList).catch(() => setBrowseList([]));
      setHelpRequests([]);
      return;
    }
    const unsubMsgs = subscribeGuildMessages(myGuild.guildId, setMessages);
    const unsubHelp = subscribeGuildHelpRequests(myGuild.guildId, setHelpRequests);
    return () => {
      unsubMsgs();
      unsubHelp();
    };
  }, [myGuild]);

  useEffect(() => {
    if (!myGuild || !activeMission?.id) {
      setMissionProg(null);
      return;
    }
    return subscribeGuildMissionProgress(myGuild.guildId, activeMission.id, setMissionProg);
  }, [myGuild, activeMission?.id]);

  useEffect(() => {
    if (myGuild && subTab === 'chat') {
      const latestMs = messages.length > 0 ? messages[messages.length - 1].createdAtMs : Date.now();
      markChatReadNow(profile.uid, `guild_${myGuild.guildId}`, latestMs);
    }
  }, [myGuild, subTab, messages, profile.uid]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const myMember = members.find((m) => m.uid === profile.uid);
  const myRole: GuildRole = myMember
    ? myMember.role
    : myGuild?.leaderUid === profile.uid
      ? 'leader'
      : myGuild?.coLeaderUids.includes(profile.uid)
        ? 'co_leader'
        : 'member';
  const amOfficer = isGuildOfficer(myRole);

  const handlePickLogo = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: 'create' | 'edit'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setInfoMsg('');
    try {
      const dataUrl = await compressGuildLogoFile(file);
      if (mode === 'create') {
        setLogoPreview(dataUrl);
      } else if (myGuild) {
        setBusy(true);
        await updateGuildLogo(myGuild.guildId, dataUrl);
        setInfoMsg('Logo guild berhasil diperbarui!');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat gambar.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      const created = await createGuild(profile, {
        name,
        description: desc,
        logoDataUrl: logoPreview,
      });
      setShowCreate(false);
      setName('');
      setDesc('');
      setLogoPreview(null);
      onGuildChanged(created.guildId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat guild.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (g: GuildData) => {
    setErrorMsg('');
    setBusy(true);
    try {
      await joinGuild(profile, g);
      onGuildChanged(g.guildId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal bergabung guild.');
    } finally {
      setBusy(false);
    }
  };

  const handleLeave = async () => {
    if (!myGuild) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await leaveGuild(profile, myGuild);
      onGuildChanged(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal keluar guild.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myGuild || !draft.trim()) return;
    const text = draft;
    setDraft('');
    try {
      await sendGuildMessage(myGuild.guildId, profile, myRole, text);
    } catch {
      setErrorMsg('Gagal mengirim pesan guild.');
    }
  };

  const handleTransferLeader = async (member: GuildMemberItem) => {
    if (!myGuild || myRole !== 'leader') return;
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await transferGuildLeadership(myGuild, profile.uid, member.uid);
      setInfoMsg(`Kepemimpinan guild ditukar ke ${member.name}! Kamu sekarang menjadi Wakil Pemimpin.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menukar pemimpin.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimMission = async () => {
    if (!myGuild || !activeMission) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      const patch = await claimGuildMissionReward(profile, myGuild.guildId, activeMission);
      onProfilePatched?.(patch);
      setInfoMsg(
        `Hadiah misi diklaim! +${activeMission.rewardCoins} Koin & +${activeMission.rewardCrystals} Crystal!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal klaim hadiah misi.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateHelpRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myGuild) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await createGuildHelpRequest(profile, myGuild.guildId, helpCurrency, helpNote, helpRequests);
      setHelpNote('');
      setInfoMsg(`Permintaan ${HELP_REQUEST_LIMITS[helpCurrency].label} dikirim ke guild!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat permintaan.');
    } finally {
      setBusy(false);
    }
  };

  const handleDonateHelp = async (req: GuildHelpRequest) => {
    if (!myGuild) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      const patch = await donateToGuildHelpRequest(profile, myGuild.guildId, req);
      onProfilePatched?.(patch);
      setInfoMsg(
        `Berhasil membantu ${req.requesterName}! Jumlah donasimu bertambah (tanpa EXP/bonus).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membantu.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimHelp = async (req: GuildHelpRequest) => {
    if (!myGuild) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      const patch = await claimHelpRequestPayout(profile, myGuild.guildId, req);
      onProfilePatched?.(patch);
      setInfoMsg(
        `+${req.unclaimedAmount} ${HELP_REQUEST_LIMITS[req.currency].label} berhasil diklaim!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal klaim bantuan.');
    } finally {
      setBusy(false);
    }
  };

  // No Guild yet -> Create or Browse
  if (!myGuild) {
    if (showCreate) {
      return (
        <form onSubmit={handleCreate} className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
          <div className="flex items-center justify-between">
            <span className="font-pixel text-[11px] text-[#ffd43b]">BUAT GUILD BARU</span>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="cursor-pointer text-xs font-semibold text-[#cbb9d9] underline"
            >
              Kembali
            </button>
          </div>

          <div className="flex items-center gap-3 border-2 border-[#3b242e] bg-[#160f24] p-2.5">
            <GuildLogoThumb logo={logoPreview} tag="NEW" />
            <div className="flex flex-1 flex-col gap-1">
              <input
                ref={createFileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePickLogo(e, 'create')}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => createFileRef.current?.click()}
                className="pixel-btn cursor-pointer bg-[#2a213d] px-3 py-1.5 text-[10px] font-bold text-[#ffd43b] w-fit"
              >
                PILIH LOGO GALERI
              </button>
              <span className="text-[10px] text-[#a795b8]">
                Otomatis dipotong persegi kecil agar cepat dimuat.
              </span>
            </div>
          </div>

          <input
            type="text"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama Guild"
            className="border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
          />

          <p className="border border-[#3b242e] bg-[#160f24] px-2.5 py-1.5 text-[10px] text-[#cbb9d9]">
            Tag Guild diberikan <strong className="text-[#ffd43b]">acak 5 karakter</strong> huruf &amp; angka (contoh: <strong className="text-[#ffd43b]">K87JH</strong>).
          </p>

          <input
            type="text"
            maxLength={120}
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Deskripsi singkat guild (opsional)"
            className="border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
          />

          {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}

          <button
            type="submit"
            disabled={busy}
            className="pixel-btn font-pixel w-full cursor-pointer bg-[#2b8a3e] py-3 text-xs text-white"
          >
            {busy ? 'MEMBUAT...' : 'DIRIKAN GUILD'}
          </button>
        </form>
      );
    }

    const filteredGuilds = browseList.filter((g) => matchesGuildSearch(g, searchQuery));

    return (
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
        <button
          type="button"
          onClick={() => {
            setErrorMsg('');
            setShowCreate(true);
          }}
          className="pixel-btn font-pixel w-full shrink-0 cursor-pointer bg-[#d93829] py-2.5 text-[11px] text-white"
        >
          + BUAT GUILD SENDIRI
        </button>

        <input
          type="text"
          maxLength={30}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari guild berdasarkan nama atau tag (cth: K87JH)..."
          className="shrink-0 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
        />

        {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}

        <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a359]">
          Daftar Guild ({filteredGuilds.length})
        </div>
        {filteredGuilds.length === 0 ? (
          <div className="border-2 border-[#3b242e] bg-[#160f24]/80 py-6 text-center text-xs text-[#a795b8]">
            {browseList.length === 0
              ? 'Belum ada guild. Jadilah Pemimpin pertama!'
              : 'Tidak ada guild yang cocok dengan pencarian.'}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filteredGuilds.map((g) => {
              const lv = getGuildLevelInfo(g.exp);
              return (
                <div
                  key={g.guildId}
                  className="flex items-center justify-between gap-2.5 border-2 border-[#3b242e] bg-[#181124] p-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GuildLogoThumb logo={g.logoDataUrl} tag={g.tag} size="sm" />
                    <div className="min-w-0">
                      <GuildNameBadge
                        name={g.name}
                        level={lv.level}
                        tag={g.tag}
                        className="text-xs font-bold"
                      />
                      <div className="text-[10px] text-[#cbb9d9]">
                        {g.memberCount}/25 · M{g.wins}/K{g.losses}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleJoin(g)}
                    className="pixel-btn cursor-pointer bg-[#2b8a3e] px-3 py-1.5 text-[10px] font-bold text-white shrink-0"
                  >
                    GABUNG
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Inside My Guild!
  const lvInfo = getGuildLevelInfo(myGuild.exp);

  // Helper to highlight @mentions inside guild chat bubbles
  const renderMessageWithTags = (text: string) => {
    const parts = text.split(/(@[A-Za-z0-9_]+)/g);
    return parts.map((part, idx) =>
      /^@[A-Za-z0-9_]+$/.test(part) ? (
        <span key={idx} className="font-bold text-[#ffd43b]">
          {part}
        </span>
      ) : (
        <React.Fragment key={idx}>{part}</React.Fragment>
      )
    );
  };

  const insertGuildTag = (label: string) => {
    const token = `@${label} `;
    setDraft((prev) => (prev.includes(token.trim()) ? prev : `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${token}`));
  };

  const myTagRegex = new RegExp(`(@${profile.username}|@Semua)\\b`, 'i');

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
      {/* Guild Header Card (pinned) */}
      <div className="flex shrink-0 flex-col gap-2 border-2 border-[#d4a359] bg-[#1a112a] p-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <GuildLogoThumb logo={myGuild.logoDataUrl} tag={myGuild.tag} />
            <div className="min-w-0">
              <GuildNameBadge
                name={myGuild.name}
                level={lvInfo.level}
                tag={myGuild.tag}
                className="text-sm font-bold"
              />
              <div className="text-[10px] text-[#cbb9d9]">
                {GUILD_ROLE_LABELS[myRole]} · {myGuild.memberCount}/25 anggota · M{myGuild.wins}/K{myGuild.losses}
              </div>
            </div>
          </div>

          {amOfficer && (
            <>
              <input
                ref={editFileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePickLogo(e, 'edit')}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => editFileRef.current?.click()}
                className="cursor-pointer border border-[#d4a359] bg-[#2a213d] px-2 py-1 text-[10px] font-bold text-[#ffd43b] shrink-0"
              >
                Ganti Logo
              </button>
            </>
          )}
        </div>

        {/* EXP / Level Bar */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-[10px] font-bold">
            <span className="text-[#ffd43b]">LEVEL {lvInfo.level}</span>
            <span className="tabular-nums text-[#8ce99a]">
              EXP {lvInfo.currentExp} / {lvInfo.nextLevelExp}
            </span>
          </div>
          <div className="h-2.5 w-full border border-[#0d0814] bg-[#120b1c]">
            <div
              className="h-full bg-[#ffd43b] transition-all"
              style={{ width: `${lvInfo.progressPct}%` }}
            />
          </div>
        </div>

        {/* Compact Active Guild Mission Banner */}
        {activeMission && (() => {
          const prog = missionProg?.progressMeters ?? 0;
          const pct = Math.min(100, Math.round((prog / Math.max(1, activeMission.targetMeters)) * 100));
          const myContrib = Math.floor(Number(missionProg?.contributions?.[profile.uid] || 0));
          const done = Boolean(missionProg?.completed) || prog >= activeMission.targetMeters;
          const claimed = Boolean(missionProg?.claimedUids?.includes(profile.uid));
          return (
            <div className="mt-0.5 flex flex-col gap-1 border border-[#40c057]/60 bg-[#11241c] p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[10px] font-extrabold text-[#63e6be]">
                  MISI: {activeMission.title}
                </span>
                <span className="shrink-0 text-[10px] font-bold tabular-nums text-[#fff9e6]">
                  {prog.toLocaleString('id-ID')} / {activeMission.targetMeters.toLocaleString('id-ID')}m
                </span>
              </div>
              <div className="h-2 w-full border border-[#0b1712] bg-[#0a1410]">
                <div className="h-full bg-[#51cf66] transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[9px] text-[#b2f2bb]">
                <span>
                  Kontribusimu: <strong>{myContrib.toLocaleString('id-ID')}m</strong> · Hadiah: +{activeMission.rewardCoins} Koin, +{activeMission.rewardCrystals} Crystal, +{activeMission.rewardGuildExp} EXP
                </span>
                {done ? (
                  claimed ? (
                    <span className="font-bold text-[#8ce99a]">✓ Diklaim</span>
                  ) : myContrib > 0 ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleClaimMission()}
                      className="cursor-pointer rounded bg-[#2b8a3e] px-2 py-0.5 text-[9px] font-extrabold text-white"
                    >
                      KLAIM HADIAH
                    </button>
                  ) : (
                    <span className="text-[#ffd43b]">Ikut manjat untuk klaim</span>
                  )
                ) : null}
              </div>
            </div>
          );
        })()}
      </div>

      {infoMsg && <p className="shrink-0 text-xs font-semibold text-[#8ce99a]">{infoMsg}</p>}
      {errorMsg && <p className="shrink-0 text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}

      {/* Sub-tabs: Chat / Bantuan / Anggota (pinned) */}
      <div className="grid shrink-0 grid-cols-3 gap-1 border-2 border-[#3b242e] bg-[#160f24] p-1">
        <button
          type="button"
          onClick={() => setSubTab('chat')}
          className={`cursor-pointer py-1.5 text-[11px] font-bold ${
            subTab === 'chat' ? 'bg-[#d93829] text-white' : 'text-[#cbb9d9]'
          }`}
        >
          Chat Guild
        </button>
        <button
          type="button"
          onClick={() => setSubTab('help')}
          className={`cursor-pointer py-1.5 text-[11px] font-bold ${
            subTab === 'help' ? 'bg-[#d93829] text-white' : 'text-[#cbb9d9]'
          }`}
        >
          Bantuan{helpRequests.some((r) => r.unclaimedAmount > 0 && r.requesterUid === profile.uid) ? ' !' : ''}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('members')}
          className={`cursor-pointer py-1.5 text-[11px] font-bold ${
            subTab === 'members' ? 'bg-[#d93829] text-white' : 'text-[#cbb9d9]'
          }`}
        >
          Anggota ({members.length})
        </button>
      </div>

      {subTab === 'chat' ? (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-2 border-[#3b242e] bg-[#140e21] p-2.5">
            {messages.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#9c8ab0]">
                Belum ada obrolan guild. Ayo mulai diskusi atau tag anggota!
              </p>
            ) : (
              <div className="flex flex-col">
                {messages.map((m, idx) => {
                  const mine = m.senderUid === profile.uid;
                  const sameAsPrev = isSameSenderAsPrevious(messages, idx);
                  const tagsMe = !mine && myTagRegex.test(m.text);
                  const roleBadge =
                    m.senderRole === 'leader'
                      ? 'Pemimpin'
                      : m.senderRole === 'co_leader'
                        ? 'Wakil'
                        : null;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'} ${
                        idx === 0 ? '' : sameAsPrev ? 'mt-0.5' : 'mt-2.5'
                      }`}
                    >
                      {!sameAsPrev && (() => {
                        const liveMember = members.find((mem) => mem.uid === m.senderUid);
                        const crestTrophies = liveMember
                          ? liveMember.trophies
                          : mine
                            ? profile.trophies
                            : m.senderTrophies ?? 0;
                        const crestGM = liveMember
                          ? liveMember.isGameMaster
                          : mine
                            ? profile.isGameMaster
                            : Boolean(m.senderIsGameMaster);
                        const crestSpecial = liveMember
                          ? liveMember.specialTitle ?? null
                          : mine
                            ? profile.specialTitle ?? null
                            : m.senderSpecialTitle ?? null;
                        const nickStyleId = liveMember
                          ? liveMember.nickStyle ?? null
                          : mine
                            ? profile.equippedNickStyle ?? null
                            : m.senderNickStyle ?? null;
                        return (
                          <div
                            className={`mb-1 flex flex-wrap items-center gap-1 ${
                              mine ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#cbb9d9]">
                              {mine ? (
                                <StyledNickname
                                  name={profile.username}
                                  nickStyleId={nickStyleId}
                                  isGameMaster={crestGM}
                                  className="font-semibold"
                                  wingClassName="h-3 w-3"
                                />
                              ) : (
                                <StyledNickname
                                  name={m.senderName}
                                  nickStyleId={nickStyleId}
                                  isGameMaster={crestGM}
                                  className="font-semibold"
                                  wingClassName="h-3 w-3"
                                />
                              )}
                              {roleBadge && (
                                <span
                                  className={`ml-1 font-bold ${
                                    m.senderRole === 'leader' ? 'text-[#ffd43b]' : 'text-[#74c0fc]'
                                  }`}
                                >
                                  ({roleBadge})
                                </span>
                              )}
                            </span>
                            <span className="inline-flex origin-left scale-[0.78]">
                              <TitleCrestBadge
                                trophies={crestTrophies}
                                isGameMaster={crestGM}
                                specialTitle={crestSpecial}
                                compact
                                showTrophies={false}
                              />
                            </span>
                          </div>
                        );
                      })()}
                      <div
                        className={`max-w-[85%] break-words px-2.5 py-1.5 text-xs ${
                          mine
                            ? 'border border-[#d4a359] bg-[#4a2634] text-[#fff9e6]'
                            : tagsMe
                              ? 'border border-[#ffd43b] border-l-4 bg-[#382914] text-[#fff9e6]'
                              : 'border border-[#3f3159] bg-[#241a38] text-[#f1e9fa]'
                        }`}
                      >
                        {renderMessageWithTags(m.text)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Quick Tag Chips (pinned above input box) */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="shrink-0 text-[10px] font-bold text-[#d4a359]">TAG:</span>
            <button
              type="button"
              onClick={() => insertGuildTag('Semua')}
              className="shrink-0 cursor-pointer border border-[#ffd43b]/70 bg-[#2e2014] px-2 py-0.5 text-[10px] font-bold text-[#ffd43b]"
            >
              @Semua
            </button>
            {members
              .filter((m) => m.uid !== profile.uid)
              .map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() => insertGuildTag(m.name)}
                  className="shrink-0 cursor-pointer border border-[#4c3a6e] bg-[#211734] px-2 py-0.5 text-[10px] font-semibold text-[#e5dbff] hover:border-[#ffd43b]"
                >
                  @{m.name}
                </button>
              ))}
          </div>

          {/* Pinned Chat Input Form */}
          <form onSubmit={handleSendChat} className="flex shrink-0 gap-2">
            <input
              type="text"
              maxLength={300}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Tulis pesan atau tag anggota..."
              className="min-w-0 flex-1 border-2 border-[#d4a359] bg-[#160f24] px-3 py-2 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
            />
            <button
              type="submit"
              className="pixel-btn font-pixel cursor-pointer bg-[#d93829] px-3 py-2 text-[9px] text-white shrink-0"
            >
              KIRIM
            </button>
          </form>
        </div>
      ) : subTab === 'help' ? (
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
          <form
            onSubmit={handleCreateHelpRequest}
            className="flex flex-col gap-2 border-2 border-[#d4a359]/60 bg-[#1a112a] p-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-pixel text-[9px] text-[#ffd43b]">MINTA BANTUAN</span>
              <span className="text-[9px] text-[#cbb9d9]">Jeda 6 jam / pemain</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['coins', 'souls'] as HelpRequestCurrency[]).map((cur) => {
                const spec = HELP_REQUEST_LIMITS[cur];
                return (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setHelpCurrency(cur)}
                    className={`cursor-pointer border py-1.5 text-[10px] font-bold ${
                      helpCurrency === cur
                        ? 'border-[#ffd43b] bg-[#36270e] text-[#ffd43b]'
                        : 'border-white/15 bg-[#140d21] text-[#cbb9d9]'
                    }`}
                  >
                    {spec.icon} {spec.maxAmount} {spec.label}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                maxLength={60}
                value={helpNote}
                onChange={(e) => setHelpNote(e.target.value)}
                placeholder="Catatan singkat (opsional)..."
                className="min-w-0 flex-1 border border-[#d4a359]/60 bg-[#140d21] px-2.5 py-1.5 text-[11px] text-white placeholder:text-[#6f5d80]"
              />
              <button
                type="submit"
                disabled={busy}
                className="pixel-btn font-pixel shrink-0 cursor-pointer bg-[#2b8a3e] px-3 py-1.5 text-[8px] text-white"
              >
                MINTA
              </button>
            </div>
            <p className="text-[9px] text-[#a795b8]">
              Mengisi bantuan tidak memberi EXP guild atau bonus — hanya mencatat jumlah donasimu di guild.
            </p>
          </form>

          {helpRequests.length === 0 ? (
            <div className="border-2 border-[#3b242e] bg-[#160f24]/80 py-8 text-center text-xs text-[#9c8ab0]">
              Belum ada permintaan bantuan.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {helpRequests.map((r) => {
                const spec = HELP_REQUEST_LIMITS[r.currency];
                const pct = Math.min(100, Math.round((r.filledAmount / r.targetAmount) * 100));
                const isMine = r.requesterUid === profile.uid;
                const isFull = r.filledAmount >= r.targetAmount;
                return (
                  <div
                    key={r.id}
                    className="flex flex-col gap-1.5 border-2 border-[#3b242e] bg-[#181124] p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-bold text-[#fff9e6]">
                        {r.requesterName}{' '}
                        <span className="text-[#ffd43b]">
                          minta {r.targetAmount} {spec.label}
                        </span>
                      </span>
                      <span className="shrink-0 text-[10px] font-bold tabular-nums text-[#8ce99a]">
                        {r.filledAmount}/{r.targetAmount}
                      </span>
                    </div>
                    {r.note && <p className="text-[10px] text-[#cbb9d9]">"{r.note}"</p>}
                    <div className="h-2 w-full border border-[#0d0814] bg-[#120b1c]">
                      <div
                        className="h-full bg-[#63e6be] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-end gap-1.5">
                      {isMine ? (
                        r.unclaimedAmount > 0 ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleClaimHelp(r)}
                            className="cursor-pointer rounded bg-[#2b8a3e] px-2.5 py-1 text-[10px] font-extrabold text-white"
                          >
                            KLAIM +{r.unclaimedAmount} {spec.label}
                          </button>
                        ) : (
                          <span className="text-[10px] text-[#a795b8]">
                            {isFull ? 'Selesai & terklaim' : 'Menunggu bantuan teman...'}
                          </span>
                        )
                      ) : isFull ? (
                        <span className="text-[10px] font-bold text-[#8ce99a]">✓ Terpenuhi</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleDonateHelp(r)}
                          className="cursor-pointer rounded bg-[#3b5bdb] px-2.5 py-1 text-[10px] font-extrabold text-white"
                        >
                          BANTU +{Math.min(spec.donateStep, r.targetAmount - r.filledAmount)} {spec.label}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5">
          {members.map((m) => (
            <div
              key={m.uid}
              className="flex items-center justify-between gap-2 border-2 border-[#3b242e] bg-[#181124] px-2.5 py-2"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInspectPlayer?.({ uid: m.uid })}
                    className="truncate text-xs font-bold text-[#fff9e6] hover:text-[#ffd43b] hover:underline cursor-pointer text-left"
                  >
                    <StyledNickname
                      name={m.name}
                      nickStyleId={m.nickStyle}
                      isGameMaster={m.isGameMaster}
                      className="font-bold"
                      wingClassName="h-3 w-3.5"
                    />
                  </button>
                  <span className="inline-flex origin-left scale-[0.75]">
                    <TitleCrestBadge
                      trophies={m.trophies}
                      isGameMaster={m.isGameMaster}
                      specialTitle={m.specialTitle ?? null}
                      compact
                      showTrophies={false}
                    />
                  </span>
                </div>
                <div
                  className={`text-[10px] font-semibold ${
                    m.role === 'leader'
                      ? 'text-[#ffd43b]'
                      : m.role === 'co_leader'
                        ? 'text-[#74c0fc]'
                        : 'text-[#a795b8]'
                  }`}
                >
                  {GUILD_ROLE_LABELS[m.role]} · {m.trophies} trofi ·{' '}
                  <span className="text-[#63e6be]">{m.donationCount ?? 0} donasi</span>
                </div>
              </div>

              {m.uid !== profile.uid && m.role !== 'leader' && (
                <div className="flex flex-wrap justify-end gap-1 shrink-0">
                  {myRole === 'leader' && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleTransferLeader(m)}
                        className="cursor-pointer bg-[#36270e] border border-[#ffd43b] px-2 py-1 text-[9px] font-bold text-[#ffd43b]"
                      >
                        Pemimpin
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void setGuildMemberRole(
                            myGuild,
                            m.uid,
                            m.role === 'co_leader' ? 'member' : 'co_leader'
                          )
                        }
                        className="cursor-pointer bg-[#2a213d] border border-[#74c0fc] px-2 py-1 text-[9px] font-bold text-[#74c0fc]"
                      >
                        {m.role === 'co_leader' ? 'Turunkan' : 'Wakil'}
                      </button>
                    </>
                  )}
                  {(myRole === 'leader' || (myRole === 'co_leader' && m.role === 'member')) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void kickGuildMember(myGuild, m.uid)}
                      className="cursor-pointer bg-[#5c222e] px-2 py-1 text-[9px] font-bold text-[#ffc9c9]"
                    >
                      Kick
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLeave()}
            className="mt-2 cursor-pointer border border-[#ff6b6b] bg-[#361116] py-2 text-xs font-bold text-[#ff8787]"
          >
            {myGuild.leaderUid === profile.uid ? 'BUBARKAN GUILD' : 'KELUAR GUILD'}
          </button>
        </div>
      )}
    </div>
  );
};
