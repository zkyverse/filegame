import React, { useEffect, useState } from 'react';
import {
  GUILD_WAR_LOSS_EXP,
  GUILD_WAR_WIN_EXP,
  GuildRole,
  isGuildOfficer,
  matchesGuildSearch,
} from '../../game/guild';
import { PlayerProfile } from '../../services/authService';
import { DuelRoomData } from '../../services/gameCloudService';
import {
  GuildData,
  GuildWarData,
  claimGuildWarSlot,
  createGuildWarChallenge,
  fetchAllGuilds,
  respondGuildWarChallenge,
  startOrJoinGuildWarDuel,
  subscribeGuildWars,
} from '../../services/socialService';
import { GuildLogoThumb } from './GuildTab';

export interface ActiveWarDuelContext {
  warId: string;
  slot: number;
  warLabel: string;
}

interface GuildWarsTabProps {
  profile: PlayerProfile;
  myGuild: GuildData | null;
  myRole: GuildRole;
  onStartWarDuel: (room: DuelRoomData, context: ActiveWarDuelContext) => void;
}

export const GuildWarsTab: React.FC<GuildWarsTabProps> = ({
  profile,
  myGuild,
  myRole,
  onStartWarDuel,
}) => {
  const [wars, setWars] = useState<GuildWarData[]>([]);
  const [otherGuilds, setOtherGuilds] = useState<GuildData[]>([]);
  const [targetSearch, setTargetSearch] = useState('');
  const [selectedTarget, setSelectedTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [infoMsg, setInfoMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const unsub = subscribeGuildWars(setWars);
    return unsub;
  }, []);

  useEffect(() => {
    void fetchAllGuilds()
      .then((list) => {
        const filtered = myGuild ? list.filter((g) => g.guildId !== myGuild.guildId) : list;
        setOtherGuilds(filtered);
        if (filtered.length > 0 && !selectedTarget) setSelectedTarget(filtered[0].guildId);
      })
      .catch(() => setOtherGuilds([]));
  }, [myGuild, selectedTarget]);

  const amOfficer = isGuildOfficer(myRole);

  const filteredTargets = otherGuilds.filter((g) => matchesGuildSearch(g, targetSearch));

  const handleChallenge = async () => {
    if (!myGuild) return;
    const target =
      filteredTargets.find((g) => g.guildId === selectedTarget) || filteredTargets[0];
    if (!target) return;
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await createGuildWarChallenge(profile, myGuild, target);
      setInfoMsg(`Tantangan perang terkirim ke ${target.name}!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim tantangan.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimSlot = async (war: GuildWarData, slotIdx: number, side: 'A' | 'B') => {
    setErrorMsg('');
    setInfoMsg('');
    setBusy(true);
    try {
      await claimGuildWarSlot(war, slotIdx, side, profile);
      setInfoMsg(`Kamu terdaftar sebagai perwakilan Ronde ${slotIdx + 1}!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengisi slot.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartDuel = async (war: GuildWarData, slotIdx: number) => {
    setErrorMsg('');
    setBusy(true);
    try {
      const room = await startOrJoinGuildWarDuel(war, slotIdx, profile);
      onStartWarDuel(room, {
        warId: war.warId,
        slot: slotIdx,
        warLabel: `PERANG ${war.guildAName} vs ${war.guildBName} · R${slotIdx + 1}`,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memulai duel perang.');
    } finally {
      setBusy(false);
    }
  };

  if (!myGuild) {
    return (
      <div className="border-2 border-[#3b242e] bg-[#160f24]/80 py-8 px-4 text-center text-xs text-[#cbb9d9]">
        Gabung atau buat Guild terlebih dahulu di tab <strong>GUILD</strong> untuk ikut Perang Guild (3v3, skor 3-0 / 2-1)!
      </div>
    );
  }

  const incoming = wars.filter((w) => w.status === 'pending' && w.guildBId === myGuild.guildId);
  const myActive = wars.filter(
    (w) =>
      w.status === 'active' && (w.guildAId === myGuild.guildId || w.guildBId === myGuild.guildId)
  );
  const myPendingOut = wars.filter((w) => w.status === 'pending' && w.guildAId === myGuild.guildId);
  const history = wars.filter((w) => w.status === 'finished').slice(0, 6);

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto pr-0.5">
      {/* Challenge another guild */}
      <div className="flex flex-col gap-2 border-2 border-[#3b242e] bg-[#181124] p-2.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#ffd43b]">
          Tantang Guild Lain (3v3 · +{GUILD_WAR_WIN_EXP} EXP Clan · Tanpa Trofi)
        </div>
        {otherGuilds.length === 0 ? (
          <p className="text-xs text-[#a795b8]">Belum ada guild lawan untuk ditantang.</p>
        ) : (
          <div className="flex flex-col gap-2">
            <input
              type="text"
              maxLength={30}
              value={targetSearch}
              onChange={(e) => setTargetSearch(e.target.value)}
              placeholder="Cari guild lawan (nama atau tag #001)..."
              className="border-2 border-[#3b242e] bg-[#120b1c] px-2.5 py-1.5 text-xs text-[#fff9e6] placeholder:text-[#6f5d80] focus:border-[#ffd43b] focus:outline-none"
            />
            {filteredTargets.length === 0 ? (
              <p className="text-[11px] text-[#a795b8]">Tidak ada guild yang cocok.</p>
            ) : (
              <div className="flex gap-2">
                <select
                  value={
                    filteredTargets.some((g) => g.guildId === selectedTarget)
                      ? selectedTarget
                      : filteredTargets[0].guildId
                  }
                  onChange={(e) => setSelectedTarget(e.target.value)}
                  className="min-w-0 flex-1 border-2 border-[#d4a359] bg-[#120b1c] px-2 py-2 text-xs text-[#fff9e6] focus:border-[#ffd43b] focus:outline-none"
                >
                  {filteredTargets.map((g) => (
                    <option key={g.guildId} value={g.guildId}>
                      {g.name} ({g.tag}) · Lv.{g.level}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleChallenge()}
                  className="pixel-btn font-pixel cursor-pointer bg-[#d93829] px-3 py-2 text-[9px] text-white shrink-0"
                >
                  TANTANG
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {infoMsg && <p className="text-xs font-semibold text-[#8ce99a]">{infoMsg}</p>}
      {errorMsg && <p className="text-xs font-semibold text-[#ff8787]">{errorMsg}</p>}

      {/* Incoming challenges */}
      {incoming.map((w) => (
        <div key={w.warId} className="flex flex-col gap-2 border-2 border-[#ffd43b] bg-[#2a1d10] p-2.5">
          <div className="text-xs font-bold text-[#ffd43b]">
            Tantangan dari {w.guildAName}!
          </div>
          {amOfficer ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void respondGuildWarChallenge(w.warId, true)}
                className="pixel-btn flex-1 cursor-pointer bg-[#2b8a3e] py-2 text-[10px] font-bold text-white"
              >
                TERIMA PERANG
              </button>
              <button
                type="button"
                onClick={() => void respondGuildWarChallenge(w.warId, false)}
                className="cursor-pointer bg-[#5c222e] px-3 py-2 text-[10px] font-bold text-[#ffc9c9]"
              >
                TOLAK
              </button>
            </div>
          ) : (
            <p className="text-[11px] text-[#f8efd4]">
              Menunggu Pemimpin atau Wakil Pemimpin menerima tantangan.
            </p>
          )}
        </div>
      ))}

      {/* Outgoing pending */}
      {myPendingOut.map((w) => (
        <div key={w.warId} className="border-2 border-[#3b242e] bg-[#160f24] px-3 py-2 text-xs text-[#cbb9d9]">
          Menunggu jawaban dari <strong>{w.guildBName}</strong>...
        </div>
      ))}

      {/* Active Wars */}
      {myActive.map((w) => {
        const mySide: 'A' | 'B' = w.guildAId === myGuild.guildId ? 'A' : 'B';
        return (
          <div key={w.warId} className="flex flex-col gap-2 border-2 border-[#d4a359] bg-[#1d1330] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <GuildLogoThumb logo={w.guildALogo} tag={w.guildATag} size="sm" />
                <span className="text-[11px] font-extrabold text-[#ffd43b] truncate">{w.guildAName}</span>
              </div>
              <div className="font-pixel text-sm tabular-nums text-[#fff9e6] shrink-0 px-1">
                {w.scoreA} - {w.scoreB}
              </div>
              <div className="flex items-center justify-end gap-1.5 min-w-0 flex-1">
                <span className="text-[11px] font-extrabold text-[#ff8787] truncate text-right">{w.guildBName}</span>
                <GuildLogoThumb logo={w.guildBLogo} tag={w.guildBTag} size="sm" />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              {w.rounds.map((r) => {
                const bothReady = Boolean(r.repAUid && r.repBUid);
                const iAmRep = r.repAUid === profile.uid || r.repBUid === profile.uid;
                const mySlotUid = mySide === 'A' ? r.repAUid : r.repBUid;
                const winnerName =
                  r.winnerGuildId === w.guildAId
                    ? w.guildAName
                    : r.winnerGuildId === w.guildBId
                      ? w.guildBName
                      : null;

                return (
                  <div
                    key={r.slot}
                    className="flex flex-col gap-1.5 border border-[#3b242e] bg-[#140e21] p-2 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#d4a359]">Ronde {r.slot + 1}</span>
                      <span className="truncate text-[#f8efd4]">
                        {r.repAName || 'Kosong'} <span className="text-[#9c8ab0]">vs</span>{' '}
                        {r.repBName || 'Kosong'}
                      </span>
                    </div>

                    {winnerName ? (
                      <div className="text-[10px] font-bold text-[#8ce99a]">
                        Menang: {winnerName}
                      </div>
                    ) : (
                      <div className="flex gap-1.5">
                        {!mySlotUid && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleClaimSlot(w, r.slot, mySide)}
                            className="cursor-pointer bg-[#2a213d] border border-[#d4a359] px-2.5 py-1 text-[10px] font-bold text-[#ffd43b]"
                          >
                            MAIN RONDE {r.slot + 1}
                          </button>
                        )}
                        {bothReady && iAmRep && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStartDuel(w, r.slot)}
                            className="pixel-btn cursor-pointer bg-[#d93829] px-3 py-1 text-[9px] text-white"
                          >
                            DUEL SEKARANG
                          </button>
                        )}
                        {!bothReady && mySlotUid && (
                          <span className="text-[10px] text-[#a795b8]">
                            Menunggu perwakilan lawan...
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* War History */}
      {history.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#d4a359]">
            Riwayat Perang Guild
          </div>
          {history.map((w) => {
            const winName = w.winnerGuildId === w.guildAId ? w.guildAName : w.guildBName;
            return (
              <div
                key={w.warId}
                className="flex flex-wrap items-center justify-between gap-1.5 border border-[#3b242e] bg-[#160f24] px-2.5 py-2 text-xs"
              >
                <span className="font-bold text-[#fff9e6]">
                  {w.guildAName} {w.scoreA}-{w.scoreB} {w.guildBName}
                </span>
                <span className="text-[10px] font-semibold text-[#8ce99a]">
                  Menang {winName} (+{GUILD_WAR_WIN_EXP}/{GUILD_WAR_LOSS_EXP} EXP)
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
