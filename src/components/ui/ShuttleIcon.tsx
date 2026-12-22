import React from 'react';
import { Team, TeamLogoPreset } from '@/types';
import { Crown, Flame, Rocket, Shield, Star, Zap } from 'lucide-react';

export function ShuttlecockSvg({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M21 44C21 50.6274 25.9249 56 32 56C38.0751 56 43 50.6274 43 44H21Z"
        fill="#F16C50"
        stroke="#17182C"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M21 44L11 14L23 19L32 10L41 19L53 14L43 44H21Z"
        fill="#FFFFFF"
        stroke="#17182C"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M26 44L23 19" stroke="#2638C7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M32 44V10" stroke="#2638C7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M38 44L41 19" stroke="#2638C7" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M18 33H46" stroke="#C9F34B" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function TrophySvg({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M26 22H70V42C70 54.1503 60.1503 64 48 64C35.8497 64 26 54.1503 26 42V22Z"
        fill="#C9F34B"
        stroke="#17182C"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M26 28H15C15 39 19 46 27 47"
        stroke="#17182C"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M70 28H81C81 39 77 46 69 47"
        stroke="#17182C"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="43" y="64" width="10" height="12" fill="#2638C7" stroke="#17182C" strokeWidth="3.5" />
      <rect x="30" y="76" width="36" height="10" rx="5" fill="#F16C50" stroke="#17182C" strokeWidth="3.5" />
      <path
        d="M48 31L51.2 37.5L58.4 38.5L53.2 43.6L54.4 50.8L48 47.4L41.6 50.8L42.8 43.6L37.6 38.5L44.8 37.5L48 31Z"
        fill="#FFFFFF"
        stroke="#17182C"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TeamAvatar({
  team,
  size = 'md',
}: {
  team: Pick<Team, 'name' | 'color' | 'logoPreset' | 'logoDataUrl'>;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'xs'
      ? 'w-7 h-7 text-xs rounded-xl'
      : size === 'sm'
      ? 'w-9 h-9 text-sm rounded-2xl'
      : size === 'lg'
      ? 'w-14 h-14 text-lg rounded-2xl'
      : 'w-11 h-11 text-base rounded-2xl';

  const iconSize = size === 'xs' ? 'w-3.5 h-3.5' : size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  if (team.logoDataUrl) {
    return (
      <img
        src={team.logoDataUrl}
        alt={team.name}
        className={`${dims} object-cover border-2 border-white shadow-sm shrink-0`}
        style={{ backgroundColor: team.color }}
      />
    );
  }

  const renderPreset = (preset?: TeamLogoPreset) => {
    switch (preset) {
      case 'lightning':
        return <Zap className={iconSize} />;
      case 'crown':
        return <Crown className={iconSize} />;
      case 'flame':
        return <Flame className={iconSize} />;
      case 'shield':
        return <Shield className={iconSize} />;
      case 'star':
        return <Star className={iconSize} />;
      case 'rocket':
        return <Rocket className={iconSize} />;
      case 'shuttle':
        return <ShuttlecockSvg className={iconSize} />;
      default:
        return <span className="font-display font-extrabold">{team.name.slice(0, 2).toUpperCase()}</span>;
    }
  };

  return (
    <div
      className={`${dims} flex items-center justify-center text-white font-bold shadow-sm border-2 border-white/80 shrink-0`}
      style={{ backgroundColor: team.color || '#2638C7' }}
    >
      {renderPreset(team.logoPreset)}
    </div>
  );
}
