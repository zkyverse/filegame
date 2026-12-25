import React, { useEffect, useState } from 'react';
import { GlobalEventsConfig } from '../game/events';
import { GuildRole } from '../game/guild';
import { PlayerProfile } from '../services/authService';
import { DuelRoomData } from '../services/gameCloudService';
import {
  GuildData,
  GuildMemberItem,
  subscribeGuild,
  subscribeGuildMembers,
} from '../services/socialService';
import { FriendsTab } from './social/FriendsTab';
import { GuildTab } from './social/GuildTab';
import { ActiveWarDuelContext, GuildWarsTab } from './social/GuildWarsTab';

export type SocialTabId = 'friends' | 'guild' | 'war';

interface SocialModalProps {
  profile: PlayerProfile | null;
  eventsConfig?: GlobalEventsConfig;
  initialTab?: SocialTabId;
  zIndexClass?: string;
  friendUnreadByPair?: Record<string, number>;
  friendUnreadCount?: number;
  guildUnreadCount?: number;
  onProfilePatched?: (patch: Partial<PlayerProfile>) => void;
  onGuildIdChanged: (guildId: string | null) => void;
  onRequireLogin: () => void;
  onStartWarDuel: (room: DuelRoomData, context: ActiveWarDuelContext) => void;
  onInspectPlayer?: (target: { uid?: string; ninjaId?: string }) => void;
  onClose: () => void;
}

export const SocialModal: React.FC<SocialModalProps> = ({
  profile,
  eventsConfig,
  initialTab = 'friends',
  zIndexClass = 'z-50',
  friendUnreadByPair = {},
  friendUnreadCount = 0,
  guildUnreadCount = 0,
  onProfilePatched,
  onGuildIdChanged,
  onRequireLogin,
  onStartWarDuel,
  onInspectPlayer,
  onClose,
}) => {
  const [tab, setTab] = useState<SocialTabId>(initialTab);
  const [myGuild, setMyGuild] = useState<GuildData | null>(null);
  const [members, setMembers] = useState<GuildMemberItem[]>([]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const guildId = profile?.guildId;
    if (!guildId) {
      setMyGuild(null);
      setMembers([]);
      return;
    }
    const unsubGuild = subscribeGuild(guildId, setMyGuild);
    const unsubMembers = subscribeGuildMembers(guildId, setMembers);
    return () => {
      unsubGuild();
      unsubMembers();
    };
  }, [profile?.guildId]);

  const myMember = members.find((m) => m.uid === profile?.uid);
  const myRole: GuildRole = myMember
    ? myMember.role
    : myGuild?.leaderUid === profile?.uid
      ? 'leader'
      : myGuild && profile && myGuild.coLeaderUids.includes(profile.uid)
        ? 'co_leader'
        : 'member';

  return (
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-[#0d0816]/85 p-3 sm:p-4`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="social-modal-title"
    >
      <div
        className={`pixel-panel flex w-full max-w-lg flex-col gap-3 p-4 sm:p-5 ${
          profile ? 'h-[86dvh] max-h-[650px]' : 'max-h-[90vh]'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#3b242e] pb-2.5">
          <h2 id="social-modal-title" className="font-pixel text-sm sm:text-base text-[#ffd43b]">
            SOSIAL
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn font-pixel cursor-pointer bg-[#2a213d] px-3 py-1.5 text-[10px] text-[#f8efd4]"
          >
            TUTUP
          </button>
        </div>

        {!profile ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-sm font-semibold text-[#f8efd4]">
              Masuk untuk menambah teman, chat, bergabung Guild, dan ikut Perang Guild!
            </p>
            <button
              type="button"
              onClick={onRequireLogin}
              className="pixel-btn font-pixel cursor-pointer bg-[#d93829] px-6 py-3 text-xs text-white"
            >
              MASUK / DAFTAR
            </button>
          </div>
        ) : (
          <>
            <div className="grid shrink-0 grid-cols-3 gap-1 border-2 border-[#3b242e] bg-[#160f24] p-1">
              <button
                type="button"
                onClick={() => setTab('friends')}
                className={`relative cursor-pointer py-2 text-[11px] sm:text-xs font-bold ${
                  tab === 'friends' ? 'bg-[#d93829] text-white' : 'text-[#cbb9d9] hover:text-white'
                }`}
              >
                <span>Teman</span>
                {friendUnreadCount > 0 && (
                  <span className="ml-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#ffd43b] px-1 text-[9px] font-extrabold text-[#1a0b24]">
                    {friendUnreadCount > 9 ? '9+' : friendUnreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTab('guild')}
                className={`relative cursor-pointer py-2 text-[11px] sm:text-xs font-bold ${
                  tab === 'guild' ? 'bg-[#d93829] text-white' : 'text-[#cbb9d9] hover:text-white'
                }`}
              >
                <span>Guild</span>
                {guildUnreadCount > 0 && (
                  <span className="ml-1 inline-flex min-w-[16px] items-center justify-center rounded-full bg-[#ffd43b] px-1 text-[9px] font-extrabold text-[#1a0b24]">
                    {guildUnreadCount > 9 ? '9+' : guildUnreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTab('war')}
                className={`cursor-pointer py-2 text-[11px] sm:text-xs font-bold ${
                  tab === 'war' ? 'bg-[#d93829] text-white' : 'text-[#cbb9d9] hover:text-white'
                }`}
              >
                Perang Guild
              </button>
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {tab === 'friends' && (
                <FriendsTab
                  profile={profile}
                  unreadByPair={friendUnreadByPair}
                  onInspectPlayer={onInspectPlayer}
                />
              )}
              {tab === 'guild' && (
                <GuildTab
                  profile={profile}
                  myGuild={myGuild}
                  members={members}
                  eventsConfig={eventsConfig}
                  onProfilePatched={onProfilePatched}
                  onGuildChanged={(guildId) => onGuildIdChanged(guildId)}
                  onInspectPlayer={onInspectPlayer}
                />
              )}
              {tab === 'war' && (
                <GuildWarsTab
                  profile={profile}
                  myGuild={myGuild}
                  myRole={myRole}
                  onStartWarDuel={onStartWarDuel}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
