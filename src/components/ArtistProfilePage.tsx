import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Flame,
  FolderDown,
  Lock,
  Mail,
  MapPin,
  Mic2,
  Music,
  PlayCircle,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  ActiveTab,
  ArtistProfile,
  PartnerCreditRequest,
  RegisteredPartner,
  TierEvaluationResult,
  UpcomingEvent,
  VisualCreditType,
} from '../types/attic';
import { sanitizeExternalUrl } from '../lib/firestoreRepository';
import { ArtistProfileEditor } from './ArtistProfileEditor';
import { TierBadge } from './TierBadge';

interface ArtistProfilePageProps {
  artist: ArtistProfile;
  evaluation: TierEvaluationResult;
  events: UpcomingEvent[];
  extraPartners: RegisteredPartner[];
  creditRequests: PartnerCreditRequest[];
  isHitCounted: boolean;
  returnTab: ActiveTab;
  canEditProfile: boolean;
  isAdmin: boolean;
  onBack: () => void;
  onRecordProfileVisit: (artistId: string) => void;
  onOpenEventModal: (artistId: string) => void;
  onOpenManageAssets: (mode: 'assets' | 'credits' | 'event') => void;
  onSaveProfile: (updated: ArtistProfile) => Promise<void>;
  onSubmitCreditRequest: (input: {
    type: VisualCreditType;
    partnerName: string;
    projectTitle: string;
  }) => Promise<void>;
  onApproveCreditRequest: (request: PartnerCreditRequest) => Promise<void>;
  onDeclineCreditRequest: (requestId: string) => Promise<void>;
}

const RETURN_LABELS: Record<ActiveTab, string> = {
  dashboard: 'Back to Dashboard',
  directory: 'Back to Directory',
  events: 'Back to Upcoming Events',
  coach: 'Back to Brand Coach',
  admin: 'Back to Admin Portal',
};

function formatCreditType(rawType: string): string {
  const lower = rawType.toLowerCase();
  if (lower === 'video' || lower.includes('video') || lower.includes('performance')) {
    return 'Video / Live Performance';
  }
  return 'Photography';
}

