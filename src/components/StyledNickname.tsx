import React from 'react';
import { getNickStyleInlineCss } from '../game/nickStyles';

interface StyledNicknameProps {
  name: string;
  nickStyleId?: string | null;
  isGameMaster?: boolean;
  className?: string;
  wingClassName?: string;
}

const GmWingSvg: React.FC<{ side: 'left' | 'right'; className?: string }> = ({
  side,
  className = 'h-3.5 w-3.5',
}) => (
  <svg
    viewBox="0 0 20 14"
    className={`shrink-0 drop-shadow-[0_0_4px_rgba(255,212,59,0.75)] ${className} ${
      side === 'right' ? '-scale-x-100' : ''
    }`}
    fill="none"
    aria-hidden="true"
  >
    {/* Top sweeping golden feather */}
    <path
      d="M19 10C14 9 9 6 2 2C4 6 7 8 11 9.5"
      fill="#ffd43b"
      stroke="#5c3a00"
      strokeWidth="0.9"
    />
    {/* Middle ivory feather */}
    <path
      d="M19 11C13 11 8 9 3 6.5C5.5 9.5 9 11 13.5 11.5"
      fill="#fff3bf"
      stroke="#8c6200"
      strokeWidth="0.8"
    />
    {/* Lower delicate plume */}
    <path
      d="M18.5 12C13.5 12.6 9.5 11.8 6 10.2C8.5 12.6 12.5 13.4 17 12.8"
      fill="#ffe066"
      stroke="#5c3a00"
      strokeWidth="0.7"
    />
  </svg>
);

export const StyledNickname: React.FC<StyledNicknameProps> = ({
  name,
  nickStyleId,
  isGameMaster = false,
  className = '',
  wingClassName = 'h-3.5 w-4',
}) => {
  const effectiveStyleId =
    isGameMaster && (!nickStyleId || nickStyleId === 'default') ? 'grad_royal_gold' : nickStyleId;
  const styleCss = getNickStyleInlineCss(effectiveStyleId);

  return (
    <span className="inline-flex min-w-0 items-center gap-0.5 align-middle">
      {isGameMaster && <GmWingSvg side="left" className={wingClassName} />}
      <span className={`truncate ${className}`} style={styleCss}>
        {name}
      </span>
      {isGameMaster && <GmWingSvg side="right" className={wingClassName} />}
    </span>
  );
};
