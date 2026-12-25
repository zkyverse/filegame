import React from 'react';
import { getGuildLevelTier } from '../game/guild';

interface GuildNameBadgeProps {
  name: string;
  level: number;
  tag?: string;
  className?: string;
  showTierPill?: boolean;
}

export const GuildNameBadge: React.FC<GuildNameBadgeProps> = ({
  name,
  level,
  tag,
  className = 'text-xs font-bold',
  showTierPill = true,
}) => {
  const tier = getGuildLevelTier(level);
  const textStyle: React.CSSProperties = tier.gradientCss
    ? {
        backgroundImage: tier.gradientCss,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        filter: tier.glowColor ? `drop-shadow(0 0 5px ${tier.glowColor})` : undefined,
      }
    : {
        color: tier.accentColor,
        textShadow: tier.glowColor ? `0 0 6px ${tier.glowColor}` : undefined,
      };

  return (
    <span className="inline-flex max-w-full flex-wrap items-center gap-1.5">
      <span
        className={`truncate ${tier.animated ? 'animate-pulse' : ''} ${className}`}
        style={textStyle}
      >
        {tier.id !== 'pemula' && <span className="mr-0.5">{tier.icon}</span>}
        {name}
      </span>
      {tag && <span className="shrink-0 text-[10px] font-bold text-[#ffd43b]">{tag}</span>}
      {showTierPill && (
        <span
          className="shrink-0 rounded border px-1.5 py-0.5 text-[8px] font-extrabold uppercase leading-none tracking-wide"
          style={{
            borderColor: tier.borderColor,
            backgroundColor: tier.badgeBg,
            color: tier.accentColor,
          }}
        >
          Lv.{level} · {tier.label}
        </span>
      )}
    </span>
  );
};