export function ArtistProfilePage({
  artist,
  evaluation,
  events,
  extraPartners,
  creditRequests,
  isHitCounted,
  returnTab,
  canEditProfile,
  isAdmin,
  onBack,
  onRecordProfileVisit,
  onOpenEventModal,
  onOpenManageAssets,
  onSaveProfile,
  onSubmitCreditRequest,
  onApproveCreditRequest,
  onDeclineCreditRequest,
}: ArtistProfilePageProps) {
  const recordedArtistRef = useRef<string | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  // Trigger anti-spam hit counter once per profile visit (enforced by 24h cooldown + Firestore receipt)
  useEffect(() => {
    if (!artist?.id || recordedArtistRef.current === artist.id) return;
    recordedArtistRef.current = artist.id;
    onRecordProfileVisit(artist.id);
  }, [artist?.id, onRecordProfileVisit]);

  // Allow Escape key to return to Directory / previous tab
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) {
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const today = new Date().toISOString().split('T')[0];
  const artistEvents = events.filter((ev) => ev.artistId === artist.id);
  const upcomingShows = artistEvents
    .filter((ev) => !ev.date || ev.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));

  const verifiedCredits = (artist.verifiedCredits || []).filter((c) => c.verified);

  const t1 = evaluation.sections.find((s) => s.tier === 1);
  const t2 = evaluation.sections.find((s) => s.tier === 2);
  const t3 = evaluation.sections.find((s) => s.tier === 3);
  const t4 = evaluation.sections.find((s) => s.tier === 4);

  const tier3Progress = t3
    ? Math.round((t3.completedCount / Math.max(1, t3.totalCount)) * 100)
    : 0;

  const isTier4 = evaluation.currentTier === 4;
  const src = artist.avatarUrl?.trim();
  const isExternalPlaceholder = Boolean(src && src.includes('placehold.co'));
  const imgError = Boolean(src && failedSrc === src);

  const monogram = (() => {
    if (isExternalPlaceholder && src) {
      try {
        const parsed = new URL(src);
        const text = parsed.searchParams.get('text')?.trim();
        if (text) return text.slice(0, 4).toUpperCase();
      } catch {
        // Fallback to initials below
      }
    }
    return artist.stageName
      .replace(/"[^"]*"/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('');
  })();

  return (
    <div className="min-h-[calc(100vh-11rem)] space-y-6 text-zinc-100">
      {/* Top Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-[#09090B] px-3.5 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-900"
        >
          <ArrowLeft className="h-4 w-4 text-red-500" />
          <span>{RETURN_LABELS[returnTab]}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-md border border-zinc-800 bg-[#09090B] px-3.5 py-2 font-mono text-xs tabular-nums text-zinc-200">
            <Eye className="h-3.5 w-3.5 text-red-500" />
            <span>{artist.hits.toLocaleString()} Profile Hits</span>
            {isHitCounted && (
              <>
                <span className="text-zinc-600" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 font-sans text-[11px] text-zinc-400">
                  <Check className="h-3 w-3 text-zinc-400" />
                  Counted (24h)
                </span>
              </>
            )}
          </div>

          {canEditProfile && (
            <button
              type="button"
              onClick={() => setShowEditor((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                showEditor
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-zinc-700 bg-black text-zinc-200 hover:border-zinc-500'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{showEditor ? 'Hide Brand Editor' : 'Edit Brand Profile'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Profile Header Card */}
      <section
        className={`rounded-lg border bg-[#09090B] p-6 sm:p-8 ${
          isTier4 ? 'border-amber-500/40' : 'border-zinc-800'
        }`}
      >
        <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
          {/* Large Artist Profile Portrait / Monogram */}
          <div className="flex flex-col items-center gap-3 shrink-0">
            <div
              className={`relative h-36 w-36 sm:h-44 sm:w-44 overflow-hidden rounded-lg bg-gradient-to-br from-zinc-900 via-zinc-950 to-black flex items-center justify-center ${
                isTier4
                  ? 'ring-2 ring-amber-500/70'
                  : 'ring-1 ring-zinc-800'
              }`}
            >
              {src && !imgError && !isExternalPlaceholder ? (
                <img
                  src={src}
                  alt={`${artist.stageName} official portrait`}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedSrc(src)}
                  className="h-full w-full object-cover object-top"
                />
              ) : monogram ? (
                <span className="font-display text-4xl sm:text-5xl font-bold tracking-wider text-zinc-200">
                  {monogram}
                </span>
              ) : (
                <Mic2 className="h-10 w-10 text-zinc-600" />
              )}
            </div>
            <TierBadge tier={evaluation.currentTier} />
          </div>

          {/* Core Artist Info */}
          <div className="flex-1 min-w-0 space-y-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-white">
                  {artist.stageName}
                </h1>
                {artist.handle && (
                  <span className="font-mono text-xs text-zinc-400">
                    {artist.handle}
                  </span>
                )}
              </div>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
                <span className="font-semibold text-red-400">
                  {artist.genre || 'Genre pending'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{artist.hometown}</span>
                {artist.source && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-zinc-500">{artist.source}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-zinc-400">
                  {evaluation.overallProgressPercent}% Brand Ready
                </span>
              </p>
            </div>

            <div className="space-y-1">
              <p className="max-w-3xl text-sm leading-relaxed text-zinc-300">
                {artist.bio ||
                  'No official 3rd-person press bio posted yet. Complete a 100–150 word bio to unlock Tier 1 Starter status.'}
              </p>
              <p className="font-mono text-[11px] text-zinc-500">
                Bio word count: {evaluation.bioWordCount} words{' '}
                {evaluation.bioMeetsRange ? '(on target: 100–150)' : '(target: 100–150)'}
              </p>
            </div>

            {/* Direct Action & Press Links */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {sanitizeExternalUrl(artist.streamingUrl) && (
                <a
                  href={sanitizeExternalUrl(artist.streamingUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500"
                >
                  <Music className="h-3.5 w-3.5" />
                  <span>Listen / Stream</span>
                </a>
              )}

              {sanitizeExternalUrl(artist.epkUrl) && (
                <a
                  href={sanitizeExternalUrl(artist.epkUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-3.5 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-900"
                >
                  <FileText className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Official EPK</span>
                </a>
              )}

              {sanitizeExternalUrl(artist.pressPhotoKitUrl) && (
                <a
                  href={sanitizeExternalUrl(artist.pressPhotoKitUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-3.5 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-zinc-500 hover:bg-zinc-900"
                >
                  <FolderDown className="h-3.5 w-3.5 text-zinc-400" />
                  <span>Press Photo Kit</span>
                </a>
              )}

              {sanitizeExternalUrl(artist.videoUrl) && (
                <a
                  href={sanitizeExternalUrl(artist.videoUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-3.5 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:border-red-600/70 hover:bg-zinc-900"
                >
                  <PlayCircle className="h-3.5 w-3.5 text-red-500" />
                  <span>Watch Video</span>
                </a>
              )}

              {artist.socialLinks
                .map((social) => ({
                  ...social,
                  safeUrl: sanitizeExternalUrl(social.url),
                }))
                .filter((s) => Boolean(s.safeUrl))
                .map((social, idx) => (
                  <a
                    key={`${social.platform}-${idx}`}
                    href={social.safeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-600 hover:text-white"
                  >
                    <Share2 className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{social.platform}</span>
                  </a>
                ))}

              {artist.bookingEmail && (
                <a
                  href={`mailto:${artist.bookingEmail}`}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-black px-3.5 py-2 text-xs font-semibold text-amber-300 transition-colors hover:border-amber-500/60 hover:bg-zinc-900"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{artist.bookingEmail}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Optional Inline Brand Profile Editor */}
      {showEditor && (
        <ArtistProfileEditor
          artist={artist}
          events={events}
          extraPartners={extraPartners}
          creditRequests={creditRequests}
          canEditProfile={canEditProfile}
          isAdmin={isAdmin}
          onSaveProfile={onSaveProfile}
          onSubmitCreditRequest={onSubmitCreditRequest}
          onApproveCreditRequest={onApproveCreditRequest}
          onDeclineCreditRequest={onDeclineCreditRequest}
        />
      )}

      {/* 2-Column Body: Events & Verified Credits (Left 7) + Brand Professionalism Scorecard (Right 5) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left 7 Columns */}
        <div className="space-y-6 lg:col-span-7">
          {/* Upcoming Shows & Appearances */}
          <section className="rounded-lg border border-zinc-800 bg-[#09090B] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800/80 pb-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-white">
                <Calendar className="h-4 w-4 text-red-500" />
                <span>Upcoming Shows &amp; Appearances</span>
              </h2>
              <button
                type="button"
                onClick={() => onOpenEventModal(artist.id)}
                className="text-xs font-semibold text-red-400 transition-colors hover:text-red-300"
              >
                + Add Date
              </button>
            </div>

            {upcomingShows.length === 0 ? (
              <p className="py-3 text-xs leading-relaxed text-zinc-500">
                No upcoming dates listed right now. Posting a future live show date and venue is
                required for Tier 2 Stage Ready status.
              </p>
            ) : (
              <div className="space-y-2.5">
                {upcomingShows.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-800 bg-black p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white">{ev.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400">
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-red-500" />
                          <span>{ev.date}</span>
                          {ev.time && <span className="text-zinc-500">· {ev.time}</span>}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-red-500" />
                          <span>
                            {ev.venue}
                            {ev.city ? `, ${ev.city}` : ''}
                          </span>
                        </span>
                      </div>
                    </div>
                    {sanitizeExternalUrl(ev.ticketUrl) && (
                      <a
                        href={sanitizeExternalUrl(ev.ticketUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-red-600 hover:bg-red-600"
                      >
                        <span>Tickets</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Verified Production & Media Credits */}
          <section className="rounded-lg border border-zinc-800 bg-[#09090B] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800/80 pb-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-white">
                <ShieldCheck className="h-4 w-4 text-amber-400" />
                <span>Verified Production &amp; Media Credits</span>
              </h2>
              {canEditProfile && (
                <button
                  type="button"
                  onClick={() => onOpenManageAssets('credits')}
                  className="text-xs font-semibold text-amber-400 transition-colors hover:text-amber-300"
                >
                  + Log Partner Credit
                </button>
              )}
            </div>

            {verifiedCredits.length === 0 ? (
              <p className="py-2 text-xs leading-relaxed text-zinc-500">
                No verified credits from registered AK Talk photographers or videographers yet.
                Verified work with partners such as Sarita Williams Photography and Real Vizion
                unlocks Tier 4 Industry Certified status.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {verifiedCredits.map((credit, index) => (
                  <div
                    key={credit.id || `${credit.partnerName}-${index}`}
                    className="flex items-start justify-between gap-3 rounded-md border border-amber-500/35 bg-amber-950/15 p-3.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-amber-300">
                        {credit.partnerName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {formatCreditType(credit.type)}
                      </p>
                      {credit.projectTitle && (
                        <p className="mt-1 truncate text-[11px] text-zinc-500">
                          {credit.projectTitle}
                        </p>
                      )}
                    </div>
                    <Award className="h-4 w-4 shrink-0 text-amber-400" />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 Columns: Brand Professionalism Scorecard */}
        <aside className="rounded-lg border border-zinc-800 bg-[#09090B] p-5 space-y-4 lg:col-span-5">
          <div className="border-b border-zinc-800/80 pb-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-white">
                <Flame className="h-4 w-4 text-red-500" />
                <span>Brand Professionalism Scorecard</span>
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-zinc-300">
                {evaluation.overallProgressPercent}%
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              Marketing readiness milestones for venues, press, and bookers
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3 rounded-md border border-zinc-800 bg-black p-3">
              <div>
                <p className="font-medium text-zinc-200">
                  Tier 1: Bio, Photo &amp; Socials
                </p>
                {t1 && (
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                    {t1.completedCount}/{t1.totalCount} milestones met
                  </p>
                )}
              </div>
              {t1?.unlocked ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-red-500" />
              ) : (
                <Lock className="h-4 w-4 shrink-0 text-zinc-600" />
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md border border-zinc-800 bg-black p-3">
              <div>
                <p className="font-medium text-zinc-200">
                  Tier 2: Streaming, Show Date &amp; Booking Email
                </p>
                {t2 && (
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                    {t2.completedCount}/{t2.totalCount} milestones met
                  </p>
                )}
              </div>
              {t2?.unlocked ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-red-500" />
              ) : (
                <Lock className="h-4 w-4 shrink-0 text-zinc-600" />
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md border border-zinc-800 bg-black p-3">
              <div>
                <p className="font-medium text-zinc-200">
                  Tier 3: EPK, Press Kit &amp; Video ({tier3Progress}%)
                </p>
                {t3 && (
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                    {t3.completedCount}/{t3.totalCount} milestones met
                  </p>
                )}
              </div>
              {t3?.unlocked ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-red-500" />
              ) : (
                <Lock className="h-4 w-4 shrink-0 text-zinc-600" />
              )}
            </div>

            <div className="flex items-center justify-between gap-3 rounded-md border border-amber-500/35 bg-amber-950/15 p-3">
              <div>
                <p className="font-semibold text-amber-300">
                  Tier 4: Registered Photo &amp; Video Credits
                </p>
                {t4 && (
                  <p className="mt-0.5 font-mono text-[11px] text-amber-400/70">
                    {t4.completedCount}/{t4.totalCount} partner credits verified
                  </p>
                )}
              </div>
              {t4?.unlocked ? (
                <Award className="h-4 w-4 shrink-0 text-amber-400" />
              ) : (
                <Lock className="h-4 w-4 shrink-0 text-amber-500/60" />
              )}
            </div>
          </div>

          {evaluation.nextSteps.length > 0 ? (
            <div className="space-y-2 rounded-md border border-zinc-800 bg-black p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-red-400">
                Missing Items to Advance
              </p>
              <ul className="space-y-1.5 text-xs text-zinc-300">
                {evaluation.nextSteps.map((step) => (
                  <li key={step.id} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" />
                    <span>{step.actionHint ?? step.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-md border border-amber-500/30 bg-amber-950/10 p-3.5 text-xs leading-relaxed text-amber-200">
              {artist.stageName} has achieved full Tier 4 Industry Certified status across all
              branding, press, and verified visual media standards.
            </div>
          )}

          {canEditProfile && (
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenManageAssets('assets')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500"
              >
                <span>Update Bio, Links &amp; Press Assets</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenManageAssets('credits')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-zinc-800 bg-black px-4 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-amber-500/50 hover:text-amber-400"
              >
                <Award className="h-3.5 w-3.5" />
                <span>Manage Tier 4 Verified Credits</span>
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default ArtistProfilePage;
