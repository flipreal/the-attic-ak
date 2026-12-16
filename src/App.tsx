import { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { Database, LogIn, RotateCcw } from 'lucide-react';
import { AddEventModal } from './components/AddEventModal';
import { AdminArtistImporter } from './components/AdminArtistImporter';
import { AdminVerificationQueue } from './components/AdminVerificationQueue';
import {
  ArtistLeaderboard,
  type RankedArtistRow,
} from './components/ArtistLeaderboard';
import { ArtistOnboardingModal } from './components/ArtistOnboardingModal';
import { ArtistProfileEditor } from './components/ArtistProfileEditor';
import { ArtistProfilePage } from './components/ArtistProfilePage';
import { BrandCoachView } from './components/BrandCoachView';
import { DirectoryView } from './components/DirectoryView';
import { HeaderNav } from './components/HeaderNav';
import { KpiStrip } from './components/KpiStrip';
import { ManageArtistAssetsModal } from './components/ManageArtistAssetsModal';
import { RegisterArtistModal } from './components/RegisterArtistModal';
import { TierInspector } from './components/TierInspector';
import { UpcomingEventsSection } from './components/UpcomingEventsSection';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  googleProvider,
} from './firebase';
import {
  AKTALK_CATALOG_ARTISTS,
  SEED_ARTISTS,
  SEED_EVENTS,
} from './data/seedData';
import {
  atticStore,
  getHitCooldownKey,
  isHitWithinCooldown,
  type HitCooldownMap,
} from './lib/atticStore';
import {
  firestoreRepository,
  mapDirectoryProfileToArtist,
} from './lib/firestoreRepository';
import { evaluateArtistTier } from './lib/tierEvaluator';
import type {
  AKTalkDirectoryProfile,
  ActiveTab,
  ArtistProfile,
  PartnerCreditRequest,
  PartnerRecord,
  ProfileClaimRequest,
  RegisteredPartner,
  UpcomingEvent,
  VisualCreditType,
} from './types/attic';

const DEFAULT_LOCAL_PARTNERS: PartnerRecord[] = [
  {
    id: 'sarita-williams',
    name: 'Sarita Williams Photography',
    handle: '@sarita_williams_photography',
    specialty: 'Photography',
    city: 'Anchorage, AK',
    active: true,
  },
  {
    id: 'real-vizion',
    name: 'Real Vizion',
    handle: '@realvizion',
    specialty: 'Video / Live Performance',
    city: 'Anchorage, AK',
    active: true,
  },
];

function partnerRecordsToRegistered(records: PartnerRecord[]): RegisteredPartner[] {
  return records
    .filter((p) => p.active)
    .map((p) => ({
      id: p.id,
      name: p.name,
      handle: p.handle || undefined,
      specialty:
        p.specialty === 'Photography'
          ? 'Photography'
          : p.specialty === 'Video / Live Performance'
          ? 'Videography'
          : 'Photo & Video',
      supportsPhotoshoot:
        p.specialty === 'Photography' || p.specialty === 'Both',
      supportsVideo:
        p.specialty === 'Video / Live Performance' || p.specialty === 'Both',
      city: p.city || 'Anchorage, AK',
      tagline: p.handle
        ? `Verified AK Talk partner · ${p.handle}`
        : 'Registered AK Talk visual media partner.',
    }));
}

