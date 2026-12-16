import { useState } from 'react';
import { Mic2 } from 'lucide-react';

interface ArtistAvatarProps {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
  isGold?: boolean;
}

export function ArtistAvatar({
  src,
  name,
  size = 'md',
  isGold = false,
}: ArtistAvatarProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const imgError = Boolean(src && failedSrc === src);
  const isExternalPlaceholder = Boolean(src && src.includes('placehold.co'));

  const placeholderLabel = (() => {
    if (!isExternalPlaceholder || !src) return null;
    try {
      const parsed = new URL(src);
      const text = parsed.searchParams.get('text')?.trim();
      return text ? text.slice(0, 4).toUpperCase() : null;
    } catch {
      return null;
    }
  })();

  const dimensions = {
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-14 h-14 text-base',
  }[size];

  const initials =
    placeholderLabel ||
    name
      .replace(/"[^"]*"/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');

  const ringClass = isGold
    ? 'ring-1 ring-amber-500/60'
    : 'ring-1 ring-zinc-800';

  if (src && !imgError && !isExternalPlaceholder) {
    return (
      <div
        className={`${dimensions} ${ringClass} relative shrink-0 overflow-hidden rounded-md bg-zinc-950`}
      >
        <img
          src={src}
          alt={`${name} official artist portrait`}
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
          className="h-full w-full object-cover object-top"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={`${name} avatar monogram`}
      className={`${dimensions} ${ringClass} relative flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-zinc-900 via-zinc-950 to-black text-zinc-300 font-semibold tracking-wider`}
    >
      {initials ? (
        <span>{initials}</span>
      ) : (
        <Mic2 className="h-4 w-4 text-zinc-500" />
      )}
    </div>
  );
}
