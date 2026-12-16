import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  AKTALK_CATALOG_ARTISTS,
  AKTALK_CATALOG_EVENTS,
  SEED_ARTISTS,
  SEED_EVENTS,
} from '../data/seedData';
import {
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AKTalkDirectoryProfile,
  ArtistProfile,
  PartnerCreditRequest,
  PartnerRecord,
  ProfileClaimRequest,
  RegisteredPartner,
  SocialLink,
  UpcomingEvent,
  VerifiedCredit,
  VisualCreditType,
} from '../types/attic';

const ARTISTS_COLLECTION = 'artists';
const EVENTS_COLLECTION = 'events';
const META_COLLECTION = 'meta';
const PARTNERS_COLLECTION = 'verified_partners';
const DIRECTORY_PROFILES_COLLECTION = 'directory_profiles';
const CLAIM_REQUESTS_COLLECTION = 'claimRequests';
const CREDIT_REQUESTS_SUBCOLLECTION = 'creditRequests';
const SEED_SENTINEL_ID = 'seed_status';
const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

function clampString(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function normalizeDate(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (DATE_REGEX.test(trimmed)) return trimmed;
  return new Date().toISOString().slice(0, 10);
}

const SAFE_RELATIVE_PATH_REGEX = /^\/[a-zA-Z0-9_./-]+$/;
const SAFE_ID_STRIP_REGEX = /[^a-zA-Z0-9_-]+/g;

export function sanitizeExternalUrl(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.slice(0, 500);
  }
  // Reject dangerous URI schemes (javascript:, data:, vbscript:, etc.)
  if (trimmed.includes(':')) return '';
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) {
    return `https://${trimmed}`.slice(0, 500);
  }
  return '';
}

export function sanitizeAvatarUrl(value: string | undefined): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return '';
  if (SAFE_RELATIVE_PATH_REGEX.test(trimmed)) {
    return trimmed.slice(0, 500);
  }
  return sanitizeExternalUrl(trimmed);
}

function sanitizeIdFragment(value: string | undefined, fallback: string): string {
  const cleaned = (value ?? '').trim().replace(SAFE_ID_STRIP_REGEX, '-').slice(0, 64);
  return cleaned || fallback;
}

function sanitizeSocialLinks(links: SocialLink[]): SocialLink[] {
  return links
    .map((l) => ({
      platform: clampString(l.platform, 40) as SocialLink['platform'],
      url: sanitizeExternalUrl(l.url),
    }))
    .filter((l) => Boolean(l.url && l.platform))
    .slice(0, 5);
}

function sanitizeVerifiedCredits(credits: VerifiedCredit[]): VerifiedCredit[] {
  return credits.slice(0, 20).map((c, idx) => {
    const cleanAssetUrl = sanitizeExternalUrl(c.assetUrl);
    return {
      id: sanitizeIdFragment(c.id, `cred-${Date.now()}-${idx}`),
      type: c.type === 'video' ? 'video' : 'photoshoot',
      partnerName: clampString(c.partnerName, 80) || 'Registered Partner',
      projectTitle: clampString(c.projectTitle, 120) || 'Verified Visual Asset',
      dateCompleted: normalizeDate(c.dateCompleted),
      verified: Boolean(c.verified),
      ...(cleanAssetUrl ? { assetUrl: cleanAssetUrl } : {}),
    };
  });
}

export function inferSocialPlatform(url: string): SocialLink['platform'] {
  const lower = url.toLowerCase();
  if (lower.includes('instagram.com')) return 'Instagram';
  if (lower.includes('facebook.com')) return 'Facebook';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'YouTube';
  if (lower.includes('tiktok.com')) return 'TikTok';
  if (lower.includes('twitter.com') || lower.includes('x.com')) return 'X';
  return 'Website';
}

function normalizeCreditType(rawType: unknown): VisualCreditType {
  const lower = String(rawType ?? '').toLowerCase();
  if (lower === 'video' || lower.includes('video') || lower.includes('performance')) {
    return 'video';
  }
  return 'photoshoot';
}

function normalizeIncomingCredits(raw: unknown): VerifiedCredit[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 20).map((item, index) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const type = normalizeCreditType(rec.type);
    return {
      id: clampString(typeof rec.id === 'string' ? rec.id : '', 64) || `cred-import-${index + 1}`,
      type,
      partnerName: clampString(typeof rec.partnerName === 'string' ? rec.partnerName : '', 80),
      projectTitle:
        clampString(typeof rec.projectTitle === 'string' ? rec.projectTitle : '', 120) ||
        (type === 'photoshoot'
          ? 'Verified Partner Photography'
          : 'Verified Video / Live Performance'),
      dateCompleted: normalizeDate(
        typeof rec.dateCompleted === 'string' ? rec.dateCompleted : undefined
      ),
      verified: Boolean(rec.verified),
      ...(typeof rec.assetUrl === 'string' && rec.assetUrl.trim()
        ? { assetUrl: clampString(rec.assetUrl, 500) }
        : {}),
    };
  });
}

