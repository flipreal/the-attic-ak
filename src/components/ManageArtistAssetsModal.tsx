import { useEffect, useState, type FormEvent } from 'react';
import { Award, Camera, Film, Trash2, X } from 'lucide-react';
import {
  countWords,
  REGISTERED_VISUAL_PARTNERS,
} from '../lib/tierEvaluator';
import type {
  ArtistProfile,
  UpcomingEvent,
  VerifiedCredit,
  VisualCreditType,
} from '../types/attic';

interface ManageArtistAssetsModalProps {
  isOpen: boolean;
  initialMode: 'assets' | 'credits' | 'event';
  artist: ArtistProfile | null;
  canVerifyCredits: boolean;
  onClose: () => void;
  onSaveArtist: (updated: ArtistProfile) => void;
  onAddEvent: (event: Omit<UpcomingEvent, 'id'>) => void;
}

export function ManageArtistAssetsModal({
  isOpen,
  initialMode,
  artist,
  canVerifyCredits,
  onClose,
  onSaveArtist,
  onAddEvent,
}: ManageArtistAssetsModalProps) {
  const [mode, setMode] = useState<'assets' | 'credits' | 'event'>(initialMode);

  // Brand Asset Form State
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [socialUrl, setSocialUrl] = useState('');
  const [streamingUrl, setStreamingUrl] = useState('');
  const [bookingEmail, setBookingEmail] = useState('');
  const [epkUrl, setEpkUrl] = useState('');
  const [pressPhotoKitUrl, setPressPhotoKitUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');

  // Verified Credit State
  const [creditType, setCreditType] = useState<VisualCreditType>('photoshoot');
  const [partnerName, setPartnerName] = useState('Sarita Williams Photography');
  const [projectTitle, setProjectTitle] = useState('');
  const [creditDate, setCreditDate] = useState('2026-12-15');

  // Quick Show Date State
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('2027-02-22');
  const [eventTime, setEventTime] = useState('8:30 PM AKST');
  const [eventVenue, setEventVenue] = useState('');
  const [eventCity, setEventCity] = useState('Anchorage, AK');
  const [eventTicketUrl, setEventTicketUrl] = useState('');

  useEffect(() => {
    if (isOpen && artist) {
      setMode(initialMode);
      setBio(artist.bio);
      setAvatarUrl(artist.avatarUrl ?? '');
      setSocialUrl(artist.socialLinks[0]?.url ?? '');
      setStreamingUrl(artist.streamingUrl ?? '');
      setBookingEmail(artist.bookingEmail ?? '');
      setEpkUrl(artist.epkUrl ?? '');
      setPressPhotoKitUrl(artist.pressPhotoKitUrl ?? '');
      setVideoUrl(artist.videoUrl ?? '');
    }
  }, [isOpen, initialMode, artist]);

  if (!isOpen || !artist) return null;

  const bioWords = countWords(bio);
  const bioValid = bioWords >= 100 && bioWords <= 150;

  const availablePartners = REGISTERED_VISUAL_PARTNERS.filter((p) =>
    creditType === 'photoshoot' ? p.supportsPhotoshoot : p.supportsVideo
  );

  const handleCreditTypeChange = (nextType: VisualCreditType) => {
    setCreditType(nextType);
    const matching = REGISTERED_VISUAL_PARTNERS.filter((p) =>
      nextType === 'photoshoot' ? p.supportsPhotoshoot : p.supportsVideo
    );
    if (matching.length > 0) {
      setPartnerName(matching[0].name);
    }
  };

  const handleSaveAssets = (e: FormEvent) => {
    e.preventDefault();
    const updatedSocials = socialUrl.trim()
      ? [
          {
            platform: artist.socialLinks[0]?.platform ?? 'Instagram',
            url: socialUrl.trim(),
          },
          ...artist.socialLinks.slice(1),
        ]
      : [];

    onSaveArtist({
      ...artist,
      bio: bio.trim(),
      avatarUrl: avatarUrl.trim(),
      socialLinks: updatedSocials,
      streamingUrl: streamingUrl.trim(),
      bookingEmail: bookingEmail.trim(),
      epkUrl: epkUrl.trim(),
      pressPhotoKitUrl: pressPhotoKitUrl.trim(),
      videoUrl: videoUrl.trim(),
    });
    onClose();
  };

  const handleAddCredit = (e: FormEvent) => {
    e.preventDefault();
    if (!projectTitle.trim()) return;
    const newCredit: VerifiedCredit = {
      id: `cred-${Date.now()}`,
      type: creditType,
      partnerName,
      projectTitle: projectTitle.trim(),
      dateCompleted: creditDate,
      verified: true,
    };
    onSaveArtist({
      ...artist,
      verifiedCredits: [...artist.verifiedCredits, newCredit],
    });
    setProjectTitle('');
  };

  const handleDeleteCredit = (creditId: string) => {
    onSaveArtist({
      ...artist,
      verifiedCredits: artist.verifiedCredits.filter((c) => c.id !== creditId),
    });
  };

  const handleAddShow = (e: FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim() || !eventVenue.trim() || !eventDate.trim()) return;
    onAddEvent({
      artistId: artist.id,
      artistName: artist.stageName,
      title: eventTitle.trim(),
      date: eventDate.trim(),
      time: eventTime.trim(),
      venue: eventVenue.trim(),
      city: eventCity.trim(),
      ticketUrl: eventTicketUrl.trim(),
    });
    setEventTitle('');
    setEventVenue('');
    setEventTicketUrl('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="manage-assets-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-zinc-800 bg-[#09090B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <h2
              id="manage-assets-modal-title"
              className="font-display text-2xl font-bold tracking-wide text-zinc-100"
            >
              Level Up Brand Assets · {artist.stageName}
            </h2>
            <p className="text-xs text-zinc-400">
              Update Tier 1–4 materials, log verified partner credits, or add a live show date
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 border-b border-zinc-800 bg-black px-6 pt-2">
          {[
            { id: 'assets' as const, label: 'Brand & EPK Assets' },
            { id: 'credits' as const, label: 'Verified Visual Credits (Tier 4)' },
            { id: 'event' as const, label: 'Add Show Date (Tier 2)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`relative px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === tab.id
                  ? 'text-zinc-100'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {tab.label}
              {mode === tab.id && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-red-600" />
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-6">
          {mode === 'assets' && (
            <form onSubmit={handleSaveAssets} className="space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="artist-bio"
                    className="text-xs font-medium text-zinc-300"
                  >
                    3rd-Person Artist Bio (Tier 1: 100–150 words)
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
                  id="artist-bio"
                  rows={5}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-zinc-800 bg-black p-3 text-xs leading-relaxed text-zinc-100 focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="asset-photo"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Profile Photo URL (Tier 1)
                  </label>
                  <input
                    id="asset-photo"
                    type="text"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://... or /src/assets/..."
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="asset-social"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Primary Social Link (Tier 1)
                  </label>
                  <input
                    id="asset-social"
                    type="url"
                    value={socialUrl}
                    onChange={(e) => setSocialUrl(e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="asset-streaming"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Direct Streaming Link (Tier 2)
                  </label>
                  <input
                    id="asset-streaming"
                    type="url"
                    value={streamingUrl}
                    onChange={(e) => setStreamingUrl(e.target.value)}
                    placeholder="https://open.spotify.com/artist/..."
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="asset-booking"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Dedicated Booking Email (Tier 2)
                  </label>
                  <input
                    id="asset-booking"
                    type="email"
                    value={bookingEmail}
                    onChange={(e) => setBookingEmail(e.target.value)}
                    placeholder="booking@artistname.com"
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="asset-epk"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Live Electronic Press Kit URL (Tier 3)
                  </label>
                  <input
                    id="asset-epk"
                    type="url"
                    value={epkUrl}
                    onChange={(e) => setEpkUrl(e.target.value)}
                    placeholder="https://aktalk.net/epk/..."
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="asset-press-kit"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    High-Res Press Photo Kit URL (Tier 3)
                  </label>
                  <input
                    id="asset-press-kit"
                    type="url"
                    value={pressPhotoKitUrl}
                    onChange={(e) => setPressPhotoKitUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="asset-video"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Performance / Music Video Link (Tier 3)
                </label>
                <input
                  id="asset-video"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://youtube.com/watch?v=..."
                  className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-zinc-800 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-zinc-800 bg-black px-4 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors"
                >
                  Save Brand Assets
                </button>
              </div>
            </form>
          )}

          {mode === 'credits' && (
            <div className="space-y-6">
              {/* Existing Credits */}
              <div>
                <h3 className="text-xs font-semibold text-zinc-200">
                  Verified Partner Credits on File ({artist.verifiedCredits.length})
                </h3>
                {artist.verifiedCredits.length === 0 ? (
                  <p className="mt-2 text-xs text-zinc-500">
                    No verified photoshoot or video credits recorded yet. Tier 4 requires
                    both a verified photoshoot and a verified video/live performance by
                    registered AK Talk partners.
                  </p>
                ) : (
                  <ul className="mt-3 divide-y divide-zinc-800 rounded-md border border-zinc-800 bg-black">
                    {artist.verifiedCredits.map((credit) => (
                      <li
                        key={credit.id}
                        className="flex items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {credit.type === 'photoshoot' ? (
                            <Camera className="h-4 w-4 shrink-0 text-amber-400" />
                          ) : (
                            <Film className="h-4 w-4 shrink-0 text-amber-400" />
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-zinc-100">
                              {credit.partnerName}
                            </p>
                            <p className="truncate text-[11px] text-zinc-400">
                              {credit.projectTitle} ·{' '}
                              <span className="font-mono tabular-nums">
                                {credit.dateCompleted}
                              </span>
                            </p>
                          </div>
                        </div>
                        {canVerifyCredits && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCredit(credit.id)}
                            aria-label={`Remove credit ${credit.projectTitle}`}
                            className="rounded p-1.5 text-zinc-500 hover:bg-zinc-900 hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Add Credit Form (Admin Verified Only) */}
              {canVerifyCredits ? (
                <form
                  onSubmit={handleAddCredit}
                  className="space-y-4 border-t border-zinc-800 pt-5"
                >
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-amber-400" />
                    <h3 className="text-xs font-semibold text-amber-400">
                      Log New Registered Partner Credit
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="credit-type"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Credit Category
                      </label>
                      <select
                        id="credit-type"
                        value={creditType}
                        onChange={(e) =>
                          handleCreditTypeChange(e.target.value as VisualCreditType)
                        }
                        className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                      >
                        <option value="photoshoot">Verified Photoshoot</option>
                        <option value="video">Verified Video / Live Performance</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="credit-partner"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Registered AK Talk Partner
                      </label>
                      <select
                        id="credit-partner"
                        value={partnerName}
                        onChange={(e) => setPartnerName(e.target.value)}
                        className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                      >
                        {availablePartners.map((partner) => (
                          <option key={partner.id} value={partner.name}>
                            {partner.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="credit-project"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Deliverable / Project Title
                      </label>
                      <input
                        id="credit-project"
                        type="text"
                        required
                        value={projectTitle}
                        onChange={(e) => setProjectTitle(e.target.value)}
                        placeholder="e.g., Live Attic Cypher Visual"
                        className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="credit-date"
                        className="block text-xs font-medium text-zinc-300"
                      >
                        Completion Date
                      </label>
                      <input
                        id="credit-date"
                        type="date"
                        value={creditDate}
                        onChange={(e) => setCreditDate(e.target.value)}
                        className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 font-mono text-xs text-zinc-100 focus:border-amber-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="rounded-md border border-zinc-800 bg-black px-4 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-100"
                    >
                      Done
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-amber-500 px-5 py-2 text-xs font-semibold text-black hover:bg-amber-400 transition-colors"
                    >
                      Verify &amp; Attach Credit
                    </button>
                  </div>
                </form>
              ) : (
                <div className="border-t border-zinc-800 pt-5">
                  <p className="text-xs leading-relaxed text-zinc-400">
                    Tier 4 visual partner credits (Sarita Williams Photography, Real
                    Vizion, and vetted AK Talk partners) are verified exclusively by
                    Admin (Elmottis Nelson) to preserve certification integrity.
                  </p>
                </div>
              )}
            </div>
          )}

          {mode === 'event' && (
            <form onSubmit={handleAddShow} className="space-y-4">
              <p className="text-xs text-zinc-400">
                Submitting a confirmed show date for{' '}
                <span className="font-semibold text-zinc-200">
                  {artist.stageName}
                </span>{' '}
                adds it to the Upcoming Artist Events Calendar and immediately satisfies
                the Tier 2 live event requirement.
              </p>

              <div>
                <label
                  htmlFor="quick-event-title"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Show / Showcase Title
                </label>
                <input
                  id="quick-event-title"
                  type="text"
                  required
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  placeholder="e.g., The Attic Underground Session"
                  className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="quick-event-date"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Date
                  </label>
                  <input
                    id="quick-event-date"
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 font-mono text-xs text-zinc-100 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="quick-event-time"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Time
                  </label>
                  <input
                    id="quick-event-time"
                    type="text"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 focus:border-red-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="quick-event-venue"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    Venue
                  </label>
                  <input
                    id="quick-event-venue"
                    type="text"
                    required
                    value={eventVenue}
                    onChange={(e) => setEventVenue(e.target.value)}
                    placeholder="e.g., Williwaw Social"
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="quick-event-city"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    City
                  </label>
                  <input
                    id="quick-event-city"
                    type="text"
                    value={eventCity}
                    onChange={(e) => setEventCity(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 focus:border-red-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="quick-event-ticket"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Ticket URL
                </label>
                <input
                  id="quick-event-ticket"
                  type="url"
                  value={eventTicketUrl}
                  onChange={(e) => setEventTicketUrl(e.target.value)}
                  placeholder="https://aktalk.net/tickets/..."
                  className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-zinc-800 pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md border border-zinc-800 bg-black px-4 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors"
                >
                  Add Show Date
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
