import { useState } from 'react';
import { ArrowRight, Camera, Eye, Film, Plus } from 'lucide-react';
import type { TierLevel } from '../types/attic';
import type { RankedArtistRow } from './ArtistLeaderboard';
import { ArtistAvatar } from './ArtistAvatar';
import { TierBadge } from './TierBadge';

interface DirectoryViewProps {
  rows: RankedArtistRow[];
  onViewAndInspect: (artistId: string) => void;
  onOpenAddArtist: () => void;
  searchQuery: string;
}

const TIER_FILTERS: { value: 'all' | TierLevel; label: string }[] = [
  { value: 'all', label: 'All Tiers' },
  { value: 4, label: 'Tier 4 · Certified' },
  { value: 3, label: 'Tier 3 · EPK Ready' },
  { value: 2, label: 'Tier 2 · Stage Ready' },
  { value: 1, label: 'Tier 1 · Starter' },
];

export function DirectoryView({
  rows,
  onViewAndInspect,
  onOpenAddArtist,
  searchQuery,
}: DirectoryViewProps) {
  const [tierFilter, setTierFilter] = useState<'all' | TierLevel>('all');

  const filtered = rows.filter((row) =>
    tierFilter === 'all' ? true : row.evaluation.currentTier === tierFilter
  );

  return (
    <section className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-[#09090B] px-5 py-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-zinc-100">
            Artist Directory
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            Full AK Talk roster · Filter by certification tier or click any artist card to open their full profile
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-md border border-zinc-800 bg-black p-1">
            {TIER_FILTERS.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => setTierFilter(opt.value)}
                className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  tierFilter === opt.value
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenAddArtist}
            className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Register Artist</span>
          </button>
        </div>
      </div>

      {/* Clickable Artist Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-zinc-800 bg-[#09090B] px-6 py-16 text-center">
          <p className="text-sm font-medium text-zinc-200">
            No artists found{searchQuery ? ` for "${searchQuery}"` : ' in this tier'}.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Switch tier filters or register a new artist to populate this segment.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(({ artist, rank, evaluation }) => {
            const isTier4 = evaluation.currentTier === 4;
            const verifiedCredits = artist.verifiedCredits.filter((c) => c.verified);

            return (
              <button
                key={artist.id}
                type="button"
                onClick={() => onViewAndInspect(artist.id)}
                className={`group flex flex-col justify-between space-y-4 rounded-lg border bg-[#09090B] p-5 text-left transition-all hover:bg-zinc-900/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ${
                  isTier4
                    ? 'border-amber-500/35 hover:border-amber-400/70'
                    : 'border-zinc-800 hover:border-red-600/70'
                }`}
              >
                <div className="w-full space-y-4">
                  {/* Top Row: Portrait + Identity + Tier */}
                  <div className="flex items-center gap-4">
                    <ArtistAvatar
                      src={artist.avatarUrl}
                      name={artist.stageName}
                      size="lg"
                      isGold={isTier4}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs tabular-nums text-zinc-500">
                          #{String(rank).padStart(2, '0')}
                        </span>
                        <h2 className="truncate text-base font-bold text-white transition-colors group-hover:text-red-400">
                          {artist.stageName}
                        </h2>
                      </div>
                      <p className="truncate text-xs text-zinc-400">
                        {artist.genre || 'Genre pending'}
                        {artist.handle && (
                          <>
                            {' '}
                            <span aria-hidden="true">·</span>{' '}
                            <span className="text-zinc-500">{artist.handle}</span>
                          </>
                        )}
                      </p>
                      <div className="mt-2">
                        <TierBadge tier={evaluation.currentTier} compact />
                      </div>
                    </div>
                  </div>

                  {/* Bio Preview */}
                  <p className="line-clamp-2 text-xs leading-relaxed text-zinc-400">
                    {artist.bio ||
                      'Click to view artist profile, press kit status, and upcoming shows.'}
                  </p>

                  {/* Verified Partner Credits (if any) */}
                  {verifiedCredits.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-300">
                      {verifiedCredits.map((credit) => (
                        <span
                          key={credit.id}
                          className="inline-flex items-center gap-1.5"
                        >
                          {credit.type === 'photoshoot' ? (
                            <Camera className="h-3 w-3 shrink-0 text-amber-400" />
                          ) : (
                            <Film className="h-3 w-3 shrink-0 text-amber-400" />
                          )}
                          <span className="truncate">{credit.partnerName}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer: Hits + Open Full Profile CTA */}
                <div className="flex w-full items-center justify-between border-t border-zinc-800/80 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-zinc-300">
                    <Eye className="h-3.5 w-3.5 text-red-500" />
                    <span>{artist.hits.toLocaleString()} hits</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-semibold text-zinc-300 transition-colors group-hover:text-white">
                    <span>Open Full Profile</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
