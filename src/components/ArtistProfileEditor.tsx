import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  countWords,
  evaluateArtistTier,
  REGISTERED_VISUAL_PARTNERS,
} from '../lib/tierEvaluator';
import type {
  ArtistProfile,
  PartnerCreditRequest,
  RegisteredPartner,
  UpcomingEvent,
  VisualCreditType,
} from '../types/attic';
import { TierBadge } from './TierBadge';

interface ArtistProfileEditorProps {
  artist: ArtistProfile;
  events: UpcomingEvent[];
  extraPartners: RegisteredPartner[];
  creditRequests: PartnerCreditRequest[];
  canEditProfile: boolean;
  isAdmin: boolean;
  onSaveProfile: (updated: ArtistProfile) => Promise<void> | void;
  onSubmitCreditRequest: (input: {
    type: VisualCreditType;
    partnerName: string;
    projectTitle: string;
  }) => Promise<void> | void;
  onApproveCreditRequest: (request: PartnerCreditRequest) => Promise<void> | void;
  onDeclineCreditRequest: (requestId: string) => Promise<void> | void;
}

export function ArtistProfileEditor({
  artist,
  events,
  extraPartners,
  creditRequests,
  canEditProfile,
  isAdmin,
  onSaveProfile,
  onSubmitCreditRequest,
  onApproveCreditRequest,
  onDeclineCreditRequest,
}: ArtistProfileEditorProps) {
  const [bio, setBio] = useState(artist.bio || '');
  const [socialUrl, setSocialUrl] = useState(artist.socialLinks[0]?.url || '');
  const [streamingUrl, setStreamingUrl] = useState(artist.streamingUrl || '');
  const [bookingEmail, setBookingEmail] = useState(artist.bookingEmail || '');
  const [epkUrl, setEpkUrl] = useState(artist.epkUrl || '');
  const [pressPhotoKitUrl, setPressPhotoKitUrl] = useState(
    artist.pressPhotoKitUrl || ''
  );
  const [videoUrl, setVideoUrl] = useState(artist.videoUrl || '');

  // Sync form whenever selected artist changes
  useEffect(() => {
    setBio(artist.bio || '');
    setSocialUrl(artist.socialLinks[0]?.url || '');
    setStreamingUrl(artist.streamingUrl || '');
    setBookingEmail(artist.bookingEmail || '');
    setEpkUrl(artist.epkUrl || '');
    setPressPhotoKitUrl(artist.pressPhotoKitUrl || '');
    setVideoUrl(artist.videoUrl || '');
    setSavedNotice(false);
  }, [artist]);

  // Combined partner list (Firestore verified_partners + built-in AK Talk roster)
  const partnerCatalog = useMemo(() => {
    const seen = new Set<string>();
    const combined: RegisteredPartner[] = [];
    for (const p of [...extraPartners, ...REGISTERED_VISUAL_PARTNERS]) {
      const key = p.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(p);
      }
    }
    return combined;
  }, [extraPartners]);

  // Tier 4 Credit Request State
  const [creditType, setCreditType] = useState<VisualCreditType>('photoshoot');
  const [selectedPartner, setSelectedPartner] = useState(
    partnerCatalog[0]?.name ?? 'Sarita Williams Photography'
  );
  const [projectTitle, setProjectTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [submittingCredit, setSubmittingCredit] = useState(false);
  const [creditSubmittedNotice, setCreditSubmittedNotice] = useState(false);

  const filteredPartners = useMemo(
    () =>
      partnerCatalog.filter((p) =>
        creditType === 'photoshoot' ? p.supportsPhotoshoot : p.supportsVideo
      ),
    [partnerCatalog, creditType]
  );

  useEffect(() => {
    if (
      filteredPartners.length > 0 &&
      !filteredPartners.some((p) => p.name === selectedPartner)
    ) {
      setSelectedPartner(filteredPartners[0].name);
    }
  }, [filteredPartners, selectedPartner]);

  const draftArtist = useMemo<ArtistProfile>(() => {
    const updatedSocials = socialUrl.trim()
      ? [
          {
            platform: artist.socialLinks[0]?.platform ?? 'Instagram',
            url: socialUrl.trim(),
          },
          ...artist.socialLinks.slice(1),
        ]
      : [];

    return {
      ...artist,
      bio: bio.trim(),
      socialLinks: updatedSocials,
      streamingUrl: streamingUrl.trim(),
      bookingEmail: bookingEmail.trim(),
      epkUrl: epkUrl.trim(),
      pressPhotoKitUrl: pressPhotoKitUrl.trim(),
      videoUrl: videoUrl.trim(),
    };
  }, [
    artist,
    bio,
    socialUrl,
    streamingUrl,
    bookingEmail,
    epkUrl,
    pressPhotoKitUrl,
    videoUrl,
  ]);

  const liveEval = useMemo(
    () => evaluateArtistTier(draftArtist, events, extraPartners),
    [draftArtist, events, extraPartners]
  );

  const bioWords = countWords(bio);
  const bioValid = bioWords >= 100 && bioWords <= 150;

  const pendingRequests = creditRequests.filter((r) => r.status === 'pending');

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEditProfile) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile(draftArtist);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleRequestPartnerCredit = async () => {
    if (!selectedPartner || !canEditProfile) return;
    setSubmittingCredit(true);
    setCreditSubmittedNotice(false);
    try {
      await onSubmitCreditRequest({
        type: creditType,
        partnerName: selectedPartner,
        projectTitle:
          projectTitle.trim() ||
          (creditType === 'photoshoot'
            ? 'Official Press Photoshoot'
            : 'Official Live / Music Video'),
      });
      setProjectTitle('');
      setCreditSubmittedNotice(true);
      window.setTimeout(() => setCreditSubmittedNotice(false), 3500);
    } finally {
      setSubmittingCredit(false);
    }
  };

  return (
    <section className="rounded-lg border border-zinc-800 bg-[#09090B] overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100">
            Brand Readiness Editor · {artist.stageName}
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Complete each milestone below to automatically unlock higher booking and press tiers
          </p>
        </div>
        <div className="flex items-center gap-3">
          <TierBadge tier={liveEval.currentTier} />
          <span className="font-mono text-xs tabular-nums text-zinc-400 whitespace-nowrap">
            {liveEval.overallProgressPercent}% Ready
          </span>
        </div>
      </div>

      <div className="space-y-6 p-5">
        {!canEditProfile && (
          <div className="rounded-md border border-zinc-800 bg-black px-4 py-3 text-xs text-zinc-400">
            Read-only preview — only the artist owner or Admin (Elmottis Nelson) can save edits to{' '}
            <span className="font-semibold text-zinc-200">{artist.stageName}</span>.
          </div>
        )}

        {/* Tier 1-3 Brand Profile Form */}
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Bio */}
            <div className="md:col-span-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="editor-bio"
                  className="text-xs font-semibold text-zinc-300"
                >
                  3rd-Person Artist Bio (100–150 words — Tier 1)
                </label>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    bioValid ? 'text-zinc-200' : 'text-red-500'
                  }`}
                >
                  {bioWords} / 100–150 words
                </span>
              </div>
              <textarea
                id="editor-bio"
                rows={3}
                disabled={!canEditProfile}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Write in 3rd person (e.g., 'Anchorage-based vocalist Nichole Lee blends...')"
                className="w-full rounded-md border border-zinc-800 bg-black p-3 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="editor-social"
                className="mb-1.5 block text-xs font-semibold text-zinc-300"
              >
                Primary Social Media URL (Tier 1)
              </label>
              <input
                id="editor-social"
                type="url"
                disabled={!canEditProfile}
                value={socialUrl}
                onChange={(e) => setSocialUrl(e.target.value)}
                placeholder="https://instagram.com/..."
                className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="editor-streaming"
                className="mb-1.5 block text-xs font-semibold text-zinc-300"
              >
                Direct Streaming Link — Spotify / Apple / YouTube (Tier 2)
              </label>
              <input
                id="editor-streaming"
                type="url"
                disabled={!canEditProfile}
                value={streamingUrl}
                onChange={(e) => setStreamingUrl(e.target.value)}
                placeholder="https://open.spotify.com/artist/..."
                className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="editor-booking"
                className="mb-1.5 block text-xs font-semibold text-zinc-300"
              >
                Dedicated Booking / Press Email (Tier 2)
              </label>
              <input
                id="editor-booking"
                type="email"
                disabled={!canEditProfile}
                value={bookingEmail}
                onChange={(e) => setBookingEmail(e.target.value)}
                placeholder="booking@yourbrand.com"
                className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="editor-epk"
                className="mb-1.5 block text-xs font-semibold text-zinc-300"
              >
                Live Electronic Press Kit (EPK) URL (Tier 3)
              </label>
              <input
                id="editor-epk"
                type="url"
                disabled={!canEditProfile}
                value={epkUrl}
                onChange={(e) => setEpkUrl(e.target.value)}
                placeholder="https://aktalk.net/epk/your-name"
                className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="editor-presskit"
                className="mb-1.5 block text-xs font-semibold text-zinc-300"
              >
                High-Res Press Photo Kit URL (Tier 3)
              </label>
              <input
                id="editor-presskit"
                type="url"
                disabled={!canEditProfile}
                value={pressPhotoKitUrl}
                onChange={(e) => setPressPhotoKitUrl(e.target.value)}
                placeholder="Google Drive or Dropbox downloadable press folder"
                className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="editor-video"
                className="mb-1.5 block text-xs font-semibold text-zinc-300"
              >
                Live Performance / Music Video Link (Tier 3)
              </label>
              <input
                id="editor-video"
                type="url"
                disabled={!canEditProfile}
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://youtube.com/watch?v=..."
                className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-4">
            {savedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                <CheckCircle2 className="h-4 w-4 text-red-500" />
                <span>Profile &amp; Tier Status Updated</span>
              </span>
            ) : (
              <span className="text-xs text-zinc-500">
                Changes update live tier readiness immediately upon save
              </span>
            )}

            <button
              type="submit"
              disabled={saving || !canEditProfile}
              className="inline-flex items-center gap-2 rounded-md bg-red-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Brand Profile'}</span>
            </button>
          </div>
        </form>

        {/* Tier 4 Registered Media Partner Verification Box */}
        <div className="rounded-md border border-amber-500/30 bg-black p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Tier 4: Request Registered Media Partner Credit</span>
            </div>
            {creditSubmittedNotice && (
              <span className="text-xs font-medium text-amber-400">
                Submitted for verification
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-zinc-400">
            Worked with a vetted AK Talk photographer or videographer? Select them below
            to submit your visual portfolio for Industry Certified verification.
          </p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              aria-label="Visual credit category"
              disabled={!canEditProfile}
              value={creditType}
              onChange={(e) =>
                setCreditType(e.target.value as VisualCreditType)
              }
              className="h-10 rounded-md border border-zinc-800 bg-[#09090B] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none disabled:opacity-60"
            >
              <option value="photoshoot">Photography</option>
              <option value="video">Video / Live Performance</option>
            </select>

            <select
              aria-label="Registered media partner"
              disabled={!canEditProfile}
              value={selectedPartner}
              onChange={(e) => setSelectedPartner(e.target.value)}
              className="h-10 rounded-md border border-zinc-800 bg-[#09090B] px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none disabled:opacity-60"
            >
              {filteredPartners.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.handle ? `${p.name} (${p.handle})` : p.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              disabled={!canEditProfile}
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="Project / shoot title (optional)"
              className="h-10 rounded-md border border-zinc-800 bg-[#09090B] px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none disabled:opacity-60"
            />

            <button
              type="button"
              disabled={submittingCredit || !canEditProfile}
              onClick={() => void handleRequestPartnerCredit()}
              className="h-10 rounded-md bg-amber-500 px-4 text-xs font-semibold text-black transition-colors hover:bg-amber-400 disabled:opacity-50 whitespace-nowrap"
            >
              {submittingCredit ? 'Submitting...' : 'Submit for Verification'}
            </button>
          </div>

          {/* Pending Partner Verification Requests Queue (1-Click Admin Approval) */}
          {pendingRequests.length > 0 && (
            <div className="border-t border-zinc-800 pt-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200">
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  Pending Partner Verification ({pendingRequests.length})
                </span>
              </div>
              <ul className="divide-y divide-zinc-800/80 rounded-md border border-zinc-800 bg-[#09090B]">
                {pendingRequests.map((req) => (
                  <li
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-100">
                        {req.partnerName}{' '}
                        <span className="font-normal text-zinc-500">·</span>{' '}
                        <span className="font-normal text-zinc-300">
                          {req.type === 'photoshoot'
                            ? 'Photography'
                            : 'Video / Live Performance'}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-zinc-400">
                        {req.projectTitle} · Awaiting admin approval
                      </p>
                    </div>
                    {isAdmin ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void onApproveCreditRequest(req)}
                          className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-amber-400 transition-colors whitespace-nowrap"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Verify (1-Click)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeclineCreditRequest(req.id)}
                          aria-label={`Decline ${req.partnerName} credit`}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-black px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:border-red-600 hover:text-red-400 transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Decline</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] font-medium text-amber-400 whitespace-nowrap">
                        Pending Admin Review
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default ArtistProfileEditor;
