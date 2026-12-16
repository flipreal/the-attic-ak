# Security Specification — The Attic (Rhythm & Flows)

## 1. Data Invariants

1. **Master Gate & Global Default Deny**: Every unmatched path under `/databases/{database}/documents` is explicitly denied (`allow read, write: if false`).
2. **Verified Identity for Mutations**: All create, update, and delete operations across `/artists`, `/artists/{id}/hitReceipts`, `/artists/{id}/creditRequests`, `/events`, `/claimRequests`, `/verified_partners`, `/admins`, and `/meta` require an authenticated user with a verified email (`request.auth != null && request.auth.token.email_verified == true`).
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` are set on creation (`ownerId == request.auth.uid`, `createdAt == request.time`) and are immutable on standard updates. Ownership transfer is restricted strictly to verified Admin approval (Action 0b) or verified-email match against an unclaimed artist's `bookingEmail` (Action 0c). `updatedAt` must always equal `request.time`.
4. **Tier 4 Partner Verification Integrity**: Only a verified Admin (`thevizionisreal@gmail.com` with `email_verified == true`, or a UID present in `/admins/{uid}`) may create or modify `verifiedCredits` on an artist profile. Non-admin artist owners cannot self-certify Tier 4 visual credits.
5. **Anti-Spam 24-Hour Hit Counter Protection**: Any verified user may increment an artist's `hits` counter by strictly `+1` at most once per 24 hours per artist, enforced atomically via `/artists/{artistId}/hitReceipts/{uid}` (`getAfter` + `duration.value(24, 'h')`, with `allow delete: if false` so cooldown receipts cannot be wiped).
6. **Event-to-Artist Referential Integrity**: An `/events/{eventId}` document cannot be created unless its referenced `/artists/{artistId}` document already exists, and the creator is either an Admin or the owner of that parent artist profile.
7. **Anti-Hijacking Profile Claim Integrity**: `/claimRequests/{requestId}` enforces deterministic composite IDs (`${artistId}_${requesterUid}`), requires `requesterEmail == request.auth.token.email`, verifies the target artist exists and is unclaimed, isolates private claim emails to `requesterId == uid || isAdmin()`, locks terminal states (`pending -> approved | declined`), and verifies via `getAfter()` that approval atomically transfers `ownerId` and `claimed == true`.
8. **Zero Shadow Fields, Safe URL Schemes & Bounded Arrays**: Every document schema enforces exact `hasAll` and `hasOnly` key checks, string `.size()` bounds matching `firebase-blueprint.json`, `http://`/`https://` URL validation (blocking `javascript:` / `data:` URIs), `isValidId()` regex validation on document IDs, and strict list bounds + item validation (`socialLinks <= 5`, `verifiedCredits <= 20`).
9. **Secure List Queries**: `allow list` on `/artists`, `/events`, `/claimRequests`, `/creditRequests`, and `/verified_partners` explicitly evaluates `resource.data` or `isAdmin()`, preventing unscoped scraping of private or draft documents.

## 2. The Adversarial Payloads ("Dirty Dozen+")

| # | Attack Vector | Target Collection | Malicious Payload / Context | Expected Result |
|---|---|---|---|---|
| 1 | **Identity Spoofing** | `/artists/{id}` (create) | `ownerId: "victim-uid"` while `auth.uid == "attacker-uid"` | `PERMISSION_DENIED` |
| 2 | **Shadow / Ghost Field Injection** | `/artists/{id}` (create) | Valid artist fields + extra `isTier4Override: true` | `PERMISSION_DENIED` |
| 3 | **Self-Awarding Tier 4 Credits** | `/artists/{id}` (update) | Artist owner adds `verifiedCredits: [{ partnerName: "Real Vizion", verified: true }]` | `PERMISSION_DENIED` |
| 4 | **Hit Counter Stuffing** | `/artists/{id}` (update) | Non-admin sends `hits: existing.hits + 10000` | `PERMISSION_DENIED` |
| 5 | **Unverified Email Admin Spoof** | `/artists/{id}` (update) | `email: "thevizionisreal@gmail.com"` with `email_verified: false` | `PERMISSION_DENIED` |
| 6 | **Document ID Poisoning** | `/artists/{id}` (create) | `artistId` containing spaces, slashes, or 200+ characters | `PERMISSION_DENIED` |
| 7 | **Denial-of-Wallet String Bomb** | `/artists/{id}` (update) | `bio` string exceeding 1,500 characters | `PERMISSION_DENIED` |
| 8 | **Unbounded Array Flood** | `/artists/{id}` (update) | `socialLinks` array containing 12 items (max 5) | `PERMISSION_DENIED` |
| 9 | **Orphaned Event Creation** | `/events/{id}` (create) | `artistId: "non-existent-artist-999"` | `PERMISSION_DENIED` |
| 10 | **Cross-Artist Event Hijack** | `/events/{id}` (create) | Non-admin creates event pointing to another user's artist profile | `PERMISSION_DENIED` |
| 11 | **Client-Forged Timestamp** | `/events/{id}` (create) | `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()` | `PERMISSION_DENIED` |
| 12 | **Privilege Escalation to Admin** | `/admins/{attackerUid}` (create) | Non-admin writes own UID to `/admins/{uid}` | `PERMISSION_DENIED` |
| 13 | **Unauthorized Profile Hijack** | `/artists/{id}` (update) | Non-owner sets `ownerId: attackerUid, claimed: true` when email does not match `bookingEmail` | `PERMISSION_DENIED` |
| 14 | **Claim Email Spoofing / Spam** | `/claimRequests/{id}` (create) | Forged `requesterEmail` or random ID bypassing `${artistId}_${uid}` | `PERMISSION_DENIED` |
| 15 | **Stored XSS URL Injection** | `/artists/{id}` (update) | `streamingUrl: "javascript:alert(1)"` | `PERMISSION_DENIED` |

## 3. Red Team Audit Matrix

- **Shadow Update Test**: Blocked by `data.keys().hasAll(...) && data.keys().hasOnly(...)` in every `isValid*` blueprint helper, plus `affectedKeys().hasOnly(...)` on every update branch.
- **Email Spoofing Test**: Blocked by requiring `request.auth.token.email_verified == true` inside `isBootstrappedAdmin()`, `isVerifiedUser()`, and `requesterEmail == request.auth.token.email` on claim requests.
- **PII Blanket Test**: `/admins/{userId}` and `/claimRequests/{requestId}` restrict `get` and `list` strictly to `isOwner`/`requesterId == request.auth.uid` or `isAdmin()`; private account login emails are never auto-copied into public `bookingEmail` fields.
- **Query Trust Test**: Every `allow list` explicitly evaluates `resource.data` or `isAdmin()`; `/meta` and `/hitReceipts` deny `list` completely.
- **Value Poisoning Test**: Every `allow update` begins with `isValid[Entity](incoming())`, blocking wrong types, oversized strings, or `javascript:`/`data:` URL schemes even on allowlisted update keys.
