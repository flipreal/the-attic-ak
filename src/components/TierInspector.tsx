import { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ExternalLink,
  Plus,
} from 'lucide-react';
import { sanitizeExternalUrl } from '../lib/firestoreRepository';
import type { ArtistProfile, TierEvaluationResult } from '../types/attic';
import { ArtistAvatar } from './ArtistAvatar';
import { TierBadge } from './TierBadge';

interface TierInspectorProps {
  artist: ArtistProfile | null;
  evaluation: TierEvaluationResult | null;
  onOpenManageAssets: (initialMode: 'assets' | 'credits' | 'event') => void;
  onOpenFullProfile?: (artistId: string) => void;
}

export function TierInspector({
  artist,
  evaluation,
  onOpenManageAssets,
  onOpenFullProfile,
}: TierInspectorProps) {
  const [expandedTiers, setExpandedTiers] = useState<Record<number, boolean>>({
    1: false,
    2: true,
    3: true,
    4: true,
  });
  const [showBio, setShowBio] = useState(false);

  if (!artist || !evaluation) {
    return (
      <aside className="rounded-lg border border-zinc-800 bg-[#09090B] p-6 text-center">
        <p className="text-sm font-medium text-zinc-300">No artist selected</p>
        <p className="mt-1 text-xs text-zinc-500">
          Select an artist from the leaderboard to inspect their 4-Tier brand progression.
        </p>
      </aside>
    );
  }

  const toggleTier = (tier: number) => {
    setExpandedTiers((prev) => ({ ...prev, [tier]: !prev[tier] }));
  };

  const isTier4 = evaluation.currentTier === 4;

  return (
    <aside className="rounded-lg border border-zinc-800 bg-[#09090B] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b border-zinc-800 px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100">
              4-Tier Brand Professionalism System
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Live progression audit &amp; marketing standards inspector
            </p>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums text-zinc-300 whitespace-nowrap">
            {evaluation.overallProgressPercent}% Ready
          </span>
        </div>

        {/* Selected Artist Summary */}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-zinc-800/80 pt-4">
          <div className="flex items-center gap-3 min-w-0">
            <ArtistAvatar
              src={artist.avatarUrl}
              name={artist.stageName}
              size="lg"
              isGold={isTier4}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="truncate text-base font-bold text-zinc-100">
                  {artist.stageName}
                </h3>
                {artist.handle && (
                  <span className="truncate font-mono text-xs text-zinc-500">
                    {artist.handle}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-zinc-400">
                {artist.genre || 'Genre pending'} <span aria-hidden="true">·</span> {artist.hometown}
                {artist.source && (
                  <>
                    {' '}
                    <span aria-hidden="true">·</span>{' '}
                    <span className="font-mono text-[11px] text-zinc-500">
                      {artist.source}
                    </span>
                  </>
                )}
              </p>
              <div className="mt-1.5">
                <TierBadge tier={evaluation.currentTier} />
              </div>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[11px] text-zinc-500">Profile Hits</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-zinc-100">
              {artist.hits.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Overall Progress Track */}
        <div className="mt-4">
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900"
            role="progressbar"
            aria-valuenow={evaluation.overallProgressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${artist.stageName} overall brand readiness`}
          >
            <div
              className={`h-full transition-all duration-300 ${
                isTier4 ? 'bg-amber-500' : 'bg-red-600'
              }`}
              style={{ width: `${evaluation.overallProgressPercent}%` }}
            />
          </div>
        </div>

        {/* Quick Bio & Links Toggle */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowBio((prev) => !prev)}
            className="text-zinc-400 underline-offset-4 hover:text-zinc-200 hover:underline transition-colors"
          >
            {showBio ? 'Hide 3rd-person press bio' : 'Preview 3rd-person press bio'} (
            <span className="font-mono tabular-nums">{evaluation.bioWordCount}</span> words)
          </button>
          <div className="flex items-center gap-3 text-zinc-400">
            {onOpenFullProfile && (
              <button
                type="button"
                onClick={() => onOpenFullProfile(artist.id)}
                className="inline-flex items-center gap-1 font-semibold text-red-400 hover:text-red-300 transition-colors"
              >
                <span>Full Profile</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            )}
            {sanitizeExternalUrl(artist.streamingUrl) && (
              <a
                href={sanitizeExternalUrl(artist.streamingUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-zinc-100 transition-colors"
              >
                <span>Stream</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {sanitizeExternalUrl(artist.epkUrl) && (
              <a
                href={sanitizeExternalUrl(artist.epkUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-zinc-100 transition-colors"
              >
                <span>EPK</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {showBio && (
          <div className="mt-3 border-t border-zinc-800/80 pt-3">
            <p className="text-xs leading-relaxed text-zinc-300">{artist.bio}</p>
            {artist.bookingEmail && (
              <p className="mt-2 font-mono text-[11px] text-zinc-400">
                Booking: {artist.bookingEmail}
              </p>
            )}
          </div>
        )}
      </div>

      {/* 4-Tier Progression Checklist */}
      <div className="divide-y divide-zinc-800/80">
        {evaluation.sections.map((section) => {
          const isOpen = expandedTiers[section.tier];
          const isGoldSection = section.tier === 4;

          return (
            <div key={section.tier} className="px-5 py-3.5">
              <button
                type="button"
                onClick={() => toggleTier(section.tier)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {section.unlocked ? (
                    isGoldSection ? (
                      <Award className="h-4 w-4 shrink-0 text-amber-400" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-red-500" />
                    )
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-zinc-600" />
                  )}
                  <span
                    className={`truncate text-sm font-semibold ${
                      section.unlocked
                        ? isGoldSection
                          ? 'text-amber-400'
                          : 'text-zinc-100'
                        : 'text-zinc-300'
                    }`}
                  >
                    {section.name}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      section.unlocked
                        ? isGoldSection
                          ? 'text-amber-400'
                          : 'text-zinc-200'
                        : 'text-zinc-500'
                    }`}
                  >
                    {section.completedCount}/{section.totalCount}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-zinc-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-zinc-500" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="mt-3 space-y-3 pl-6">
                  {/* Educational Marketing Takeaway */}
                  <p className="text-xs leading-relaxed text-zinc-400">
                    <span className="font-semibold text-zinc-300">Why it matters: </span>
                    {section.marketingTakeaway}
                  </p>

                  {/* Requirements */}
                  <ul className="space-y-2">
                    {section.requirements.map((req) => (
                      <li
                        key={req.id}
                        className="flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          {req.met ? (
                            <CheckCircle2
                              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                isGoldSection ? 'text-amber-400' : 'text-zinc-200'
                              }`}
                            />
                          ) : (
                            <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-600" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={
                                req.met ? 'text-zinc-200 font-medium' : 'text-zinc-400'
                              }
                            >
                              {req.label}
                            </p>
                            <p className="truncate text-[11px] text-zinc-500">
                              {req.detail}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 text-[11px] font-medium whitespace-nowrap ${
                            req.met
                              ? isGoldSection
                                ? 'text-amber-400'
                                : 'text-zinc-300'
                              : 'text-red-500'
                          }`}
                        >
                          {req.met ? 'Complete' : 'Missing'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Next Steps to Level Up */}
      <div className="mt-auto border-t border-zinc-800 bg-black/50 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-100">
            Next Steps to Level Up
          </h3>
          {evaluation.nextTierName ? (
            <span className="text-xs font-medium text-red-500 whitespace-nowrap">
              Target: Tier {evaluation.nextTier}
            </span>
          ) : (
            <span className="text-xs font-semibold text-amber-400 whitespace-nowrap">
              Max Tier Reached
            </span>
          )}
        </div>

        {evaluation.nextSteps.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {evaluation.nextSteps.map((step) => (
              <li
                key={step.id}
                className="flex items-start gap-2 text-xs text-zinc-300"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                <span>{step.actionHint ?? step.label}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">
            {artist.stageName} has completed all four tiers, including verified partner
            photography and cinema credits. Keep adding upcoming live dates to sustain
            leaderboard momentum.
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onOpenManageAssets('assets')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-red-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Add Upcoming Show Date / Brand Asset</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenManageAssets('credits')}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-zinc-800 bg-[#09090B] px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-amber-500/50 hover:text-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 whitespace-nowrap"
          >
            <Award className="h-3.5 w-3.5 shrink-0" />
            <span>Log Verified Partner Credit (Tier 4)</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
