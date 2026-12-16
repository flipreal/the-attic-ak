import { Award, Camera, CheckCircle2, Film } from 'lucide-react';
import {
  REGISTERED_VISUAL_PARTNERS,
  TIER_METADATA,
} from '../lib/tierEvaluator';
import type { RegisteredPartner } from '../types/attic';
import type { RankedArtistRow } from './ArtistLeaderboard';
import { ArtistAvatar } from './ArtistAvatar';
import { TierBadge } from './TierBadge';

interface BrandCoachViewProps {
  rows: RankedArtistRow[];
  extraPartners: RegisteredPartner[];
  canSeedPartners: boolean;
  onSeedPartners: () => Promise<void> | void;
  onInspectArtist: (artistId: string) => void;
}

const TIER_REQUIREMENTS_GUIDE: Record<1 | 2 | 3 | 4, string[]> = {
  1: [
    'Official stage name & consistent spelling across DSPs',
    'Primary genre classification for playlist & media routing',
    '100–150 word 3rd-person press bio (copy-paste ready)',
    'Clean artist profile photo & at least 1 active social link',
  ],
  2: [
    'All Tier 1 Starter / Demo foundations completed',
    'Direct streaming link (Spotify, Apple Music, or smart link)',
    '1+ confirmed upcoming show date with venue on calendar',
    'Dedicated booking email separate from personal inbox',
  ],
  3: [
    'All Tier 2 Stage Ready foundations completed',
    'Live Electronic Press Kit (EPK) URL hosted online',
    'Downloadable high-resolution press photo kit folder',
    'Official performance video or music video URL',
  ],
  4: [
    'All Tier 3 Press & EPK Ready foundations completed',
    'Verified photoshoot by a Registered Photographer (e.g., Sarita Williams Photography)',
    'Verified video or live set by a Registered Videographer (e.g., Real Vizion)',
    'Full Industry Certified gold badge across the AK Talk network',
  ],
};

export function BrandCoachView({
  rows,
  extraPartners,
  canSeedPartners,
  onSeedPartners,
  onInspectArtist,
}: BrandCoachViewProps) {
  const combinedPartners = (() => {
    const seen = new Set<string>();
    const list: RegisteredPartner[] = [];
    for (const p of [...extraPartners, ...REGISTERED_VISUAL_PARTNERS]) {
      const key = p.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(p);
      }
    }
    return list;
  })();

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-lg border border-zinc-800 bg-[#09090B] p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-bold tracking-wide text-zinc-100">
              Brand Coach · 4-Tier Professionalism Playbook
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
              Every independent artist in The Attic climbs the same transparent four-stage
              marketing ladder—moving from an unpolished demo link to a promoter-ready,
              press-certified brand backed by verified AK Talk visual partners.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <Award className="h-4 w-4" />
            <span>AK Talk Ecosystem Standard</span>
          </div>
        </div>

        {/* 4-Tier Curriculum Grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {([1, 2, 3, 4] as const).map((tierNum) => {
            const meta = TIER_METADATA[tierNum];
            const isGold = tierNum === 4;
            const artistsAtTier = rows.filter(
              (r) => r.evaluation.currentTier === tierNum
            ).length;

            return (
              <div
                key={tierNum}
                className={`flex flex-col justify-between rounded-md border bg-black p-4 ${
                  isGold ? 'border-amber-500/40' : 'border-zinc-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        isGold ? 'text-amber-400' : 'text-red-500'
                      }`}
                    >
                      0{tierNum}.
                    </span>
                    <span className="font-mono text-xs tabular-nums text-zinc-500">
                      {artistsAtTier} artist{artistsAtTier === 1 ? '' : 's'}
                    </span>
                  </div>
                  <h2
                    className={`mt-2 text-base font-bold ${
                      isGold ? 'text-amber-400' : 'text-zinc-100'
                    }`}
                  >
                    {meta.name}
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-zinc-400">
                    {meta.marketingTakeaway}
                  </p>
                  <ul className="mt-4 space-y-2 border-t border-zinc-900 pt-3">
                    {TIER_REQUIREMENTS_GUIDE[tierNum].map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs text-zinc-300"
                      >
                        <CheckCircle2
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isGold ? 'text-amber-400' : 'text-zinc-500'
                          }`}
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-Column Split: Registered Visual Partners + Roster Audit */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Registered Visual Partners */}
        <section className="lg:col-span-5 rounded-lg border border-zinc-800 bg-[#09090B] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-5 py-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100">
                Registered Visual Partners
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Vetted photographers &amp; videographers approved for Tier 4 certification
              </p>
            </div>
            {canSeedPartners && extraPartners.length === 0 && (
              <button
                type="button"
                onClick={() => void onSeedPartners()}
                className="rounded-md border border-amber-500/40 bg-black px-3 py-1.5 text-xs font-semibold text-amber-400 hover:bg-amber-500 hover:text-black transition-colors whitespace-nowrap"
              >
                Sync Partners to Firestore
              </button>
            )}
          </div>
          <ul className="divide-y divide-zinc-800/80">
            {combinedPartners.map((partner) => (
              <li key={partner.id} className="px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-sm font-semibold text-zinc-100">
                        {partner.name}
                      </h3>
                      {partner.handle && (
                        <span className="font-mono text-xs text-red-500">
                          {partner.handle}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {partner.specialty} <span aria-hidden="true">·</span>{' '}
                      {partner.city}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-amber-400 shrink-0">
                    {partner.supportsPhotoshoot && (
                      <Camera className="h-3.5 w-3.5" aria-label="Photography" />
                    )}
                    {partner.supportsVideo && (
                      <Film className="h-3.5 w-3.5" aria-label="Videography" />
                    )}
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-500">
                  {partner.tagline}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* Roster Readiness Matrix */}
        <section className="lg:col-span-7 rounded-lg border border-zinc-800 bg-[#09090B] overflow-hidden">
          <div className="border-b border-zinc-800 px-5 py-4">
            <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100">
              Roster Tier Audit Queue
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Identify which artists are one asset away from leveling up
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-800 bg-black/50 text-xs font-medium text-zinc-400">
                  <th className="py-3 pl-5 pr-3">Artist</th>
                  <th className="py-3 px-3">Current Tier</th>
                  <th className="py-3 px-3">Next Milestone Blocker</th>
                  <th className="py-3 pl-3 pr-5 text-right">Coach</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/80">
                {rows.map(({ artist, evaluation }) => (
                  <tr key={artist.id} className="hover:bg-zinc-900/50 transition-colors">
                    <td className="py-3.5 pl-5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <ArtistAvatar
                          src={artist.avatarUrl}
                          name={artist.stageName}
                          size="sm"
                          isGold={evaluation.currentTier === 4}
                        />
                        <span className="text-sm font-semibold text-zinc-100 whitespace-nowrap">
                          {artist.stageName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <TierBadge tier={evaluation.currentTier} compact />
                    </td>
                    <td className="py-3.5 px-3 text-xs text-zinc-400 max-w-[260px]">
                      {evaluation.nextSteps.length > 0
                        ? evaluation.nextSteps[0].actionHint ??
                          evaluation.nextSteps[0].label
                        : 'Industry Certified — maintain active show dates'}
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right">
                      <button
                        type="button"
                        onClick={() => onInspectArtist(artist.id)}
                        className="rounded-md border border-zinc-700 bg-black px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-red-600 hover:bg-red-600 hover:text-white transition-colors whitespace-nowrap"
                      >
                        Open Audit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