export default function App() {
  // Firebase Auth Readiness Gate
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerifiedRefresh, setEmailVerifiedRefresh] = useState(false);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  // Local preview state (used when signed out)
  const [localArtists, setLocalArtists] = useState<ArtistProfile[]>(() =>
    atticStore.loadArtists()
  );
  const [localEvents, setLocalEvents] = useState<UpcomingEvent[]>(() =>
    atticStore.loadEvents()
  );

  // Live Firestore state (used when authenticated)
  const [liveArtists, setLiveArtists] = useState<ArtistProfile[]>([]);
  const [liveEvents, setLiveEvents] = useState<UpcomingEvent[]>([]);
  const [livePartnerRecords, setLivePartnerRecords] = useState<PartnerRecord[]>([]);
  const [localPartnerRecords, setLocalPartnerRecords] = useState<PartnerRecord[]>(
    DEFAULT_LOCAL_PARTNERS
  );
  const [liveCreditRequests, setLiveCreditRequests] = useState<
    PartnerCreditRequest[]
  >([]);
  const [allLivePendingCreditRequests, setAllLivePendingCreditRequests] =
    useState<PartnerCreditRequest[]>([]);
  const [localCreditRequests, setLocalCreditRequests] = useState<
    PartnerCreditRequest[]
  >([]);
  const [claimRequests, setClaimRequests] = useState<ProfileClaimRequest[]>([]);
  const [directoryProfiles, setDirectoryProfiles] = useState<
    AKTalkDirectoryProfile[]
  >([]);
  const [firestoreLoaded, setFirestoreLoaded] = useState(false);
  const [seedingBusy, setSeedingBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [openedArtist, setOpenedArtist] = useState<ArtistProfile | null>(null);
  const [profileReturnTab, setProfileReturnTab] =
    useState<ActiveTab>('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArtistId, setSelectedArtistId] = useState<string>(
    () => atticStore.loadArtists()[0]?.id ?? ''
  );

  // Hit-counter bump animation & 24-hour anti-spam cooldown state
  const [hitCooldowns, setHitCooldowns] = useState<HitCooldownMap>(() =>
    atticStore.loadHitCooldowns()
  );
  const [recentlyBumpedId, setRecentlyBumpedId] = useState<string | null>(null);
  const [lastHitBumpAt, setLastHitBumpAt] = useState<number>(0);
  const bumpTimerRef = useRef<number | null>(null);
  const pendingHitIdsRef = useRef<Set<string>>(new Set());

  // Modals
  const [isAddEventOpen, setIsAddEventOpen] = useState(false);
  const [isRegisterArtistOpen, setIsRegisterArtistOpen] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [manageAssetsState, setManageAssetsState] = useState<{
    open: boolean;
    mode: 'assets' | 'credits' | 'event';
  }>({ open: false, mode: 'assets' });

  const isLiveMode = Boolean(authReady && user);
  const userEmailVerified = Boolean(user?.emailVerified || emailVerifiedRefresh);
  const isVerifiedLiveUser = Boolean(isLiveMode && userEmailVerified);
  const isAdmin = Boolean(
    user &&
      userEmailVerified &&
      (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL || hasAdminDoc)
  );

  const artists = isLiveMode ? liveArtists : localArtists;
  const baseEvents = isLiveMode ? liveEvents : localEvents;

  // Merge top-level /events with any embedded upcomingEvents on AKTalk_MBB artist docs
  const events = useMemo(() => {
    const seen = new Set(baseEvents.map((e) => e.id));
    const merged: UpcomingEvent[] = [...baseEvents];
    for (const artist of artists) {
      for (const evt of artist.embeddedEvents ?? []) {
        if (!seen.has(evt.id)) {
          seen.add(evt.id);
          merged.push(evt);
        }
      }
    }
    return merged;
  }, [baseEvents, artists]);

  // Throw fatal Firestore errors into ErrorBoundary
  if (fatalError) {
    throw fatalError;
  }

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setEmailVerifiedRefresh(Boolean(nextUser?.emailVerified));
      setAuthReady(true);
      if (!nextUser) {
        setHasAdminDoc(false);
        setFirestoreLoaded(false);
      }
    });
    return unsubscribe;
  }, []);

  // Check optional /admins/{uid} record for authenticated users
  const uid = user?.uid ?? null;
  const userEmail = user?.email?.toLowerCase() ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    if (userEmail === BOOTSTRAPPED_ADMIN_EMAIL && userEmailVerified) {
      setHasAdminDoc(true);
      return;
    }
    let cancelled = false;
    firestoreRepository
      .checkIsAdminRecord(uid)
      .then((exists) => {
        if (!cancelled) setHasAdminDoc(exists);
      })
      .catch(() => {
        if (!cancelled) setHasAdminDoc(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, userEmail, userEmailVerified]);

  // Attach bounded live Firestore listeners strictly when authReady && uid
  useEffect(() => {
    if (!authReady || !uid) return;

    let artistsReady = false;
    let eventsReady = false;

    const markLoaded = () => {
      if (artistsReady && eventsReady) {
        setFirestoreLoaded(true);
      }
    };

    const unsubArtists = firestoreRepository.subscribeArtists(
      isAdmin,
      (docs) => {
        setLiveArtists(docs);
        artistsReady = true;
        markLoaded();
      },
      (err) => setFatalError(err)
    );

    const unsubEvents = firestoreRepository.subscribeEvents(
      (docs) => {
        setLiveEvents(docs);
        eventsReady = true;
        markLoaded();
      },
      (err) => setFatalError(err)
    );

    const unsubClaims = firestoreRepository.subscribeClaimRequests(
      uid,
      isAdmin,
      (reqs) => setClaimRequests(reqs),
      () => setClaimRequests([])
    );

    const unsubPartners = firestoreRepository.subscribeVerifiedPartners(
      isAdmin,
      (loaded) => setLivePartnerRecords(loaded),
      () => setLivePartnerRecords([])
    );

    const unsubAllCreditReqs = isAdmin
      ? firestoreRepository.subscribeAllPendingCreditRequests(
          (reqs) => setAllLivePendingCreditRequests(reqs),
          () => setAllLivePendingCreditRequests([])
        )
      : () => {
          setAllLivePendingCreditRequests([]);
        };

    const unsubDirectoryProfiles = isAdmin
      ? firestoreRepository.subscribeDirectoryProfiles(
          (profiles) => setDirectoryProfiles(profiles),
          () => setDirectoryProfiles([])
        )
      : () => {
          setDirectoryProfiles([]);
        };

    return () => {
      unsubArtists();
      unsubEvents();
      unsubClaims();
      unsubPartners();
      unsubAllCreditReqs();
      unsubDirectoryProfiles();
    };
  }, [authReady, uid, isAdmin]);

  const partnerRecords = isLiveMode ? livePartnerRecords : localPartnerRecords;
  const extraPartners = useMemo(
    () => partnerRecordsToRegistered(partnerRecords),
    [partnerRecords]
  );

  // Persist local preview edits when signed out
  useEffect(() => {
    atticStore.saveArtists(localArtists);
  }, [localArtists]);

  useEffect(() => {
    atticStore.saveEvents(localEvents);
  }, [localEvents]);

  useEffect(() => {
    atticStore.saveHitCooldowns(hitCooldowns);
  }, [hitCooldowns]);

  useEffect(() => {
    return () => {
      if (bumpTimerRef.current !== null) {
        window.clearTimeout(bumpTimerRef.current);
      }
    };
  }, []);

  // Auto-dismiss transient feedback banner
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [notice]);

  // Compute full ranked leaderboard with live 4-Tier evaluation
  const rankedRows = useMemo<RankedArtistRow[]>(() => {
    const sorted = [...artists].sort((a, b) => b.hits - a.hits);
    return sorted.map((artist, index) => ({
      artist,
      rank: index + 1,
      evaluation: evaluateArtistTier(artist, events, extraPartners),
    }));
  }, [artists, events, extraPartners]);

  // Global live search filtering across artists, genres, credits, and venues
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredRows = useMemo(() => {
    if (!normalizedQuery) return rankedRows;
    return rankedRows.filter(({ artist, evaluation }) => {
      const matchesArtist =
        artist.stageName.toLowerCase().includes(normalizedQuery) ||
        (artist.handle?.toLowerCase().includes(normalizedQuery) ?? false) ||
        (artist.source?.toLowerCase().includes(normalizedQuery) ?? false) ||
        artist.genre.toLowerCase().includes(normalizedQuery) ||
        artist.hometown.toLowerCase().includes(normalizedQuery) ||
        evaluation.currentTierName.toLowerCase().includes(normalizedQuery) ||
        artist.verifiedCredits.some((c) =>
          c.partnerName.toLowerCase().includes(normalizedQuery)
        );
      const matchesEventVenue = events.some(
        (evt) =>
          evt.artistId === artist.id &&
          (evt.venue.toLowerCase().includes(normalizedQuery) ||
            evt.title.toLowerCase().includes(normalizedQuery))
      );
      return matchesArtist || matchesEventVenue;
    });
  }, [rankedRows, events, normalizedQuery]);

  const filteredEvents = useMemo(() => {
    if (!normalizedQuery) return events;
    return events.filter(
      (evt) =>
        evt.title.toLowerCase().includes(normalizedQuery) ||
        evt.artistName.toLowerCase().includes(normalizedQuery) ||
        evt.venue.toLowerCase().includes(normalizedQuery) ||
        evt.city.toLowerCase().includes(normalizedQuery)
    );
  }, [events, normalizedQuery]);

  // Platform KPIs
  const totalHits = useMemo(
    () => artists.reduce((sum, a) => sum + a.hits, 0),
    [artists]
  );
  const tier4Count = useMemo(
    () => rankedRows.filter((r) => r.evaluation.currentTier === 4).length,
    [rankedRows]
  );

  const cooldownScope = isLiveMode && uid ? uid : 'local';

  const countedArtistIds = useMemo(() => {
    const set = new Set<string>();
    const now = Date.now();
    for (const artist of artists) {
      if (isHitWithinCooldown(hitCooldowns, cooldownScope, artist.id, now)) {
        set.add(artist.id);
      }
    }
    return set;
  }, [artists, hitCooldowns, cooldownScope]);

  // Selected artist + evaluation for right-hand inspector
  const selectedRow = useMemo(
    () =>
      rankedRows.find((r) => r.artist.id === selectedArtistId) ??
      rankedRows[0] ??
      null,
    [rankedRows, selectedArtistId]
  );

  // Active full-page artist profile (live-synced from rankedRows with openedArtist fallback)
  const profileViewRow = useMemo(() => {
    if (!openedArtist) return null;
    const liveMatch = rankedRows.find((r) => r.artist.id === openedArtist.id);
    if (liveMatch) return liveMatch;
    return {
      artist: openedArtist,
      rank: rankedRows.length + 1,
      evaluation: evaluateArtistTier(openedArtist, events, extraPartners),
    };
  }, [rankedRows, openedArtist, events, extraPartners]);

  const selectedArtistResolvedId = selectedRow?.artist.id ?? null;

  // Subscribe to pending Tier 4 partner credit requests for the selected artist
  useEffect(() => {
    if (!authReady || !uid || !selectedArtistResolvedId) {
      setLiveCreditRequests([]);
      return;
    }
    const unsub = firestoreRepository.subscribeCreditRequests(
      selectedArtistResolvedId,
      uid,
      isAdmin,
      (reqs) => setLiveCreditRequests(reqs),
      () => setLiveCreditRequests([])
    );
    return unsub;
  }, [authReady, uid, isAdmin, selectedArtistResolvedId]);

  const activeCreditRequests = useMemo(() => {
    if (isLiveMode) return liveCreditRequests;
    if (!selectedArtistResolvedId) return [];
    return localCreditRequests.filter(
      (r) => r.artistId === selectedArtistResolvedId
    );
  }, [isLiveMode, liveCreditRequests, localCreditRequests, selectedArtistResolvedId]);

  const canEditSelectedArtist = Boolean(
    selectedRow &&
      (!isLiveMode ||
        isAdmin ||
        (uid && selectedRow.artist.ownerId === uid))
  );

  const handleSubmitCreditRequest = async (input: {
    type: VisualCreditType;
    partnerName: string;
    projectTitle: string;
  }) => {
    const artist = selectedRow?.artist;
    if (!artist) return;

    if (isLiveMode && uid) {
      if (!isVerifiedLiveUser) {
        setNotice('Verify your account email before submitting partner credit requests.');
        return;
      }
      try {
        await firestoreRepository.submitPartnerCreditRequest(
          artist.id,
          uid,
          input
        );
        setNotice(
          `Submitted ${input.partnerName} credit request for ${artist.stageName}.`
        );
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalCreditRequests((prev) => [
      ...prev,
      {
        id: `req-${Date.now()}`,
        artistId: artist.id,
        requesterId: 'local-preview',
        type: input.type,
        partnerName: input.partnerName,
        projectTitle: input.projectTitle,
        status: 'pending',
      },
    ]);
    setNotice(
      `Submitted ${input.partnerName} credit request for ${artist.stageName}.`
    );
  };

  const handleApproveCreditRequest = async (request: PartnerCreditRequest) => {
    const artist = selectedRow?.artist;
    if (!artist) return;

    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        await firestoreRepository.approvePartnerCreditRequest(artist, request);
        setNotice(
          `Verified ${request.partnerName} credit for ${artist.stageName}.`
        );
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalArtists((prev) =>
      prev.map((a) =>
        a.id === artist.id
          ? {
              ...a,
              verifiedCredits: [
                ...a.verifiedCredits,
                {
                  id: `cred-${Date.now()}`,
                  type: request.type,
                  partnerName: request.partnerName,
                  projectTitle: request.projectTitle,
                  dateCompleted: new Date().toISOString().slice(0, 10),
                  verified: true,
                },
              ],
            }
          : a
      )
    );
    setLocalCreditRequests((prev) =>
      prev.map((r) => (r.id === request.id ? { ...r, status: 'approved' } : r))
    );
    setNotice(`Verified ${request.partnerName} credit for ${artist.stageName}.`);
  };

  const handleDeclineCreditRequest = async (requestId: string) => {
    const artist = selectedRow?.artist;
    if (!artist) return;

    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        await firestoreRepository.declinePartnerCreditRequest(
          artist.id,
          requestId
        );
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalCreditRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'declined' } : r))
    );
  };

  // Google Sign-In / Sign-Out
  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setNotice(`Connected to live Firestore (${FIREBASE_PROJECT_ID}).`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setNotice(`Sign-in error: ${msg}`);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setNotice('Signed out. Viewing local preview roster.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    const activeUser = auth.currentUser;
    if (!activeUser) return;
    setAuthBusy(true);
    try {
      await activeUser.reload();
      await activeUser.getIdToken(true);
      const verified = Boolean(auth.currentUser?.emailVerified);
      setEmailVerifiedRefresh(verified);
      if (verified) {
        setNotice('Email verified! Full live Firestore editing is now unlocked.');
      } else {
        setNotice('Email still pending verification — please click the link in your inbox.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerificationEmail = async () => {
    const activeUser = auth.currentUser;
    if (!activeUser) return;
    setAuthBusy(true);
    try {
      await sendEmailVerification(activeUser);
      setNotice(`Verification link re-sent to ${activeUser.email ?? 'your email'}.`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Could not send email.';
      setNotice(`Verification error: ${msg}`);
    } finally {
      setAuthBusy(false);
    }
  };

  const unclaimedArtists = useMemo(
    () => artists.filter((a) => !a.claimed),
    [artists]
  );

  const myClaimedArtist = useMemo(() => {
    if (!uid) return null;
    return artists.find((a) => a.ownerId === uid && a.claimed) ?? null;
  }, [artists, uid]);

  const pendingClaimRequests = useMemo(
    () => claimRequests.filter((r) => r.status === 'pending'),
    [claimRequests]
  );

  const handleClaimArtist = async (
    artist: ArtistProfile,
    claimer: User
  ): Promise<{ artistId: string; status: 'claimed' | 'pending' }> => {
    const claimerIsAdmin = Boolean(
      claimer.emailVerified &&
        (claimer.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL || hasAdminDoc)
    );
    const result = await firestoreRepository.claimOrRequestArtistProfile(
      artist,
      {
        uid: claimer.uid,
        email: claimer.email,
        emailVerified: claimer.emailVerified,
      },
      claimerIsAdmin
    );
    return { artistId: artist.id, status: result.status };
  };

  const handleCreateSelfSignup = async (
    newArtist: Omit<ArtistProfile, 'id'>,
    creator: User
  ): Promise<string> => {
    const creatorIsAdmin = Boolean(
      creator.emailVerified &&
        (creator.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL || hasAdminDoc)
    );
    const createdId = await firestoreRepository.createArtist(
      newArtist,
      creator.uid,
      creatorIsAdmin
    );
    setOpenedArtist({
      ...newArtist,
      id: createdId,
      ownerId: creator.uid,
      claimed: true,
      visibility: 'public',
    });
    return createdId;
  };

  const handleApproveClaim = async (req: ProfileClaimRequest) => {
    if (!isAdmin) return;
    try {
      const targetArtist = liveArtists.find((a) => a.id === req.artistId);
      await firestoreRepository.approveClaimRequest(req, targetArtist);
      setNotice(
        `Approved claim: linked ${req.requesterEmail || req.requesterId} as owner of ${req.artistName}.`
      );
    } catch (error) {
      setFatalError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const handleDeclineClaim = async (requestId: string) => {
    if (!isAdmin) return;
    try {
      await firestoreRepository.declineClaimRequest(requestId);
      setNotice('Declined profile claim request.');
    } catch (error) {
      setFatalError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  const handleApproveEmbeddedCredit = async (
    artist: ArtistProfile,
    creditIndex: number
  ) => {
    const updatedCredits = [...(artist.verifiedCredits || [])];
    if (!updatedCredits[creditIndex]) return;
    updatedCredits[creditIndex] = {
      ...updatedCredits[creditIndex],
      verified: true,
    };

    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        await firestoreRepository.updateArtistVerifiedCredits(
          artist.id,
          updatedCredits
        );
        setNotice(
          `Approved Tier 4 credit (${updatedCredits[creditIndex].partnerName}) for ${artist.stageName}.`
        );
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalArtists((prev) =>
      prev.map((a) =>
        a.id === artist.id ? { ...a, verifiedCredits: updatedCredits } : a
      )
    );
    setNotice(
      `Approved Tier 4 credit (${updatedCredits[creditIndex].partnerName}) for ${artist.stageName}.`
    );
  };

  const handleRejectEmbeddedCredit = async (
    artist: ArtistProfile,
    creditIndex: number
  ) => {
    const updatedCredits = (artist.verifiedCredits || []).filter(
      (_, idx) => idx !== creditIndex
    );

    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        await firestoreRepository.updateArtistVerifiedCredits(
          artist.id,
          updatedCredits
        );
        setNotice(`Removed unverified credit request for ${artist.stageName}.`);
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalArtists((prev) =>
      prev.map((a) =>
        a.id === artist.id ? { ...a, verifiedCredits: updatedCredits } : a
      )
    );
    setNotice(`Removed unverified credit request for ${artist.stageName}.`);
  };

  const handleApproveQueueCreditRequest = async (
    artist: ArtistProfile,
    request: PartnerCreditRequest
  ) => {
    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        await firestoreRepository.approvePartnerCreditRequest(artist, request);
        setNotice(
          `Verified ${request.partnerName} credit for ${artist.stageName}.`
        );
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalArtists((prev) =>
      prev.map((a) =>
        a.id === artist.id
          ? {
              ...a,
              verifiedCredits: [
                ...a.verifiedCredits,
                {
                  id: `cred-${Date.now()}`,
                  type: request.type,
                  partnerName: request.partnerName,
                  projectTitle: request.projectTitle,
                  dateCompleted: new Date().toISOString().slice(0, 10),
                  verified: true,
                },
              ],
            }
          : a
      )
    );
    setLocalCreditRequests((prev) =>
      prev.map((r) => (r.id === request.id ? { ...r, status: 'approved' } : r))
    );
    setNotice(`Verified ${request.partnerName} credit for ${artist.stageName}.`);
  };

  const handleDeclineQueueCreditRequest = async (
    artistId: string,
    requestId: string
  ) => {
    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        await firestoreRepository.declinePartnerCreditRequest(
          artistId,
          requestId
        );
        setNotice('Declined partner credit request.');
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalCreditRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'declined' } : r))
    );
    setNotice('Declined partner credit request.');
  };

  const handleAddPartner = async (input: {
    name: string;
    handle: string;
    specialty: PartnerRecord['specialty'];
  }) => {
    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        await firestoreRepository.addVerifiedPartner(input);
        setNotice(`Registered ${input.name} as an approved AK Talk media partner.`);
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalPartnerRecords((prev) => [
      ...prev,
      {
        id: `partner-${Date.now()}`,
        name: input.name,
        handle: input.handle,
        specialty: input.specialty,
        city: 'Anchorage, AK',
        active: true,
      },
    ]);
    setNotice(`Registered ${input.name} in local preview partners.`);
  };

  const handleTogglePartnerActive = async (partner: PartnerRecord) => {
    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        await firestoreRepository.toggleVerifiedPartnerActive(
          partner.id,
          !partner.active
        );
        setNotice(
          `${partner.name} is now ${!partner.active ? 'Active' : 'Paused'}.`
        );
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalPartnerRecords((prev) =>
      prev.map((p) =>
        p.id === partner.id ? { ...p, active: !p.active } : p
      )
    );
  };

  const handleImportDirectoryProfile = async (
    entry: AKTalkDirectoryProfile
  ) => {
    const label = entry.businessOrStageName || entry.name || entry.id;
    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        const res = await firestoreRepository.importDirectoryProfile(entry, uid);
        setNotice(
          res.status === 'imported'
            ? `Imported ${label} from AKTalk.net directory into The Attic.`
            : `${label} is already synced in The Attic.`
        );
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    const mapped = mapDirectoryProfileToArtist(entry);
    setLocalArtists((prev) => {
      if (prev.some((a) => a.id === entry.id)) return prev;
      return [...prev, { ...mapped, id: entry.id }];
    });
    setNotice(`Imported ${label} into local preview roster.`);
  };

  const handleBatchImportDirectoryProfiles = async (
    entries: AKTalkDirectoryProfile[]
  ) => {
    if (entries.length === 0) return;
    if (isLiveMode && uid) {
      if (!isAdmin) return;
      try {
        let importedCount = 0;
        for (const entry of entries) {
          const res = await firestoreRepository.importDirectoryProfile(entry, uid);
          if (res.status === 'imported') importedCount += 1;
        }
        setNotice(
          importedCount > 0
            ? `Imported ${importedCount} new artist${importedCount === 1 ? '' : 's'} from AKTalk.net directory.`
            : 'All selected AKTalk.net directory entries are already synced.'
        );
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalArtists((prev) => {
      const existingIds = new Set(prev.map((a) => a.id));
      const additions = entries
        .filter((e) => !existingIds.has(e.id))
        .map((e) => ({ ...mapDirectoryProfileToArtist(e), id: e.id }));
      return [...prev, ...additions];
    });
    setNotice(`Imported ${entries.length} artists into local preview roster.`);
  };

  const allPendingCreditRequests = isLiveMode
    ? allLivePendingCreditRequests
    : localCreditRequests.filter((r) => r.status === 'pending');

  const unverifiedEmbeddedCreditCount = useMemo(
    () =>
      artists.reduce(
        (sum, a) =>
          sum + (a.verifiedCredits || []).filter((c) => !c.verified).length,
        0
      ),
    [artists]
  );

  const pendingAdminCount =
    allPendingCreditRequests.length +
    unverifiedEmbeddedCreditCount +
    pendingClaimRequests.length;

  const missingLiveCatalogArtists = useMemo(() => {
    if (!isLiveMode) return [];
    const existingIds = new Set(liveArtists.map((a) => a.id));
    return AKTALK_CATALOG_ARTISTS.filter((a) => !existingIds.has(a.id));
  }, [isLiveMode, liveArtists]);

  // Explicit one-click Admin seeding into Firestore
  const handleSeedFirestore = async () => {
    if (!uid || !isAdmin) return;
    setSeedingBusy(true);
    try {
      await firestoreRepository.seedStarterRoster(uid);
      setNotice(
        `Starter roster (${SEED_ARTISTS.length} artists, ${SEED_EVENTS.length} events, & verified partners) published to Firestore.`
      );
    } catch (error) {
      setFatalError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setSeedingBusy(false);
    }
  };

  const handleSyncAkTalkCatalog = async () => {
    if (!uid || !isAdmin || missingLiveCatalogArtists.length === 0) return;
    setSeedingBusy(true);
    try {
      const missingIds = missingLiveCatalogArtists.map((a) => a.id);
      await firestoreRepository.syncAkTalkCatalogRoster(uid, missingIds);
      setSelectedArtistId(missingIds[missingIds.length - 1]);
      setNotice(
        `Synced ${missingLiveCatalogArtists.map((a) => a.stageName).join(', ')} to live Firestore.`
      );
    } catch (error) {
      setFatalError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setSeedingBusy(false);
    }
  };

  const handleSeedVerifiedPartners = async () => {
    if (!isLiveMode || !isAdmin) return;
    try {
      await firestoreRepository.seedVerifiedPartners();
      setNotice(
        'Synced Sarita Williams Photography (@sarita_williams_photography) and Real Vizion (@realvizion) to verified_partners.'
      );
    } catch (error) {
      setFatalError(error instanceof Error ? error : new Error(String(error)));
    }
  };

  // Anti-spam hit counter: max 1 counted hit per viewer per artist every 24 hours.
  // Clicking again always selects the artist for inspection without adding spam hits.
  const handleViewProfile = async (artistId: string) => {
    setSelectedArtistId(artistId);

    const cooldownKey = getHitCooldownKey(cooldownScope, artistId);
    if (
      isHitWithinCooldown(hitCooldowns, cooldownScope, artistId) ||
      pendingHitIdsRef.current.has(cooldownKey)
    ) {
      return;
    }

    pendingHitIdsRef.current.add(cooldownKey);

    const triggerBumpVisual = () => {
      setRecentlyBumpedId(artistId);
      setLastHitBumpAt(Date.now());
      if (bumpTimerRef.current !== null) {
        window.clearTimeout(bumpTimerRef.current);
      }
      bumpTimerRef.current = window.setTimeout(() => {
        setRecentlyBumpedId(null);
      }, 650);
    };

    try {
      if (isLiveMode && uid) {
        if (!isVerifiedLiveUser) {
          return;
        }
        const target = liveArtists.find((a) => a.id === artistId);
        if (target?.isLegacyDoc) {
          if (isAdmin) {
            await firestoreRepository.updateArtistAssets(target, true, uid);
            setNotice(
              `Normalized ${target.stageName} into live Firestore schema. Click View Profile again to count your hit.`
            );
          }
          return;
        }
        const result = await firestoreRepository.incrementArtistHit(
          artistId,
          uid
        );
        setHitCooldowns((prev) => ({
          ...prev,
          [cooldownKey]: result.lastHitAtMs,
        }));
        if (result.counted) {
          triggerBumpVisual();
        }
        return;
      }

      const now = Date.now();
      setHitCooldowns((prev) => ({
        ...prev,
        [cooldownKey]: now,
      }));
      setLocalArtists((prev) =>
        prev.map((artist) =>
          artist.id === artistId ? { ...artist, hits: artist.hits + 1 } : artist
        )
      );
      triggerBumpVisual();
    } catch (error) {
      setFatalError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      pendingHitIdsRef.current.delete(cooldownKey);
    }
  };

  const handleTabChange = (nextTab: ActiveTab) => {
    setOpenedArtist(null);
    setActiveTab(nextTab);
  };

  // Helper that opens the full profile page AND increments the Firestore hit counter
  // via the rules-compliant 24-hour anti-spam atomic batch (hits + hitReceipts/{uid})
  const openFullArtistProfile = async (
    artist: ArtistProfile,
    fromTab?: ActiveTab
  ) => {
    setOpenedArtist(artist);
    setSelectedArtistId(artist.id);
    setProfileReturnTab(fromTab ?? activeTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await handleViewProfile(artist.id);
  };

  const handleOpenArtistProfile = (artistId: string, fromTab?: ActiveTab) => {
    const found = artists.find((a) => a.id === artistId) ?? null;
    if (found) {
      void openFullArtistProfile(found, fromTab);
      return;
    }
    setSelectedArtistId(artistId);
    setProfileReturnTab(fromTab ?? activeTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenEventModalForArtist = (artistId: string) => {
    setSelectedArtistId(artistId);
    setIsAddEventOpen(true);
  };

  const handleAddEvent = async (newEvent: Omit<UpcomingEvent, 'id'>) => {
    if (isLiveMode && uid) {
      if (!isVerifiedLiveUser) {
        setNotice('Please verify your email address before publishing live show dates.');
        return;
      }
      const targetArtist = artists.find((a) => a.id === newEvent.artistId);
      if (!isAdmin && targetArtist?.ownerId !== uid) {
        setNotice(
          'Only the artist owner or Admin (Elmottis Nelson) can publish show dates for this artist.'
        );
        return;
      }
      try {
        await firestoreRepository.createEvent(newEvent, uid);
        setNotice(`Event "${newEvent.title}" saved to Firestore.`);
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    const created: UpcomingEvent = {
      ...newEvent,
      id: `evt-${Date.now()}`,
    };
    setLocalEvents((prev) => [...prev, created]);
  };

  const handleSaveArtist = async (updated: ArtistProfile) => {
    if (isLiveMode && uid) {
      if (!isVerifiedLiveUser) {
        setNotice('Please verify your email address before saving profile updates.');
        return;
      }
      if (!isAdmin && updated.ownerId !== uid) {
        setNotice(
          'Only the artist owner or Admin (Elmottis Nelson) can modify these brand assets.'
        );
        return;
      }
      try {
        await firestoreRepository.updateArtistAssets(updated, isAdmin, uid);
        setNotice(`Updated brand assets for ${updated.stageName} in Firestore.`);
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    setLocalArtists((prev) =>
      prev.map((a) => (a.id === updated.id ? updated : a))
    );
  };

  const handleRegisterArtist = async (newArtist: Omit<ArtistProfile, 'id'>) => {
    if (isLiveMode && uid) {
      if (!isVerifiedLiveUser) {
        setNotice('Please verify your email address before registering a new artist.');
        return;
      }
      try {
        const createdId = await firestoreRepository.createArtist(
          newArtist,
          uid,
          isAdmin
        );
        setSelectedArtistId(createdId);
        setNotice(`Registered ${newArtist.stageName} to live Firestore.`);
      } catch (error) {
        setFatalError(error instanceof Error ? error : new Error(String(error)));
      }
      return;
    }

    const id = `artist-${Date.now()}`;
    const created: ArtistProfile = { ...newArtist, id };
    setLocalArtists((prev) => [...prev, created]);
    setSelectedArtistId(id);
  };

  const handleResetDemo = () => {
    const { artists: seedA, events: seedE } = atticStore.resetToSeed();
    setLocalArtists(seedA);
    setLocalEvents(seedE);
    setHitCooldowns({});
    setSelectedArtistId(seedA[0]?.id ?? '');
    setSearchQuery('');
  };

  return (
    <div className="min-h-screen bg-black text-zinc-100 flex flex-col">
      <HeaderNav
        activeTab={activeTab}
        onTabChange={handleTabChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        counts={{
          artists: artists.length,
          events: events.length,
          pendingAdmin: pendingAdminCount,
        }}
        authUser={
          user ? { displayName: user.displayName, email: user.email } : null
        }
        isAdmin={isAdmin}
        showAdminTab={!isLiveMode || isAdmin}
        authBusy={authBusy}
        hasClaimedProfile={Boolean(myClaimedArtist)}
        onOpenArtistPortal={() => setIsOnboardingOpen(true)}
        onOpenMyProfile={() => {
          if (myClaimedArtist) {
            void openFullArtistProfile(myClaimedArtist, activeTab);
          }
        }}
        onSignOut={() => void handleSignOut()}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Auth / Live Sync Banner (hidden on full-screen artist profile) */}
        {!profileViewRow && authReady && !user && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#09090B] px-5 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <Database className="h-4 w-4 shrink-0 text-red-500" />
              <p className="text-xs text-zinc-300">
                Previewing local roster · Sign in with Google to sync live with
                Firebase project{' '}
                <span className="font-mono text-zinc-100">
                  {FIREBASE_PROJECT_ID}
                </span>
                .
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsOnboardingOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Artist Sign Up / Claim</span>
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-3.5 py-1.5 text-xs font-semibold text-zinc-100 hover:border-zinc-500 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Admin Google Login</span>
              </button>
            </div>
          </div>
        )}

        {/* Email Verification Reminder Banner for Email/Password Accounts */}
        {isLiveMode && user && !userEmailVerified && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-[#09090B] px-5 py-3 text-xs">
            <p className="text-amber-200">
              Verify <span className="font-mono text-white">{user.email}</span> to
              unlock live profile creation, claiming, hit counting, and event edits.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleRefreshVerification()}
                className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                I&apos;ve Verified
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleResendVerificationEmail()}
                className="rounded-md border border-zinc-700 bg-black px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-500 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                Resend Link
              </button>
            </div>
          </div>
        )}

        {/* Inline Feedback Notice */}
        {notice && (
          <div className="flex items-center justify-between gap-3 rounded-lg border border-zinc-700 bg-[#09090B] px-5 py-3 text-xs text-zinc-200">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-zinc-500 hover:text-zinc-200"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Empty Live Firestore Starter Seed Prompt (Admin explicit action) */}
        {!profileViewRow &&
          isLiveMode &&
          firestoreLoaded &&
          liveArtists.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-500/40 bg-[#09090B] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Connected to Live Firestore ({FIREBASE_PROJECT_ID})
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Your live <span className="font-mono text-zinc-300">artists</span>{' '}
                  collection is currently empty. Register your first artist or load
                  the {SEED_ARTISTS.length} starter artists and {SEED_EVENTS.length} upcoming events in one click.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {isAdmin && (
                  <button
                    type="button"
                    disabled={seedingBusy}
                    onClick={() => void handleSeedFirestore()}
                    className="rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-black hover:bg-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    {seedingBusy
                      ? 'Seeding Roster...'
                      : 'Seed Starter Roster to Firestore'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsRegisterArtistOpen(true)}
                  className="rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors whitespace-nowrap"
                >
                  + Register First Artist
                </button>
              </div>
            </div>
          )}

        {/* Admin 1-Click Sync for missing AK Talk catalog artists */}
        {!profileViewRow &&
          isLiveMode &&
          firestoreLoaded &&
          isAdmin &&
          liveArtists.length > 0 &&
          missingLiveCatalogArtists.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-[#09090B] px-5 py-3">
              <p className="text-xs text-zinc-300">
                Ready to import{' '}
                <span className="font-semibold text-zinc-100">
                  {missingLiveCatalogArtists.map((a) => a.stageName).join(', ')}
                </span>{' '}
                (<span className="font-mono text-zinc-400">AK Talk Catalog</span>) into
                live Firestore.
              </p>
              <button
                type="button"
                disabled={seedingBusy}
                onClick={() => void handleSyncAkTalkCatalog()}
                className="rounded-md border border-zinc-700 bg-black px-3.5 py-1.5 text-xs font-semibold text-zinc-100 hover:border-amber-500 hover:text-amber-400 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {seedingBusy
                  ? 'Syncing...'
                  : `Sync ${
                      missingLiveCatalogArtists.length === 1
                        ? missingLiveCatalogArtists[0].stageName
                        : `${missingLiveCatalogArtists.length} AK Talk Artists`
                    } to Firestore`}
              </button>
            </div>
          )}

        {/* Admin 1-Click Approval Queue for Artist Profile Claim Requests */}
        {!profileViewRow &&
          isLiveMode &&
          isAdmin &&
          pendingClaimRequests.length > 0 && (
            <div className="space-y-2.5 rounded-lg border border-amber-500/40 bg-[#09090B] px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-amber-300">
                  Pending Artist Profile Claim Requests ({pendingClaimRequests.length})
                </p>
                <span className="text-[11px] text-zinc-500">
                  Admin verification prevents unauthorized profile takeovers
                </span>
              </div>
              <div className="space-y-2">
                {pendingClaimRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-800 bg-black px-3.5 py-2.5 text-xs"
                  >
                    <p className="text-zinc-300">
                      <span className="font-mono text-zinc-100">
                        {req.requesterEmail || req.requesterId}
                      </span>{' '}
                      requested to claim{' '}
                      <span className="font-semibold text-white">
                        {req.artistName}
                      </span>
                    </p>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleApproveClaim(req)}
                        className="rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-black hover:bg-amber-400 transition-colors whitespace-nowrap"
                      >
                        Approve &amp; Link
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeclineClaim(req.id)}
                        className="rounded-md border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-400 hover:border-zinc-500 hover:text-zinc-200 transition-colors whitespace-nowrap"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        {profileViewRow ? (
          <ArtistProfilePage
            artist={profileViewRow.artist}
            evaluation={profileViewRow.evaluation}
            events={events}
            extraPartners={extraPartners}
            creditRequests={activeCreditRequests}
            isHitCounted={countedArtistIds.has(profileViewRow.artist.id)}
            returnTab={profileReturnTab}
            canEditProfile={
              !isLiveMode ||
              isAdmin ||
              Boolean(uid && profileViewRow.artist.ownerId === uid)
            }
            isAdmin={!isLiveMode || isAdmin}
            onBack={() => setOpenedArtist(null)}
            onRecordProfileVisit={(artistId) => void handleViewProfile(artistId)}
            onOpenEventModal={handleOpenEventModalForArtist}
            onOpenManageAssets={(mode) =>
              setManageAssetsState({ open: true, mode })
            }
            onSaveProfile={handleSaveArtist}
            onSubmitCreditRequest={handleSubmitCreditRequest}
            onApproveCreditRequest={handleApproveCreditRequest}
            onDeclineCreditRequest={handleDeclineCreditRequest}
          />
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <>
                {/* Top 4 KPI Cards */}
                <KpiStrip
                  totalHits={totalHits}
                  activeArtists={artists.length}
                  upcomingEvents={events.length}
                  tier4Count={tier4Count}
                  lastHitBumpAt={lastHitBumpAt}
                />

                {/* Main 2-Column Workspace: 7 cols Leaderboard + 5 cols 4-Tier Inspector */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
                  <div className="lg:col-span-7">
                    <ArtistLeaderboard
                      rows={filteredRows}
                      selectedArtistId={selectedRow?.artist.id ?? ''}
                      recentlyBumpedId={recentlyBumpedId}
                      countedArtistIds={countedArtistIds}
                      onViewProfile={(id) => void handleViewProfile(id)}
                      onOpenFullProfile={(id) =>
                        handleOpenArtistProfile(id, 'dashboard')
                      }
                      onOpenAddArtist={() => setIsRegisterArtistOpen(true)}
                      searchQuery={searchQuery}
                    />
                  </div>

                  <div className="lg:col-span-5">
                    <TierInspector
                      artist={selectedRow?.artist ?? null}
                      evaluation={selectedRow?.evaluation ?? null}
                      onOpenManageAssets={(mode) =>
                        setManageAssetsState({ open: true, mode })
                      }
                      onOpenFullProfile={(id) =>
                        handleOpenArtistProfile(id, 'dashboard')
                      }
                    />
                  </div>
                </div>

                {/* Brand Readiness Editor for Selected Artist */}
                {selectedRow && (
                  <ArtistProfileEditor
                    artist={selectedRow.artist}
                    events={events}
                    extraPartners={extraPartners}
                    creditRequests={activeCreditRequests}
                    canEditProfile={canEditSelectedArtist}
                    isAdmin={!isLiveMode || isAdmin}
                    onSaveProfile={handleSaveArtist}
                    onSubmitCreditRequest={handleSubmitCreditRequest}
                    onApproveCreditRequest={handleApproveCreditRequest}
                    onDeclineCreditRequest={handleDeclineCreditRequest}
                  />
                )}

                {/* Bottom Section: Upcoming Artist Events Calendar */}
                <UpcomingEventsSection
                  events={filteredEvents}
                  onOpenAddEvent={() => setIsAddEventOpen(true)}
                  onSelectArtist={(artistId) =>
                    handleOpenArtistProfile(artistId, 'dashboard')
                  }
                  searchQuery={searchQuery}
                />
              </>
            )}

            {activeTab === 'directory' && (
              <DirectoryView
                rows={filteredRows}
                onViewAndInspect={(artistId) =>
                  handleOpenArtistProfile(artistId, 'directory')
                }
                onOpenAddArtist={() => setIsRegisterArtistOpen(true)}
                searchQuery={searchQuery}
              />
            )}

            {activeTab === 'events' && (
              <UpcomingEventsSection
                events={filteredEvents}
                onOpenAddEvent={() => setIsAddEventOpen(true)}
                onSelectArtist={(artistId) =>
                  handleOpenArtistProfile(artistId, 'events')
                }
                searchQuery={searchQuery}
              />
            )}

            {activeTab === 'coach' && (
              <div className="space-y-6">
                <BrandCoachView
                  rows={filteredRows}
                  extraPartners={extraPartners}
                  canSeedPartners={isLiveMode && isAdmin}
                  onSeedPartners={handleSeedVerifiedPartners}
                  onInspectArtist={(artistId) =>
                    handleOpenArtistProfile(artistId, 'coach')
                  }
                />
                {selectedRow && (
                  <ArtistProfileEditor
                    artist={selectedRow.artist}
                    events={events}
                    extraPartners={extraPartners}
                    creditRequests={activeCreditRequests}
                    canEditProfile={canEditSelectedArtist}
                    isAdmin={!isLiveMode || isAdmin}
                    onSaveProfile={handleSaveArtist}
                    onSubmitCreditRequest={handleSubmitCreditRequest}
                    onApproveCreditRequest={handleApproveCreditRequest}
                    onDeclineCreditRequest={handleDeclineCreditRequest}
                  />
                )}
              </div>
            )}

            {activeTab === 'admin' && (
              <div className="space-y-6">
                <AdminVerificationQueue
                  artists={artists}
                  events={events}
                  extraPartners={extraPartners}
                  partners={partnerRecords}
                  pendingCreditRequests={allPendingCreditRequests}
                  pendingClaimRequests={pendingClaimRequests}
                  canManage={!isLiveMode || isAdmin}
                  onApproveEmbeddedCredit={handleApproveEmbeddedCredit}
                  onRejectEmbeddedCredit={handleRejectEmbeddedCredit}
                  onApproveCreditRequest={handleApproveQueueCreditRequest}
                  onDeclineCreditRequest={handleDeclineQueueCreditRequest}
                  onApproveClaim={handleApproveClaim}
                  onDeclineClaim={handleDeclineClaim}
                  onAddPartner={handleAddPartner}
                  onTogglePartnerActive={handleTogglePartnerActive}
                  onOpenArtistProfile={(artistId) =>
                    handleOpenArtistProfile(artistId, 'admin')
                  }
                />

                <AdminArtistImporter
                  existingArtists={artists}
                  directoryProfiles={directoryProfiles}
                  isLiveMode={isLiveMode}
                  canManage={!isLiveMode || isAdmin}
                  onImportSingle={handleImportDirectoryProfile}
                  onBatchImport={handleBatchImportDirectoryProfiles}
                />
              </div>
            )}
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mt-10 border-t border-zinc-900 bg-black">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-5 text-xs text-zinc-500 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-zinc-300">
              The Attic — Rhythm &amp; Flows
            </span>
            <span aria-hidden="true">·</span>
            <span>AK Talk Ecosystem</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-zinc-400">
              {FIREBASE_PROJECT_ID}
            </span>
          </div>
          {!isLiveMode && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-200 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Preview Roster</span>
            </button>
          )}
        </div>
      </footer>

      {/* Modals */}
      <AddEventModal
        isOpen={isAddEventOpen}
        artists={artists}
        defaultArtistId={selectedRow?.artist.id}
        onClose={() => setIsAddEventOpen(false)}
        onSubmit={(evt) => void handleAddEvent(evt)}
      />

      <ManageArtistAssetsModal
        isOpen={manageAssetsState.open}
        initialMode={manageAssetsState.mode}
        artist={selectedRow?.artist ?? null}
        canVerifyCredits={!isLiveMode || isAdmin}
        onClose={() => setManageAssetsState((prev) => ({ ...prev, open: false }))}
        onSaveArtist={(updated) => void handleSaveArtist(updated)}
        onAddEvent={(evt) => void handleAddEvent(evt)}
      />

      <RegisterArtistModal
        isOpen={isRegisterArtistOpen}
        onClose={() => setIsRegisterArtistOpen(false)}
        onRegister={(newArtist) => void handleRegisterArtist(newArtist)}
      />

      <ArtistOnboardingModal
        isOpen={isOnboardingOpen}
        initialUser={user}
        unclaimedArtists={unclaimedArtists}
        onClose={() => setIsOnboardingOpen(false)}
        onClaimArtist={handleClaimArtist}
        onCreateSelfSignup={handleCreateSelfSignup}
        onSuccess={(artistId, status) => {
          handleOpenArtistProfile(artistId, 'directory');
          if (status === 'created') {
            setNotice('Welcome to The Attic! Your new artist profile is now live.');
          } else if (status === 'claimed') {
            setNotice('Artist profile linked to your account. You can now edit your EPK and add live dates.');
          } else {
            setNotice(
              'Claim request submitted to Admin (Elmottis Nelson) for 1-click verification.'
            );
          }
        }}
      />
    </div>
  );
}
