import { useState, useEffect, useMemo } from 'react';
import { resolveAvatarUrl } from 'api/auth';

const COLOR_PALETTES = [
  'bg-[#3f76ff] text-white',
  'bg-[#10b981] text-white',
  'bg-[#f59e0b] text-white',
  'bg-[#8b5cf6] text-white',
  'bg-[#ec4899] text-white',
  'bg-[#06b6d4] text-white',
  'bg-[#f97316] text-white',
  'bg-[#14b8a6] text-white',
  'bg-[#6366f1] text-white',
];

export default function PlaneAvatar({
  user,
  name,
  avatar,
  size = 'w-5 h-5',
  textSize = 'text-[10px]',
  className = '',
  title,
}) {
  const [imgError, setImgError] = useState(false);

  const displayName = user?.name || name || '';
  const rawAvatarSrc = user?.avatar !== undefined ? user.avatar : avatar;
  const avatarSrc = resolveAvatarUrl(rawAvatarSrc);

  useEffect(() => {
    setImgError(false);
  }, [avatarSrc]);

  const colorClass = useMemo(() => {
    const str = displayName || user?.email || 'User';
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % COLOR_PALETTES.length;
    return COLOR_PALETTES[index];
  }, [displayName, user?.email]);

  const initial = useMemo(() => {
    if (!displayName || typeof displayName !== 'string') return 'U';
    const trimmed = displayName.trim();
    if (!trimmed) return 'U';
    return trimmed[0].toUpperCase();
  }, [displayName]);

  const isValidAvatar = avatarSrc && typeof avatarSrc === 'string' && avatarSrc.trim() !== '' && !avatarSrc.includes('unsplash');

  if (isValidAvatar && !imgError) {
    return (
      <img
        src={avatarSrc}
        alt={displayName || 'Avatar'}
        title={title || displayName}
        onError={() => setImgError(true)}
        className={`rounded-full object-cover shrink-0 ring-1 ring-[#e2e8f0] dark:ring-[#1e293b] ${size} ${className}`}
      />
    );
  }

  return (
    <div
      title={title || displayName}
      className={`rounded-full flex items-center justify-center font-bold shrink-0 select-none ring-1 ring-[#e2e8f0] dark:ring-[#1e293b] ${colorClass} ${size} ${textSize} ${className}`}
    >
      {initial}
    </div>
  );
}

