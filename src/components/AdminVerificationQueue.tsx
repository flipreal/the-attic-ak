import { useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Check,
  ExternalLink,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { sanitizeExternalUrl } from '../lib/firestoreRepository';
import { evaluateArtistTier } from '../lib/tierEvaluator';
import type {
  ArtistProfile,
  PartnerCreditRequest,
  PartnerRecord,
  ProfileClaimRequest,
  RegisteredPartner,
  UpcomingEvent,
  VerifiedCredit,
} from '../types/attic';
import { ArtistAvatar } from './ArtistAvatar';

interface EmbeddedPendingCreditItem {
  kind: 'embedded';
  rowKey: string;
  artist: ArtistProfile;
  creditIndex: number;
  credit: VerifiedCredit;
}

interface SubcollectionCreditRequestItem {
  kind: 'request';
  rowKey: string;
  artist: ArtistProfile;
  request: PartnerCreditRequest;
}

type QueueCreditItem =
  | EmbeddedPendingCreditItem
  | SubcollectionCreditRequestItem;

interface AdminVerificationQueueProps {
  artists: ArtistProfile[];
  events: UpcomingEvent[];
  extraPartners: RegisteredPartner[];
  partners: PartnerRecord[];
  pendingCreditRequests: PartnerCreditRequest[];
  pendingClaimRequests: ProfileClaimRequest[];
  canManage: boolean;
  onApproveEmbeddedCredit: (artist: ArtistProfile, creditIndex: number) => Promise<void>;
  onRejectEmbeddedCredit: (artist: ArtistProfile, creditIndex: number) => Promise<void>;
  onApproveCreditRequest: (artist: ArtistProfile, request: PartnerCreditRequest) => Promise<void>;
  onDeclineCreditRequest: (artistId: string, requestId: string) => Promise<void>;
  onApproveClaim: (request: ProfileClaimRequest) => Promise<void>;
  onDeclineClaim: (requestId: string) => Promise<void>;
  onAddPartner: (input: {
    name: string;
    handle: string;
    specialty: PartnerRecord['specialty'];
  }) => Promise<void>;
  onTogglePartnerActive: (partner: PartnerRecord) => Promise<void>;
  onOpenArtistProfile: (artistId: string) => void;
}

export function AdminVerificationQueue({
  artists,
  events,
  extraPartners,
  partners,
  pendingCreditRequests,
  pendingClaimRequests,
  canManage,
  onApproveEmbeddedCredit,
  onRejectEmbeddedCredit,
  onApproveCreditRequest,
  onDeclineCreditRequest,
  onApproveClaim,
  onDeclineClaim,
  onAddPartner,
  onTogglePartnerActive,
  onOpenArtistProfile,
}: AdminVerificationQueueProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [newPartnerName, setNewPartnerName] = useState('');
  const [newPartnerHandle, setNewPartnerHandle] = useState('');
  const [newPartnerSpecialty, setNewPartnerSpecialty] =
    useState<PartnerRecord['specialty']>('Photography');
  const [addingPartner, setAddingPartner] = useState(false);

  // Merge both artist-submitted /creditRequests and any unverified credits on artist docs
  const pendingQueue = useMemo<QueueCreditItem[]>(() => {
    const items: QueueCreditItem[] = [];
    const artistMap = new Map(artists.map((a) => [a.id, a]));

    for (const req of pendingCreditRequests) {
      if (req.status !== 'pending') continue;
      const artist = artistMap.get(req.artistId);
      if (!artist) continue;
      items.push({
        kind: 'request',
        rowKey: `req-${req.artistId}-${req.id}`,
        artist,
        request: req,
      });
    }

    for (const artist of artists) {
      (artist.verifiedCredits || []).forEach((credit, idx) => {
        if (!credit.verified) {
          items.push({
            kind: 'embedded',
            rowKey: `emb-${artist.id}-${idx}`,
            artist,
            creditIndex: idx,
            credit,
          });
        }
      });
    }

    return items;
  }, [artists, pendingCreditRequests]);

  const handleApproveItem = async (item: QueueCreditItem) => {
    if (!canManage) return;
    setBusyKey(item.rowKey);
    try {
      if (item.kind === 'request') {
        await onApproveCreditRequest(item.artist, item.request);
      } else {
        await onApproveEmbeddedCredit(item.artist, item.creditIndex);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleRejectItem = async (item: QueueCreditItem) => {
    if (!canManage) return;
    setBusyKey(item.rowKey);
    try {
      if (item.kind === 'request') {
        await onDeclineCreditRequest(item.artist.id, item.request.id);
      } else {
        await onRejectEmbeddedCredit(item.artist, item.creditIndex);
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handlePartnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage || !newPartnerName.trim()) return;
    setAddingPartner(true);
    try {
      await onAddPartner({
        name: newPartnerName.trim(),
        handle: newPartnerHandle.trim(),
        specialty: newPartnerSpecialty,
      });
      setNewPartnerName('');
      setNewPartnerHandle('');
    } finally {
      setAddingPartner(false);
    }
  };

  const handleTogglePartner = async (partner: PartnerRecord) => {
    if (!canManage) return;
    setBusyKey(`partner-${partner.id}`);
    try {
      await onTogglePartnerActive(partner);
    } finally {
      setBusyKey(null);
    }
  };

  const handleClaimAction = async (
    req: ProfileClaimRequest,
    action: 'approve' | 'decline'
  ) => {
    if (!canManage) return;
    const key = `claim-${req.id}`;
    setBusyKey(key);
    try {
      if (action === 'approve') {
        await onApproveClaim(req);
      } else {
        await onDeclineClaim(req.id);
      }
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6 text-xs text-zinc-200">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-[#09090B] px-5 py-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-white">
            Admin Verification Queue
          </h1>
          <p className="mt-0.5 text-xs text-zinc-400">
            Verify Tier 4 partner media credits, approve artist profile claims, and manage vetted AK Talk photographers &amp; videographers
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
          <div className="rounded-md border border-amber-500/35 bg-amber-950/20 px-3 py-1.5 text-amber-300">
            {pendingQueue.length} Tier 4 Pending
          </div>
          <div className="rounded-md border border-zinc-800 bg-black px-3 py-1.5 text-zinc-300">
            {pendingClaimRequests.length} Claims Pending
          </div>
          <div className="rounded-md border border-zinc-800 bg-black px-3 py-1.5 text-zinc-300">
            {partners.filter((p) => p.active).length} Active Partners
          </div>
        </div>
      </div>

      {/* Pending Artist Profile Claim Requests (if any) */}
      {pendingClaimRequests.length > 0 && (
        <section className="rounded-lg border border-amber-500/40 bg-[#09090B] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
            <h2 className="font-display text-xl font-bold tracking-wide text-amber-300 flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-amber-400" />
              <span>Pending Artist Profile Ownership Claims</span>
            </h2>
            <span className="text-[11px] text-zinc-400">
              1-click verified ownership transfer
            </span>
          </div>
          <div className="space-y-2.5">
            {pendingClaimRequests.map((req) => {
              const isBusy = busyKey === `claim-${req.id}`;
              return (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-800 bg-black px-4 py-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-zinc-200">
                      <span className="font-mono text-white">
                        {req.requesterEmail || req.requesterId}
                      </span>{' '}
                      requested ownership of{' '}
                      <button
                        type="button"
                        onClick={() => onOpenArtistProfile(req.artistId)}
                        className="font-semibold text-amber-300 underline-offset-4 hover:underline"
                      >
                        {req.artistName}
                      </button>
                    </p>
                    <p className="font-mono text-[11px] text-zinc-500">
                      Requester UID: {req.requesterId}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!canManage || isBusy}
                      onClick={() => void handleClaimAction(req, 'decline')}
                      className="rounded-md border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-red-600 hover:text-red-300 disabled:opacity-50"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={!canManage || isBusy}
                      onClick={() => void handleClaimAction(req, 'approve')}
                      className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-amber-400 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isBusy ? 'Linking...' : 'Approve & Link'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main 12-Col Grid: Tier 4 Queue (7 cols) + Registered Media Partners (5 cols) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left 7 Cols: Pending Tier 4 Credit Approvals */}
        <section className="space-y-4 rounded-lg border border-zinc-800 bg-[#09090B] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-white">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                <span>Tier 4 Media Credit Verification Queue</span>
              </h2>
              <p className="mt-0.5 text-zinc-400">
                Approve artist photo &amp; video credits from registered partners to unlock Tier 4 Industry Certified status
              </p>
            </div>
            <span className="rounded-md border border-amber-500/35 bg-amber-950/25 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-amber-300">
              {pendingQueue.length} Pending
            </span>
          </div>

          {pendingQueue.length === 0 ? (
            <div className="space-y-2 rounded-md border border-dashed border-zinc-800 bg-black/50 py-12 text-center">
              <Award className="mx-auto h-8 w-8 text-amber-400" />
              <p className="text-sm font-semibold text-white">All caught up</p>
              <p className="mx-auto max-w-sm text-xs text-zinc-400">
                No pending Tier 4 photographer or videographer credit requests right now. New submissions from artist profiles appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingQueue.map((item) => {
                const evaluation = evaluateArtistTier(
                  item.artist,
                  events,
                  extraPartners
                );
                const isBusy = busyKey === item.rowKey;
                const creditTypeLabel =
                  item.kind === 'request'
                    ? item.request.type === 'video'
                      ? 'Video / Live Performance'
                      : 'Photography'
                    : item.credit.type === 'video'
                    ? 'Video / Live Performance'
                    : 'Photography';
                const partnerName =
                  item.kind === 'request'
                    ? item.request.partnerName
                    : item.credit.partnerName;
                const projectTitle =
                  item.kind === 'request'
                    ? item.request.projectTitle
                    : item.credit.projectTitle;

                const safePhotoKit = sanitizeExternalUrl(
                  item.artist.pressPhotoKitUrl
                );
                const safeVideo = sanitizeExternalUrl(item.artist.videoUrl);
                const safeEpk = sanitizeExternalUrl(item.artist.epkUrl);

                return (
                  <div
                    key={item.rowKey}
                    className="flex flex-col justify-between gap-4 rounded-md border border-zinc-800 bg-black p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenArtistProfile(item.artist.id)}
                        className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md"
                      >
                        <ArtistAvatar
                          src={item.artist.avatarUrl}
                          name={item.artist.stageName}
                          size="md"
                          isGold={evaluation.currentTier === 4}
                        />
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenArtistProfile(item.artist.id)}
                            className="text-sm font-bold text-white hover:text-red-400 transition-colors"
                          >
                            {item.artist.stageName}
                          </button>
                          <span className="rounded border border-zinc-800 bg-zinc-900 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                            Tier {evaluation.currentTier}
                          </span>
                        </div>

                        <p className="text-zinc-300">
                          Requested{' '}
                          <span className="font-semibold text-amber-300">
                            {creditTypeLabel}
                          </span>{' '}
                          credit with{' '}
                          <span className="font-bold text-white">
                            {partnerName}
                          </span>
                        </p>

                        {projectTitle && (
                          <p className="text-[11px] text-zinc-500">
                            Project: {projectTitle}
                          </p>
                        )}

                        {/* Safe Portfolio Proof Links */}
                        {(safePhotoKit || safeVideo || safeEpk) && (
                          <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
                            {safePhotoKit && (
                              <a
                                href={safePhotoKit}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline"
                              >
                                <span>Press Photo Kit</span>
                                <ExternalLink className="h-3 w-3 text-red-500" />
                              </a>
                            )}
                            {safeVideo && (
                              <a
                                href={safeVideo}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline"
                              >
                                <span>Video Link</span>
                                <ExternalLink className="h-3 w-3 text-red-500" />
                              </a>
                            )}
                            {safeEpk && (
                              <a
                                href={safeEpk}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline"
                              >
                                <span>EPK</span>
                                <ExternalLink className="h-3 w-3 text-red-500" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 1-Click Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={!canManage || isBusy}
                        onClick={() => void handleRejectItem(item)}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-300 transition-colors hover:border-red-600 hover:bg-red-950/60 hover:text-red-300 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                      <button
                        type="button"
                        disabled={!canManage || isBusy}
                        onClick={() => void handleApproveItem(item)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3.5 py-2 text-xs font-bold text-black transition-colors hover:bg-amber-400 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{isBusy ? 'Saving...' : 'Approve Tier 4'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 5 Cols: Registered Media Partners Roster */}
        <section className="space-y-4 rounded-lg border border-zinc-800 bg-[#09090B] p-5 lg:col-span-5">
          <div className="border-b border-zinc-800 pb-3">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-white">
              <ShieldCheck className="h-4 w-4 text-red-500" />
              <span>Registered Media Partners</span>
            </h2>
            <p className="mt-0.5 text-zinc-400">
              Vetted photographers &amp; videographers eligible for Tier 4 credits
            </p>
          </div>

          {/* Add Partner Mini-Form */}
          <form
            onSubmit={handlePartnerSubmit}
            className="space-y-2.5 rounded-md border border-zinc-800 bg-black p-4"
          >
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
              + Register New Media Partner
            </p>
            <input
              type="text"
              required
              maxLength={80}
              placeholder="Business / Creator Name (e.g., YS Production)"
              value={newPartnerName}
              onChange={(e) => setNewPartnerName(e.target.value)}
              className="h-9 w-full rounded-md border border-zinc-800 bg-[#09090B] px-3 text-xs text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={60}
                placeholder="@handle (optional)"
                value={newPartnerHandle}
                onChange={(e) => setNewPartnerHandle(e.target.value)}
                className="h-9 w-full rounded-md border border-zinc-800 bg-[#09090B] px-3 text-xs text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
              <select
                value={newPartnerSpecialty}
                onChange={(e) =>
                  setNewPartnerSpecialty(
                    e.target.value as PartnerRecord['specialty']
                  )
                }
                className="h-9 w-full rounded-md border border-zinc-800 bg-[#09090B] px-2.5 text-xs text-white focus:border-red-600 focus:outline-none"
              >
                <option value="Photography">Photography</option>
                <option value="Video / Live Performance">
                  Video / Live Performance
                </option>
                <option value="Both">Photo &amp; Video</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={!canManage || addingPartner}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-red-600 py-2 text-xs font-bold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {addingPartner ? 'Adding...' : 'Add to Registered Partners'}
              </span>
            </button>
          </form>

          {/* Active & Paused Partners List */}
          <div className="space-y-2">
            {partners.length === 0 ? (
              <p className="py-4 text-center text-xs text-zinc-500">
                No registered partners loaded yet. Add your first photographer or videographer above.
              </p>
            ) : (
              partners.map((partner) => {
                const isToggling = busyKey === `partner-${partner.id}`;
                return (
                  <div
                    key={partner.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-zinc-800 bg-black p-3"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 truncate font-bold text-white">
                        <UserCheck className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span className="truncate">{partner.name}</span>
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                        {partner.specialty}
                        {partner.handle ? ` · ${partner.handle}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canManage || isToggling}
                      onClick={() => void handleTogglePartner(partner)}
                      className={`rounded border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 shrink-0 ${
                        partner.active
                          ? 'border-amber-500/40 bg-amber-950/25 text-amber-300 hover:border-amber-400'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300'
                      }`}
                    >
                      {partner.active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default AdminVerificationQueue;
