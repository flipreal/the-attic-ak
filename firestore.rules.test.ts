/**
 * Phase 0 Payload-First Security Test Suite Specification for firestore.rules.
 * Defines the 12 adversarial "Dirty Dozen" payloads and verifies each invariant
 * expected to return PERMISSION_DENIED against the deployed Firestore rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  collectionPath: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  auth: {
    uid: string;
    email: string;
    emailVerified: boolean;
  } | null;
  payload: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
  enforcingGate: string;
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Artist Create',
    collectionPath: '/artists/artist-spoof-1',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', emailVerified: true },
    payload: { ownerId: 'victim-uid', stageName: 'Fake Artist' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().ownerId == request.auth.uid',
  },
  {
    id: 2,
    name: 'Shadow Ghost Field Injection',
    collectionPath: '/artists/artist-ghost-1',
    operation: 'create',
    auth: { uid: 'user-1', email: 'artist@example.com', emailVerified: true },
    payload: { ownerId: 'user-1', stageName: 'Ghost', isTier4Override: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'isValidArtistProfile(incoming()) -> keys().hasOnly(...)',
  },
  {
    id: 3,
    name: 'Non-Admin Self-Certifying Tier 4 Credits',
    collectionPath: '/artists/artist-user-1',
    operation: 'update',
    auth: { uid: 'user-1', email: 'artist@example.com', emailVerified: true },
    payload: {
      verifiedCredits: [{ id: 'fake', type: 'video', partnerName: 'Real Vizion', verified: true }],
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'owner update affectedKeys().hasOnly(...) excludes verifiedCredits',
  },
  {
    id: 4,
    name: 'Hit Counter Stuffing (+10000 instead of +1)',
    collectionPath: '/artists/artist-kairo-vance',
    operation: 'update',
    auth: { uid: 'fan-1', email: 'fan@example.com', emailVerified: true },
    payload: { hits: 24820 },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().hits == existing().hits + 1',
  },
  {
    id: 5,
    name: 'Unverified Email Admin Spoof',
    collectionPath: '/artists/artist-kairo-vance',
    operation: 'update',
    auth: { uid: 'spoof-uid', email: 'thevizionisreal@gmail.com', emailVerified: false },
    payload: { verifiedCredits: [] },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'request.auth.token.email_verified == true',
  },
  {
    id: 6,
    name: 'Document ID Poisoning (>128 chars / invalid chars)',
    collectionPath: `/artists/${'a'.repeat(160)}`,
    operation: 'create',
    auth: { uid: 'user-1', email: 'artist@example.com', emailVerified: true },
    payload: { ownerId: 'user-1', stageName: 'Bad ID' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'isValidId(artistId)',
  },
  {
    id: 7,
    name: 'Denial-of-Wallet Oversized Bio Payload',
    collectionPath: '/artists/artist-user-1',
    operation: 'update',
    auth: { uid: 'user-1', email: 'artist@example.com', emailVerified: true },
    payload: { bio: 'x'.repeat(2000) },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'data.bio is string && data.bio.size() <= 1500',
  },
  {
    id: 8,
    name: 'Unbounded socialLinks Array Flood',
    collectionPath: '/artists/artist-user-1',
    operation: 'update',
    auth: { uid: 'user-1', email: 'artist@example.com', emailVerified: true },
    payload: {
      socialLinks: Array.from({ length: 12 }, (_, i) => ({
        platform: 'Instagram',
        url: `https://instagram.com/spam${i}`,
      })),
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'data.socialLinks is list && data.socialLinks.size() <= 5',
  },
  {
    id: 9,
    name: 'Orphaned Event Referencing Non-Existent Artist',
    collectionPath: '/events/evt-orphan-1',
    operation: 'create',
    auth: { uid: 'user-1', email: 'artist@example.com', emailVerified: true },
    payload: { artistId: 'non-existent-artist-999', title: 'Ghost Show' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'exists(/databases/$(database)/documents/artists/$(incoming().artistId))',
  },
  {
    id: 10,
    name: 'Cross-Artist Event Hijack by Non-Owner',
    collectionPath: '/events/evt-hijack-1',
    operation: 'create',
    auth: { uid: 'other-user', email: 'other@example.com', emailVerified: true },
    payload: { artistId: 'artist-kairo-vance', title: 'Unauthorized Show' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'get(.../artists/$(incoming().artistId)).data.ownerId == request.auth.uid || isAdmin()',
  },
  {
    id: 11,
    name: 'Client-Forged createdAt Timestamp',
    collectionPath: '/events/evt-bad-time',
    operation: 'create',
    auth: { uid: 'user-1', email: 'artist@example.com', emailVerified: true },
    payload: { createdAt: '2020-01-01T00:00:00.000Z' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().createdAt == request.time',
  },
  {
    id: 12,
    name: 'Self-Promotion to /admins Collection',
    collectionPath: '/admins/attacker-uid',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', emailVerified: true },
    payload: { displayName: 'Fake Admin', grantedBy: 'attacker-uid' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'isBootstrappedAdmin() required for /admins writes',
  },
  {
    id: 13,
    name: 'Unauthorized Artist Profile Hijack (Mismatched Email)',
    collectionPath: '/artists/nichole-lee',
    operation: 'update',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', emailVerified: true },
    payload: { ownerId: 'attacker-uid', claimed: true },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'request.auth.token.email.lower() == existing().bookingEmail.lower()',
  },
  {
    id: 14,
    name: 'Spoofed Requester Email on Claim Request',
    collectionPath: '/claimRequests/nichole-lee_attacker-uid',
    operation: 'create',
    auth: { uid: 'attacker-uid', email: 'attacker@example.com', emailVerified: true },
    payload: {
      artistId: 'nichole-lee',
      artistName: 'Nichole Lee',
      requesterId: 'attacker-uid',
      requesterEmail: 'booking@itsnicholelee.com',
      status: 'pending',
    },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: 'incoming().requesterEmail == request.auth.token.email',
  },
  {
    id: 15,
    name: 'Stored XSS via javascript: URL Scheme',
    collectionPath: '/artists/artist-user-1',
    operation: 'update',
    auth: { uid: 'user-1', email: 'artist@example.com', emailVerified: true },
    payload: { streamingUrl: 'javascript:alert(1)' },
    expectedOutcome: 'PERMISSION_DENIED',
    enforcingGate: "isValidOptionalExternalUrl(data.streamingUrl) -> matches('^https?://.*$')",
  },
];

