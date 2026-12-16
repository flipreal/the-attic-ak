import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Camera, Check, Film } from 'lucide-react';
import type { ArtistProfile, TierEvaluationResult } from '../types/attic';
import { ArtistAvatar } from './ArtistAvatar';
import { TierBadge } from './TierBadge';

export interface RankedArtistRow {
  artist: ArtistProfile;
  rank: number;
  evaluation: TierEvaluationResult;
}

interface ArtistLeaderboardProps {
  rows: RankedArtistRow[];
  selectedArtistId: string;
  recentlyBumpedId: string | null;
  countedArtistIds: Set<string>;
  onViewProfile: (artistId: string) => void;
  onOpenFullProfile: (artistId: string) => void;
  onOpenAddArtist: () => void;
  searchQuery: string;
}

export function ArtistLeaderboard({
  rows,
  selectedArtistId,
  recentlyBumpedId,
  countedArtistIds,
  onViewProfile,
  onOpenFullProfile,
  onOpenAddArtist,
  searchQuery,
}: ArtistLeaderboardProps) {
  return (
    <section className="rounded-lg border border-zinc-800 bg-[#09090B] overflow-hidden flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100">
            Artist Movement Leaderboard
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Verified hit counter (1 hit per viewer every 24h) · Click any artist to inspect tiers
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddArtist}
          className="rounded-md border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-red-600 hover:bg-red-600 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
        >
          + Register Artist
        </button>
      </div>

      {/* Table */}
      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="text-sm font-medium text-zinc-200">
            No artists match &ldquo;{searchQuery}&rdquo;
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Try clearing the search query or register a new artist to the movement.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-800 bg-black/50 text-xs font-medium text-zinc-400">
                <th className="py-3 pl-5 pr-3 w-14">Rank</th>
                <th className="py-3 px-3">Artist</th>
                <th className="py-3 px-3 text-right">Views / Hits</th>
                <th className="py-3 px-3">Current Tier</th>
                <th className="py-3 px-3">Verified Visual Credits</th>
                <th className="py-3 pl-3 pr-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {rows.map(({ artist, rank, evaluation }) => {
                const isSelected = artist.id === selectedArtistId;
                const isBumped = recentlyBumpedId === artist.id;
                const isCounted = countedArtistIds.has(artist.id);
                const isTier4 = evaluation.currentTier === 4;
                const verifiedList = artist.verifiedCredits.filter((c) => c.verified);

                return (
                  <tr
                    key={artist.id}
                    onClick={() => onViewProfile(artist.id)}
                    className={`group cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-zinc-900/90'
                        : 'hover:bg-zinc-900/50'
                    }`}
                  >
                    {/* Rank */}
                    <td className="py-3.5 pl-5 pr-3 align-middle">
                      <span
                        className={`font-mono text-sm font-semibold tabular-nums ${
                          rank === 1
                            ? 'text-amber-400'
                            : rank <= 3
                            ? 'text-zinc-200'
                            : 'text-zinc-500'
                        }`}
                      >
                        #{String(rank).padStart(2, '0')}
                      </span>
                    </td>

                    {/* Artist Avatar / Name / Genre */}
                    <td className="py-3.5 px-3 align-middle">
                      <div className="flex items-center gap-3 min-w-[175px]">
                        <ArtistAvatar
                          src={artist.avatarUrl}
                          name={artist.stageName}
                          size="sm"
                          isGold={isTier4}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-zinc-100">
                              {artist.stageName}
                            </span>
                            {isSelected && (
                              <span className="text-[11px] font-medium text-red-500 whitespace-nowrap">
                                Inspecting
                              </span>
                            )}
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
                        </div>
                      </div>
                    </td>

                    {/* Views / Hits Counter */}
                    <td className="py-3.5 px-3 text-right align-middle">
                      <div className="relative inline-flex flex-col items-end">
                        <motion.span
                          key={artist.hits}
                          initial={{
                            scale: isBumped ? 1.12 : 1,
                            color: isBumped ? '#DC2626' : '#f4f4f5',
                          }}
                          animate={{ scale: 1, color: '#f4f4f5' }}
                          transition={{ duration: 0.2 }}
                          className="font-mono text-sm font-semibold tabular-nums text-zinc-100"
                        >
                          {artist.hits.toLocaleString()}
                        </motion.span>
                        {isCounted && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-zinc-500 whitespace-nowrap">
                            <Check className="h-2.5 w-2.5 text-zinc-400" />
                            <span>Hit logged (24h)</span>
                          </span>
                        )}
                        <AnimatePresence>
                          {isBumped && (
                            <motion.span
                              initial={{ opacity: 1, y: 0 }}
                              animate={{ opacity: 0, y: -12 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.45 }}
                              className="pointer-events-none absolute -top-3 right-0 font-mono text-[11px] font-semibold text-red-500"
                            >
                              +1
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </div>
                    </td>

                    {/* Current Tier */}
                    <td className="py-3.5 px-3 align-middle">
                      <TierBadge tier={evaluation.currentTier} compact />
                    </td>

                    {/* Verified Visual Credits */}
                    <td className="py-3.5 px-3 align-middle">
                      {verifiedList.length > 0 ? (
                        <div className="flex flex-col gap-1 min-w-[180px]">
                          {verifiedList.map((credit) => (
                            <div
                              key={credit.id}
                              className="flex items-center gap-1.5 text-xs text-zinc-300"
                            >
                              {credit.type === 'photoshoot' ? (
                                <Camera className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                              ) : (
                                <Film className="h-3.5 w-3.5 shrink-0 text-red-500" />
                              )}
                              <span className="truncate">{credit.partnerName}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-500 whitespace-nowrap">
                          No verified partner credits
                        </span>
                      )}
                    </td>

                    {/* View Profile Action */}
                    <td className="py-3.5 pl-3 pr-5 text-right align-middle">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenFullProfile(artist.id);
                        }}
                        title={
                          isCounted
                            ? 'Open full artist profile page (your 24h hit is already counted)'
                            : 'Open full artist profile page and log 1 verified hit'
                        }
                        className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ${
                          isSelected
                            ? 'bg-red-600 text-white hover:bg-red-500'
                            : isCounted
                            ? 'border border-zinc-800 bg-black text-zinc-300 hover:border-zinc-600 hover:text-zinc-100'
                            : 'border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-red-600 hover:bg-red-600 hover:text-white'
                        }`}
                      >
                        <span>View Profile</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