function normalizeEmbeddedEvents(
  raw: unknown,
  artistId: string,
  artistName: string
): UpcomingEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const rec = item as Record<string, unknown>;
      return {
        id:
          clampString(typeof rec.id === 'string' ? rec.id : '', 64) ||
          `emb-${artistId}-${idx + 1}`,
        artistId,
        artistName,
        title: clampString(typeof rec.title === 'string' ? rec.title : '', 120) || 'Live Showcase',
        date: normalizeDate(typeof rec.date === 'string' ? rec.date : undefined),
        time: clampString(typeof rec.time === 'string' ? rec.time : '', 40) || '8:00 PM AKST',
        venue: clampString(typeof rec.venue === 'string' ? rec.venue : '', 120) || 'TBD Venue',
        city: clampString(typeof rec.city === 'string' ? rec.city : '', 80) || 'Anchorage, AK',
        ticketUrl: clampString(typeof rec.ticketUrl === 'string' ? rec.ticketUrl : '', 500),
      };
    });
}

function buildArtistDocPayload(
  artist: Omit<ArtistProfile, 'id'>,
  ownerId: string,
  options: {
    allowVerifiedCredits: boolean;
    initialHits?: number;
    claimed?: boolean;
    allowCustomSource?: boolean;
  }
) {
  const handle = clampString(artist.handle, 60);
  const rawSource = clampString(artist.source, 60);
  const source = options.allowCustomSource
    ? rawSource
    : rawSource === 'TheAttic_SelfSignup'
    ? rawSource
    : 'TheAttic_SelfSignup';
  const claimed = options.claimed ?? artist.claimed ?? false;
  return {
    stageName: clampString(artist.stageName, 80) || 'Untitled Artist',
    ...(handle ? { handle } : {}),
    ...(source ? { source } : {}),
    claimed: Boolean(claimed),
    genre: clampString(artist.genre, 60),
    hometown: clampString(artist.hometown, 80) || 'Anchorage, AK',
    bio: clampString(artist.bio, 1500),
    avatarUrl: sanitizeAvatarUrl(artist.avatarUrl),
    hits: Math.max(
      0,
      Math.min(100_000_000, Math.floor(options.initialHits ?? artist.hits ?? 1))
    ),
    socialLinks: sanitizeSocialLinks(artist.socialLinks ?? []),
    streamingUrl: sanitizeExternalUrl(artist.streamingUrl),
    bookingEmail: clampString(artist.bookingEmail, 160),
    epkUrl: sanitizeExternalUrl(artist.epkUrl),
    pressPhotoKitUrl: sanitizeExternalUrl(artist.pressPhotoKitUrl),
    videoUrl: sanitizeExternalUrl(artist.videoUrl),
    verifiedCredits: options.allowVerifiedCredits
      ? sanitizeVerifiedCredits(artist.verifiedCredits ?? [])
      : [],
    visibility: 'public' as const,
    ownerId,
    joinedAt: normalizeDate(artist.joinedAt),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function buildEventDocPayload(
  evt: Omit<UpcomingEvent, 'id'>,
  ownerId: string
) {
  return {
    artistId: clampString(evt.artistId, 128),
    artistName: clampString(evt.artistName, 80) || 'Artist',
    title: clampString(evt.title, 120) || 'Live Showcase',
    date: normalizeDate(evt.date),
    time: clampString(evt.time, 40),
    venue: clampString(evt.venue, 120) || 'TBD Venue',
    city: clampString(evt.city, 80),
    ticketUrl: sanitizeExternalUrl(evt.ticketUrl),
    visibility: 'public' as const,
    ownerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

export const firestoreRepository = {
  subscribeArtists(
    isAdmin: boolean,
    onData: (artists: ArtistProfile[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    // Admin sees all artist documents (including manually pasted AKTalk_MBB console docs);
    // standard viewers query visibility == 'public' to match Firestore allow list rules.
    const q = isAdmin
      ? query(collection(db, ARTISTS_COLLECTION), limit(50))
      : query(
          collection(db, ARTISTS_COLLECTION),
          where('visibility', '==', 'public'),
          limit(50)
        );
    return onSnapshot(
      q,
      (snapshot) => {
        const items: ArtistProfile[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const stageName = String(data.stageName ?? data.name ?? '').trim() || docSnap.id;
          const bio = String(data.bio ?? '');
          const hometown =
            String(data.hometown ?? '').trim() ||
            (bio.includes('Anchorage') ? 'Anchorage, AK' : 'Alaska');
          const socialLinks: SocialLink[] = Array.isArray(data.socialLinks)
            ? (data.socialLinks as SocialLink[])
            : typeof data.socialUrl === 'string' && data.socialUrl.trim()
            ? [
                {
                  platform: inferSocialPlatform(data.socialUrl),
                  url: data.socialUrl.trim(),
                },
              ]
            : [];
          const hits =
            typeof data.hits === 'number'
              ? data.hits
              : typeof data.views === 'number'
              ? data.views
              : 0;
          const embeddedEvents = normalizeEmbeddedEvents(
            data.upcomingEvents,
            docSnap.id,
            stageName
          );
          const isLegacyDoc = !('ownerId' in data) || !('hits' in data);

          const rawAvatarUrl = String(data.avatarUrl ?? '');
          const catalogAvatar = AKTALK_CATALOG_ARTISTS.find(
            (a) => a.id === docSnap.id
          )?.avatarUrl;
          const resolvedAvatarUrl =
            (!rawAvatarUrl.trim() || rawAvatarUrl.includes('placehold.co')) &&
            catalogAvatar &&
            !catalogAvatar.includes('placehold.co')
              ? catalogAvatar
              : rawAvatarUrl;

          return {
            id: docSnap.id,
            stageName,
            handle: typeof data.handle === 'string' && data.handle.trim() ? data.handle.trim() : undefined,
            source: typeof data.source === 'string' && data.source.trim() ? data.source.trim() : undefined,
            claimed: Boolean(data.claimed),
            genre: String(data.genre ?? ''),
            hometown,
            bio,
            avatarUrl: resolvedAvatarUrl,
            hits,
            socialLinks,
            streamingUrl: String(data.streamingUrl ?? ''),
            bookingEmail: String(data.bookingEmail ?? ''),
            epkUrl: String(data.epkUrl ?? ''),
            pressPhotoKitUrl: String(data.pressPhotoKitUrl ?? ''),
            videoUrl: String(data.videoUrl ?? data.performanceVideoUrl ?? ''),
            verifiedCredits: normalizeIncomingCredits(data.verifiedCredits),
            embeddedEvents: embeddedEvents.length > 0 ? embeddedEvents : undefined,
            isLegacyDoc,
            joinedAt: String(data.joinedAt ?? ''),
            ownerId: String(data.ownerId ?? ''),
            visibility: data.visibility === 'draft' ? 'draft' : 'public',
          };
        });
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, ARTISTS_COLLECTION);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  subscribeEvents(
    onData: (events: UpcomingEvent[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const q = query(
      collection(db, EVENTS_COLLECTION),
      where('visibility', '==', 'public'),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items: UpcomingEvent[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            artistId: String(data.artistId ?? ''),
            artistName: String(data.artistName ?? ''),
            title: String(data.title ?? ''),
            date: String(data.date ?? ''),
            time: String(data.time ?? ''),
            venue: String(data.venue ?? ''),
            city: String(data.city ?? ''),
            ticketUrl: String(data.ticketUrl ?? ''),
            ownerId: String(data.ownerId ?? ''),
            visibility: data.visibility === 'draft' ? 'draft' : 'public',
          };
        });
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, EVENTS_COLLECTION);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async checkIsAdminRecord(uid: string): Promise<boolean> {
    const path = `admins/${uid}`;
    try {
      const snap = await getDoc(doc(db, 'admins', uid));
      return snap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async createArtist(
    artist: Omit<ArtistProfile, 'id'>,
    ownerId: string,
    isAdmin: boolean
  ): Promise<string> {
    const artistId = `artist-${Date.now()}`;
    const path = `${ARTISTS_COLLECTION}/${artistId}`;
    try {
      const payload = buildArtistDocPayload(artist, ownerId, {
        allowVerifiedCredits: isAdmin,
        initialHits: isAdmin ? artist.hits : 1,
        claimed: isAdmin ? Boolean(artist.claimed) : true,
        allowCustomSource: isAdmin,
      });
      await setDoc(doc(db, ARTISTS_COLLECTION, artistId), payload);
      return artistId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async incrementArtistHit(
    artistId: string,
    uid: string
  ): Promise<{ counted: boolean; lastHitAtMs: number }> {
    const receiptPath = `${ARTISTS_COLLECTION}/${artistId}/hitReceipts/${uid}`;
    const artistRef = doc(db, ARTISTS_COLLECTION, artistId);
    const receiptRef = doc(db, ARTISTS_COLLECTION, artistId, 'hitReceipts', uid);
    const cooldownMs = 24 * 60 * 60 * 1000;

    let receiptExists = false;
    try {
      const receiptSnap = await getDoc(receiptRef);
      if (receiptSnap.exists()) {
        receiptExists = true;
        const data = receiptSnap.data();
        const ts = data.lastHitAt;
        const lastHitAtMs =
          ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
        if (Date.now() - lastHitAtMs < cooldownMs) {
          return { counted: false, lastHitAtMs };
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, receiptPath);
    }

    try {
      const batch = writeBatch(db);
      if (receiptExists) {
        batch.update(receiptRef, {
          lastHitAt: serverTimestamp(),
        });
      } else {
        batch.set(receiptRef, {
          userId: uid,
          artistId,
          lastHitAt: serverTimestamp(),
        });
      }
      batch.update(artistRef, {
        hits: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { counted: true, lastHitAtMs: Date.now() };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${ARTISTS_COLLECTION}/${artistId}`);
    }
  },

  async updateArtistAssets(
    artist: ArtistProfile,
    isAdmin: boolean,
    adminUid?: string
  ): Promise<void> {
    const path = `${ARTISTS_COLLECTION}/${artist.id}`;
    try {
      // If Admin is editing a manually-pasted legacy console document (lacking ownerId/hits),
      // normalize it cleanly into the canonical schema with setDoc.
      if (artist.isLegacyDoc && isAdmin && adminUid) {
        const { id: _id, embeddedEvents: _emb, isLegacyDoc: _legacy, ...rest } = artist;
        await setDoc(
          doc(db, ARTISTS_COLLECTION, artist.id),
          buildArtistDocPayload(rest, adminUid, {
            allowVerifiedCredits: true,
            initialHits: artist.hits,
            allowCustomSource: true,
          })
        );
        return;
      }

      const handle = clampString(artist.handle, 60);
      const source = clampString(artist.source, 60);
      const baseUpdate: Record<string, unknown> = {
        stageName: clampString(artist.stageName, 80) || 'Untitled Artist',
        genre: clampString(artist.genre, 60),
        hometown: clampString(artist.hometown, 80) || 'Anchorage, AK',
        bio: clampString(artist.bio, 1500),
        avatarUrl: sanitizeAvatarUrl(artist.avatarUrl),
        socialLinks: sanitizeSocialLinks(artist.socialLinks ?? []),
        streamingUrl: sanitizeExternalUrl(artist.streamingUrl),
        bookingEmail: clampString(artist.bookingEmail, 160),
        epkUrl: sanitizeExternalUrl(artist.epkUrl),
        pressPhotoKitUrl: sanitizeExternalUrl(artist.pressPhotoKitUrl),
        videoUrl: sanitizeExternalUrl(artist.videoUrl),
        visibility: artist.visibility === 'draft' ? 'draft' : 'public',
        updatedAt: serverTimestamp(),
      };

      if (handle) {
        baseUpdate.handle = handle;
      }

      if (isAdmin) {
        if (source) {
          baseUpdate.source = source;
        }
        baseUpdate.verifiedCredits = sanitizeVerifiedCredits(
          artist.verifiedCredits ?? []
        );
      }

      await updateDoc(doc(db, ARTISTS_COLLECTION, artist.id), baseUpdate);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async syncAkTalkCatalogRoster(
    adminUid: string,
    onlyArtistIds?: string[]
  ): Promise<void> {
    const targets = onlyArtistIds
      ? AKTALK_CATALOG_ARTISTS.filter((a) => onlyArtistIds.includes(a.id))
      : AKTALK_CATALOG_ARTISTS;
    const targetIds = new Set(targets.map((a) => a.id));
    const targetEvents = AKTALK_CATALOG_EVENTS.filter((e) =>
      targetIds.has(e.artistId)
    );

    // Step 1: Write artist documents first so /events creation passes exists(/artists/$(artistId))
    try {
      const artistBatch = writeBatch(db);
      for (const artist of targets) {
        const { id, ...artistRest } = artist;
        artistBatch.set(
          doc(db, ARTISTS_COLLECTION, id),
          buildArtistDocPayload(artistRest, adminUid, {
            allowVerifiedCredits: true,
            initialHits: artist.hits,
            allowCustomSource: true,
          })
        );
      }
      await artistBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, ARTISTS_COLLECTION);
    }

    // Step 2: Write associated events
    if (targetEvents.length > 0) {
      try {
        const eventBatch = writeBatch(db);
        for (const evt of targetEvents) {
          const { id: evtId, ...evtRest } = evt;
          eventBatch.set(
            doc(db, EVENTS_COLLECTION, evtId),
            buildEventDocPayload(evtRest, adminUid)
          );
        }
        await eventBatch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, EVENTS_COLLECTION);
      }
    }
  },

  async createEvent(
    evt: Omit<UpcomingEvent, 'id'>,
    ownerId: string
  ): Promise<string> {
    const eventId = `evt-${Date.now()}`;
    const path = `${EVENTS_COLLECTION}/${eventId}`;
    try {
      const payload = buildEventDocPayload(evt, ownerId);
      await setDoc(doc(db, EVENTS_COLLECTION, eventId), payload);
      return eventId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  /**
   * Explicit, admin-triggered one-time starter roster seeding.
   * Uses two sequential batches so /events creation satisfies the Firestore
   * exists(/artists/$(artistId)) referential integrity rule.
   */
  async seedStarterRoster(adminUid: string): Promise<void> {
    const sentinelPath = `${META_COLLECTION}/${SEED_SENTINEL_ID}`;
    try {
      const existingSentinel = await getDoc(
        doc(db, META_COLLECTION, SEED_SENTINEL_ID)
      );
      if (existingSentinel.exists() && existingSentinel.data()?.seeded === true) {
        return;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, sentinelPath);
    }

    // Batch 1: Create the 6 starter artists first
    try {
      const artistBatch = writeBatch(db);
      for (const artist of SEED_ARTISTS) {
        const { id, ...rest } = artist;
        artistBatch.set(
          doc(db, ARTISTS_COLLECTION, id),
          buildArtistDocPayload(rest, adminUid, {
            allowVerifiedCredits: true,
            initialHits: artist.hits,
            allowCustomSource: true,
          })
        );
      }
      await artistBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, ARTISTS_COLLECTION);
    }

    // Batch 2: Create the 4 starter events + seed sentinel
    try {
      const eventBatch = writeBatch(db);
      for (const evt of SEED_EVENTS) {
        const { id, ...rest } = evt;
        eventBatch.set(
          doc(db, EVENTS_COLLECTION, id),
          buildEventDocPayload(rest, adminUid)
        );
      }
      eventBatch.set(doc(db, META_COLLECTION, SEED_SENTINEL_ID), {
        seeded: true,
        seededBy: adminUid,
        seededAt: serverTimestamp(),
      });
      await eventBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, EVENTS_COLLECTION);
    }

    // Batch 3: Seed core verified_partners documents (sarita-williams, real-vizion)
    await this.seedVerifiedPartners();
  },

  async seedVerifiedPartners(): Promise<void> {
    try {
      const batch = writeBatch(db);
      batch.set(
        doc(db, PARTNERS_COLLECTION, 'sarita-williams'),
        {
          name: 'Sarita Williams Photography',
          handle: '@sarita_williams_photography',
          specialty: 'Photography',
          active: true,
        },
        { merge: true }
      );
      batch.set(
        doc(db, PARTNERS_COLLECTION, 'real-vizion'),
        {
          name: 'Real Vizion',
          handle: '@realvizion',
          specialty: 'Video / Live Performance',
          active: true,
        },
        { merge: true }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, PARTNERS_COLLECTION);
    }
  },

  async loadVerifiedPartners(): Promise<RegisteredPartner[]> {
    try {
      const q = query(
        collection(db, PARTNERS_COLLECTION),
        where('active', '==', true),
        limit(50)
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        const rawSpecialty = String(data.specialty ?? 'Both');
        const specialty: RegisteredPartner['specialty'] =
          rawSpecialty === 'Photography'
            ? 'Photography'
            : rawSpecialty === 'Video / Live Performance'
            ? 'Videography'
            : 'Photo & Video';
        return {
          id: d.id,
          name: String(data.name ?? ''),
          handle: data.handle ? String(data.handle) : undefined,
          specialty,
          supportsPhotoshoot:
            rawSpecialty === 'Photography' || rawSpecialty === 'Both',
          supportsVideo:
            rawSpecialty === 'Video / Live Performance' || rawSpecialty === 'Both',
          city: String(data.city ?? 'Anchorage, AK'),
          tagline: data.handle
            ? `Verified AK Talk partner · ${String(data.handle)}`
            : 'Registered AK Talk visual media partner.',
        };
      });
    } catch {
      return [];
    }
  },

  subscribeVerifiedPartners(
    isAdmin: boolean,
    onData: (partners: PartnerRecord[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const q = isAdmin
      ? query(collection(db, PARTNERS_COLLECTION), limit(50))
      : query(
          collection(db, PARTNERS_COLLECTION),
          where('active', '==', true),
          limit(50)
        );
    return onSnapshot(
      q,
      (snapshot) => {
        const items: PartnerRecord[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          const rawSpec = String(data.specialty ?? 'Both');
          const specialty: PartnerRecord['specialty'] =
            rawSpec === 'Photography' || rawSpec === 'Video / Live Performance'
              ? rawSpec
              : 'Both';
          return {
            id: docSnap.id,
            name: String(data.name ?? ''),
            handle: typeof data.handle === 'string' ? data.handle : '',
            specialty,
            city: typeof data.city === 'string' ? data.city : undefined,
            active: Boolean(data.active),
          };
        });
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, PARTNERS_COLLECTION);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async addVerifiedPartner(input: {
    name: string;
    handle?: string;
    specialty: PartnerRecord['specialty'];
    city?: string;
  }): Promise<string> {
    const cleanName = clampString(input.name, 80);
    const slug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40) || 'partner';
    const partnerId = `${slug}-${Date.now()}`;
    const path = `${PARTNERS_COLLECTION}/${partnerId}`;
    const cleanCity = clampString(input.city, 80);
    try {
      await setDoc(doc(db, PARTNERS_COLLECTION, partnerId), {
        name: cleanName || 'Registered Partner',
        handle: clampString(input.handle, 60),
        specialty: input.specialty,
        active: true,
        ...(cleanCity ? { city: cleanCity } : {}),
        createdAt: serverTimestamp(),
      });
      return partnerId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async toggleVerifiedPartnerActive(
    partnerId: string,
    active: boolean
  ): Promise<void> {
    const path = `${PARTNERS_COLLECTION}/${partnerId}`;
    try {
      await updateDoc(doc(db, PARTNERS_COLLECTION, partnerId), {
        active: Boolean(active),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  subscribeAllPendingCreditRequests(
    onData: (requests: PartnerCreditRequest[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const q = query(
      collectionGroup(db, CREDIT_REQUESTS_SUBCOLLECTION),
      limit(50)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const items: PartnerCreditRequest[] = snapshot.docs
          .map((docSnap) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              artistId: String(data.artistId ?? ''),
              requesterId: String(data.requesterId ?? ''),
              type: (data.type === 'video' ? 'video' : 'photoshoot') as VisualCreditType,
              partnerName: String(data.partnerName ?? ''),
              projectTitle: String(data.projectTitle ?? ''),
              status: (data.status === 'approved' || data.status === 'declined'
                ? data.status
                : 'pending') as PartnerCreditRequest['status'],
            };
          })
          .filter((req) => req.status === 'pending');
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            CREDIT_REQUESTS_SUBCOLLECTION
          );
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async updateArtistVerifiedCredits(
    artistId: string,
    credits: VerifiedCredit[]
  ): Promise<void> {
    const path = `${ARTISTS_COLLECTION}/${artistId}`;
    try {
      await updateDoc(doc(db, ARTISTS_COLLECTION, artistId), {
        verifiedCredits: sanitizeVerifiedCredits(credits),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  subscribeCreditRequests(
    artistId: string,
    uid: string,
    isAdmin: boolean,
    onData: (requests: PartnerCreditRequest[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const colRef = collection(
      db,
      ARTISTS_COLLECTION,
      artistId,
      CREDIT_REQUESTS_SUBCOLLECTION
    );
    const q = isAdmin
      ? query(colRef, limit(25))
      : query(colRef, where('requesterId', '==', uid), limit(25));

    return onSnapshot(
      q,
      (snapshot) => {
        const items: PartnerCreditRequest[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            artistId: String(data.artistId ?? artistId),
            requesterId: String(data.requesterId ?? ''),
            type: data.type === 'video' ? 'video' : 'photoshoot',
            partnerName: String(data.partnerName ?? ''),
            projectTitle: String(data.projectTitle ?? ''),
            status:
              data.status === 'approved' || data.status === 'declined'
                ? data.status
                : 'pending',
          };
        });
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            `${ARTISTS_COLLECTION}/${artistId}/${CREDIT_REQUESTS_SUBCOLLECTION}`
          );
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async submitPartnerCreditRequest(
    artistId: string,
    uid: string,
    input: {
      type: VisualCreditType;
      partnerName: string;
      projectTitle: string;
    }
  ): Promise<string> {
    const requestId = `req-${Date.now()}`;
    const path = `${ARTISTS_COLLECTION}/${artistId}/${CREDIT_REQUESTS_SUBCOLLECTION}/${requestId}`;
    try {
      await setDoc(
        doc(
          db,
          ARTISTS_COLLECTION,
          artistId,
          CREDIT_REQUESTS_SUBCOLLECTION,
          requestId
        ),
        {
          artistId,
          requesterId: uid,
          type: input.type,
          partnerName: clampString(input.partnerName, 80) || 'Registered Partner',
          projectTitle:
            clampString(input.projectTitle, 120) || 'Partner Visual Portfolio',
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }
      );
      return requestId;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async approvePartnerCreditRequest(
    artist: ArtistProfile,
    request: PartnerCreditRequest
  ): Promise<void> {
    const artistPath = `${ARTISTS_COLLECTION}/${artist.id}`;
    try {
      const nextCredits = sanitizeVerifiedCredits([
        ...(artist.verifiedCredits ?? []),
        {
          id: `cred-${Date.now()}`,
          type: request.type,
          partnerName: request.partnerName,
          projectTitle: request.projectTitle,
          dateCompleted: new Date().toISOString().slice(0, 10),
          verified: true,
        },
      ]);

      const batch = writeBatch(db);
      batch.update(doc(db, ARTISTS_COLLECTION, artist.id), {
        verifiedCredits: nextCredits,
        updatedAt: serverTimestamp(),
      });
      batch.update(
        doc(
          db,
          ARTISTS_COLLECTION,
          artist.id,
          CREDIT_REQUESTS_SUBCOLLECTION,
          request.id
        ),
        {
          status: 'approved',
          updatedAt: serverTimestamp(),
        }
      );
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, artistPath);
    }
  },

  async declinePartnerCreditRequest(
    artistId: string,
    requestId: string
  ): Promise<void> {
    const reqPath = `${ARTISTS_COLLECTION}/${artistId}/${CREDIT_REQUESTS_SUBCOLLECTION}/${requestId}`;
    try {
      await updateDoc(
        doc(
          db,
          ARTISTS_COLLECTION,
          artistId,
          CREDIT_REQUESTS_SUBCOLLECTION,
          requestId
        ),
        {
          status: 'declined',
          updatedAt: serverTimestamp(),
        }
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, reqPath);
    }
  },

  async claimOrRequestArtistProfile(
    artist: ArtistProfile,
    claimer: { uid: string; email: string | null; emailVerified: boolean },
    isAdmin: boolean
  ): Promise<{ status: 'claimed' | 'pending' }> {
    const artistPath = `${ARTISTS_COLLECTION}/${artist.id}`;
    const emailMatchesBooking = Boolean(
      claimer.emailVerified &&
        claimer.email &&
        artist.bookingEmail &&
        claimer.email.trim().toLowerCase() ===
          artist.bookingEmail.trim().toLowerCase()
    );

    // Direct instant claim if Admin OR verified email matches the profile's bookingEmail
    if (isAdmin || emailMatchesBooking) {
      try {
        if (artist.isLegacyDoc && isAdmin) {
          const {
            id: _id,
            embeddedEvents: _emb,
            isLegacyDoc: _legacy,
            ...rest
          } = artist;
          await setDoc(
            doc(db, ARTISTS_COLLECTION, artist.id),
            buildArtistDocPayload(rest, claimer.uid, {
              allowVerifiedCredits: true,
              initialHits: artist.hits,
              claimed: true,
              allowCustomSource: true,
            })
          );
          return { status: 'claimed' };
        }

        await updateDoc(doc(db, ARTISTS_COLLECTION, artist.id), {
          ownerId: claimer.uid,
          claimed: true,
          updatedAt: serverTimestamp(),
        });
        return { status: 'claimed' };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, artistPath);
      }
    }

    // Deterministic composite ID prevents duplicate claim spam (matches firestore.rules)
    const requestId = `${artist.id}_${claimer.uid}`;
    const reqRef = doc(db, CLAIM_REQUESTS_COLLECTION, requestId);
    const reqPath = `${CLAIM_REQUESTS_COLLECTION}/${requestId}`;
    try {
      const existingReq = await getDoc(reqRef);
      if (existingReq.exists()) {
        return { status: 'pending' };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, reqPath);
    }

    if (!claimer.email) {
      throw new Error('A verified account email is required to submit a claim request.');
    }

    try {
      await setDoc(reqRef, {
        artistId: artist.id,
        artistName: clampString(artist.stageName, 80) || artist.id,
        requesterId: claimer.uid,
        requesterEmail: claimer.email,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { status: 'pending' };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, reqPath);
    }
  },

  subscribeClaimRequests(
    uid: string,
    isAdmin: boolean,
    onData: (requests: ProfileClaimRequest[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const colRef = collection(db, CLAIM_REQUESTS_COLLECTION);
    const q = isAdmin
      ? query(colRef, where('status', '==', 'pending'), limit(25))
      : query(colRef, where('requesterId', '==', uid), limit(25));

    return onSnapshot(
      q,
      (snapshot) => {
        const items: ProfileClaimRequest[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            artistId: String(data.artistId ?? ''),
            artistName: String(data.artistName ?? ''),
            requesterId: String(data.requesterId ?? ''),
            requesterEmail: String(data.requesterEmail ?? ''),
            status:
              data.status === 'approved' || data.status === 'declined'
                ? data.status
                : 'pending',
          };
        });
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, CLAIM_REQUESTS_COLLECTION);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async approveClaimRequest(
    request: ProfileClaimRequest,
    artist?: ArtistProfile
  ): Promise<void> {
    const path = `${CLAIM_REQUESTS_COLLECTION}/${request.id}`;
    try {
      const batch = writeBatch(db);
      const artistRef = doc(db, ARTISTS_COLLECTION, request.artistId);
      if (artist?.isLegacyDoc) {
        const {
          id: _id,
          embeddedEvents: _emb,
          isLegacyDoc: _legacy,
          ...rest
        } = artist;
        batch.set(
          artistRef,
          buildArtistDocPayload(rest, request.requesterId, {
            allowVerifiedCredits: true,
            initialHits: artist.hits,
            claimed: true,
            allowCustomSource: true,
          })
        );
      } else {
        batch.update(artistRef, {
          ownerId: request.requesterId,
          claimed: true,
          updatedAt: serverTimestamp(),
        });
      }
      batch.update(doc(db, CLAIM_REQUESTS_COLLECTION, request.id), {
        status: 'approved',
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async declineClaimRequest(requestId: string): Promise<void> {
    const path = `${CLAIM_REQUESTS_COLLECTION}/${requestId}`;
    try {
      await updateDoc(doc(db, CLAIM_REQUESTS_COLLECTION, requestId), {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  subscribeDirectoryProfiles(
    onData: (profiles: AKTalkDirectoryProfile[]) => void,
    onError: (err: Error) => void
  ): Unsubscribe {
    const q = query(collection(db, DIRECTORY_PROFILES_COLLECTION), limit(100));
    return onSnapshot(
      q,
      (snapshot) => {
        const items: AKTalkDirectoryProfile[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            name: typeof data.name === 'string' ? data.name : undefined,
            businessOrStageName:
              typeof data.businessOrStageName === 'string'
                ? data.businessOrStageName
                : undefined,
            category: typeof data.category === 'string' ? data.category : undefined,
            genre: typeof data.genre === 'string' ? data.genre : undefined,
            hometown: typeof data.hometown === 'string' ? data.hometown : undefined,
            city: typeof data.city === 'string' ? data.city : undefined,
            bio: typeof data.bio === 'string' ? data.bio : undefined,
            description:
              typeof data.description === 'string' ? data.description : undefined,
            photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : undefined,
            avatarUrl: typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined,
            socialUrl: typeof data.socialUrl === 'string' ? data.socialUrl : undefined,
            instagram: typeof data.instagram === 'string' ? data.instagram : undefined,
            youtube: typeof data.youtube === 'string' ? data.youtube : undefined,
            streamingUrl:
              typeof data.streamingUrl === 'string' ? data.streamingUrl : undefined,
            email: typeof data.email === 'string' ? data.email : undefined,
            bookingEmail:
              typeof data.bookingEmail === 'string' ? data.bookingEmail : undefined,
            epkUrl: typeof data.epkUrl === 'string' ? data.epkUrl : undefined,
            visible: typeof data.visible === 'boolean' ? data.visible : undefined,
            source: typeof data.source === 'string' ? data.source : undefined,
          };
        });
        onData(items);
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, DIRECTORY_PROFILES_COLLECTION);
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async importDirectoryProfile(
    entry: AKTalkDirectoryProfile,
    adminUid: string
  ): Promise<{ artistId: string; status: 'imported' | 'already_exists' }> {
    const artistId = sanitizeIdFragment(entry.id, `aktalk-${Date.now()}`);
    const artistRef = doc(db, ARTISTS_COLLECTION, artistId);
    const artistPath = `${ARTISTS_COLLECTION}/${artistId}`;

    try {
      const existingSnap = await getDoc(artistRef);
      if (existingSnap.exists()) {
        return { artistId, status: 'already_exists' };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, artistPath);
    }

    const mapped = mapDirectoryProfileToArtist(entry);
    try {
      await setDoc(
        artistRef,
        buildArtistDocPayload(mapped, adminUid, {
          allowVerifiedCredits: true,
          initialHits: 1,
          claimed: false,
          allowCustomSource: true,
        })
      );
      return { artistId, status: 'imported' };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, artistPath);
    }
  },
};

export function mapDirectoryProfileToArtist(
  entry: AKTalkDirectoryProfile
): Omit<ArtistProfile, 'id'> {
  const stageName = clampString(
    entry.businessOrStageName || entry.name || 'Unnamed Artist',
    80
  );

  const normalizedIgHandle = (entry.instagram ?? '').trim();
  const handle = normalizedIgHandle
    ? normalizedIgHandle.startsWith('http')
      ? `@${stageName.toLowerCase().replace(/[^a-z0-9]+/g, '')}`
      : `@${normalizedIgHandle.replace(/^@+/, '').slice(0, 58)}`
    : `@${stageName.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 58)}`;

  const candidateLinks: SocialLink[] = [];
  const pushUrl = (raw?: string, explicitPlatform?: SocialLink['platform']) => {
    const clean = sanitizeExternalUrl(raw);
    if (!clean) return;
    if (candidateLinks.some((l) => l.url.toLowerCase() === clean.toLowerCase())) {
      return;
    }
    candidateLinks.push({
      platform: explicitPlatform ?? inferSocialPlatform(clean),
      url: clean,
    });
  };

  if (entry.socialUrl) {
    pushUrl(entry.socialUrl);
  }
  if (normalizedIgHandle) {
    const igUrl = /^https?:\/\//i.test(normalizedIgHandle)
      ? normalizedIgHandle
      : `https://instagram.com/${normalizedIgHandle.replace(/^@+/, '')}`;
    pushUrl(igUrl, 'Instagram');
  }
  if (entry.youtube) {
    pushUrl(entry.youtube, 'YouTube');
  }

  return {
    stageName,
    handle,
    genre: clampString(entry.genre || entry.category || 'Independent Artist', 60),
    hometown: clampString(entry.hometown || entry.city || 'Anchorage, AK', 80),
    bio: clampString(entry.bio || entry.description || '', 1500),
    avatarUrl: sanitizeAvatarUrl(entry.avatarUrl || entry.photoUrl || ''),
    hits: 1,
    socialLinks: candidateLinks.slice(0, 5),
    streamingUrl: sanitizeExternalUrl(entry.streamingUrl),
    bookingEmail: clampString(entry.bookingEmail || entry.email || '', 160),
    epkUrl: sanitizeExternalUrl(entry.epkUrl),
    pressPhotoKitUrl: '',
    videoUrl: '',
    verifiedCredits: [],
    source: clampString(entry.source || 'AKTalk_Directory_Sync', 60),
    claimed: false,
    joinedAt: new Date().toISOString().slice(0, 10),
  };
}
