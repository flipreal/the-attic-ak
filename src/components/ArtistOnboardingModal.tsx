import { useEffect, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import {
  CheckCircle2,
  Flame,
  Lock,
  Mail,
  RefreshCw,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import {
  inferSocialPlatform,
  sanitizeExternalUrl,
} from '../lib/firestoreRepository';
import type { ArtistProfile } from '../types/attic';

interface ArtistOnboardingModalProps {
  isOpen: boolean;
  initialUser: User | null;
  unclaimedArtists: ArtistProfile[];
  onClose: () => void;
  onClaimArtist: (
    artist: ArtistProfile,
    user: User
  ) => Promise<{ artistId: string; status: 'claimed' | 'pending' }>;
  onCreateSelfSignup: (
    artist: Omit<ArtistProfile, 'id'>,
    user: User
  ) => Promise<string>;
  onSuccess: (artistId: string, status: 'created' | 'claimed' | 'pending') => void;
}

function formatAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Authentication yet. Use Continue with Google, or enable Email/Password in Firebase Console.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Switch to Sign In below.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Invalid email or password. Please double-check your credentials.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before completing authentication.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts right now. Please wait a moment and try again.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

type ModalStep = 'auth' | 'verify-email' | 'claim-or-create';

function resolveInitialStep(user: User | null): ModalStep {
  if (!user) return 'auth';
  return user.emailVerified ? 'claim-or-create' : 'verify-email';
}

export function ArtistOnboardingModal({
  isOpen,
  initialUser,
  unclaimedArtists,
  onClose,
  onClaimArtist,
  onCreateSelfSignup,
  onSuccess,
}: ArtistOnboardingModalProps) {
  const [step, setStep] = useState<ModalStep>(() =>
    resolveInitialStep(initialUser)
  );
  const [isRegistering, setIsRegistering] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(initialUser);
  const [verificationSent, setVerificationSent] = useState(false);

  // Auth fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  // Profile connection fields
  const [mode, setMode] = useState<'claim' | 'create'>(
    unclaimedArtists.length > 0 ? 'claim' : 'create'
  );
  const [selectedExistingId, setSelectedExistingId] = useState(
    unclaimedArtists[0]?.id || ''
  );
  const [stageName, setStageName] = useState('');
  const [genre, setGenre] = useState('');
  const [socialUrl, setSocialUrl] = useState('');
  const [bookingEmail, setBookingEmail] = useState('');
  const [bio, setBio] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setCurrentUser(initialUser);
    setStep(resolveInitialStep(initialUser));
    if (unclaimedArtists.length > 0 && !selectedExistingId) {
      setSelectedExistingId(unclaimedArtists[0].id);
    }
  }, [isOpen, initialUser, unclaimedArtists, selectedExistingId]);

  if (!isOpen) return null;

  const handleGoogleAuth = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setCurrentUser(result.user);
      setStep(result.user.emailVerified ? 'claim-or-create' : 'verify-email');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const cred = isRegistering
        ? await createUserWithEmailAndPassword(auth, email.trim(), password)
        : await signInWithEmailAndPassword(auth, email.trim(), password);
      setCurrentUser(cred.user);

      if (!cred.user.emailVerified) {
        try {
          await sendEmailVerification(cred.user);
          setVerificationSent(true);
        } catch {
          // User can click Resend Verification Email manually on the next step
        }
        setStep('verify-email');
      } else {
        setStep('claim-or-create');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser) return;
    setError('');
    setLoading(true);
    try {
      await sendEmailVerification(currentUser);
      setVerificationSent(true);
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!currentUser) return;
    setError('');
    setLoading(true);
    try {
      await currentUser.reload();
      await currentUser.getIdToken(true);
      const refreshed = auth.currentUser ?? currentUser;
      setCurrentUser(refreshed);
      if (refreshed.emailVerified) {
        setStep('claim-or-create');
      } else {
        setError(
          'Your email is not verified yet. Open the verification link in your inbox, then click this button again.'
        );
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!currentUser.emailVerified) {
      setStep('verify-email');
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (mode === 'claim' && selectedExistingId) {
        const target = unclaimedArtists.find((a) => a.id === selectedExistingId);
        if (!target) {
          setError('Please choose an existing artist profile or switch to Create New.');
          setLoading(false);
          return;
        }
        const res = await onClaimArtist(target, currentUser);
        onSuccess(res.artistId, res.status);
      } else {
        const cleanStageName = stageName.trim().slice(0, 80);
        const cleanSocial = sanitizeExternalUrl(socialUrl);
        if (!cleanSocial) {
          setError(
            'Please enter a valid https:// social media URL (e.g., https://instagram.com/yourhandle).'
          );
          setLoading(false);
          return;
        }
        const slug = cleanStageName.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 58);
        const newArtist: Omit<ArtistProfile, 'id'> = {
          stageName: cleanStageName,
          ...(slug ? { handle: `@${slug}` } : {}),
          genre: genre.trim().slice(0, 60),
          hometown: 'Anchorage, AK',
          bio: bio.trim().slice(0, 1500),
          avatarUrl: currentUser.photoURL || '',
          hits: 1,
          socialLinks: [
            { platform: inferSocialPlatform(cleanSocial), url: cleanSocial },
          ],
          streamingUrl: '',
          // Public booking email is explicitly opt-in (never auto-exposes private account email)
          bookingEmail: bookingEmail.trim().slice(0, 160),
          epkUrl: '',
          pressPhotoKitUrl: '',
          videoUrl: '',
          verifiedCredits: [],
          source: 'TheAttic_SelfSignup',
          claimed: true,
          joinedAt: new Date().toISOString().slice(0, 10),
        };
        const createdId = await onCreateSelfSignup(newArtist, currentUser);
        onSuccess(createdId, 'created');
      }
      setStageName('');
      setGenre('');
      setSocialUrl('');
      setBookingEmail('');
      setBio('');
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save artist profile.'
      );
    } finally {
      setLoading(false);
    }
  };

  const selectedClaimTarget = unclaimedArtists.find(
    (a) => a.id === selectedExistingId
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="artist-onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md space-y-5 rounded-lg border border-zinc-800 bg-[#09090B] p-6 text-xs text-zinc-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-red-500" />
            <h3
              id="artist-onboarding-title"
              className="font-display text-lg font-bold tracking-wide text-white"
            >
              {step === 'auth'
                ? 'Artist Portal Sign Up / Login'
                : step === 'verify-email'
                ? 'Verify Your Artist Email'
                : 'Connect Your Artist Profile'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-md border border-red-600/50 bg-red-950/40 p-3 text-xs leading-relaxed text-red-300">
            {error}
          </div>
        )}

        {step === 'auth' ? (
          <div className="space-y-4">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleGoogleAuth()}
              className="w-full rounded-md bg-white py-2.5 text-xs font-bold text-black transition-colors hover:bg-zinc-200 disabled:opacity-50"
            >
              Continue with Google (Instant Verified)
            </button>

            <div className="relative flex items-center justify-center text-[11px] text-zinc-500">
              <span className="h-px flex-1 bg-zinc-800" />
              <span className="px-2.5">OR USE EMAIL</span>
              <span className="h-px flex-1 bg-zinc-800" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3">
              <div>
                <label
                  htmlFor="onboarding-email"
                  className="mb-1 block text-zinc-400"
                >
                  Artist Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="onboarding-email"
                    type="email"
                    required
                    maxLength={160}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="artist@domain.com"
                    className="h-10 w-full rounded-md border border-zinc-800 bg-black pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="onboarding-password"
                  className="mb-1 block text-zinc-400"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="onboarding-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-10 w-full rounded-md border border-zinc-800 bg-black pl-9 pr-3 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-md bg-red-600 py-2.5 text-xs font-bold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
              >
                {loading
                  ? 'Please wait...'
                  : isRegistering
                  ? 'Create Artist Account'
                  : 'Sign In to My Profile'}
              </button>
            </form>

            <p className="text-center text-zinc-400">
              {isRegistering ? 'Already have an account?' : 'Need an artist account?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setIsRegistering(!isRegistering);
                  setError('');
                }}
                className="font-semibold text-red-400 hover:underline"
              >
                {isRegistering ? 'Sign In' : 'Sign Up'}
              </button>
            </p>
          </div>
        ) : step === 'verify-email' ? (
          <div className="space-y-4">
            <div className="rounded-md border border-amber-500/40 bg-amber-950/20 p-4 space-y-2">
              <p className="flex items-center gap-2 font-semibold text-amber-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Email verification is required by Firestore security rules</span>
              </p>
              <p className="text-zinc-300 leading-relaxed">
                We sent a verification link to{' '}
                <span className="font-mono text-white">
                  {currentUser?.email || 'your email'}
                </span>
                . Click the link in your inbox before creating or claiming a live
                artist profile.
              </p>
              {verificationSent && (
                <p className="text-[11px] text-amber-300/90">
                  Verification link sent — check your inbox and spam folder.
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleCheckVerified()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-red-600 py-2.5 text-xs font-bold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>
                  {loading ? 'Checking status...' : "I've Verified — Continue"}
                </span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleResendVerification()}
                className="w-full rounded-md border border-zinc-700 bg-black py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-500 disabled:opacity-50"
              >
                Resend Verification Email
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleAuth()}
                className="w-full rounded-md border border-zinc-800 bg-zinc-950 py-2 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-200 disabled:opacity-50"
              >
                Or switch to Continue with Google
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCompleteProfile} className="space-y-4">
            {currentUser?.email && (
              <p className="text-[11px] text-zinc-400">
                Verified account:{' '}
                <span className="font-mono text-zinc-200">{currentUser.email}</span>
              </p>
            )}

            <div className="grid grid-cols-2 gap-1.5 rounded-md border border-zinc-800 bg-black p-1">
              <button
                type="button"
                onClick={() => setMode('claim')}
                className={`flex items-center justify-center gap-1.5 rounded py-2 text-xs font-semibold transition-colors ${
                  mode === 'claim'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Claim AK Talk Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('create')}
                className={`flex items-center justify-center gap-1.5 rounded py-2 text-xs font-semibold transition-colors ${
                  mode === 'create'
                    ? 'bg-red-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Create New Profile</span>
              </button>
            </div>

            {mode === 'claim' ? (
              <div className="space-y-2.5">
                <label
                  htmlFor="claim-artist-select"
                  className="block text-zinc-300"
                >
                  Select Your Existing AK Talk / The Attic Profile
                </label>
                <select
                  id="claim-artist-select"
                  required
                  value={selectedExistingId}
                  onChange={(e) => setSelectedExistingId(e.target.value)}
                  className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-white focus:border-red-600 focus:outline-none"
                >
                  {unclaimedArtists.length === 0 ? (
                    <option value="">
                      No unclaimed profiles available — switch to Create New
                    </option>
                  ) : (
                    unclaimedArtists.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.stageName}
                        {a.genre ? ` (${a.genre})` : ''}
                        {a.handle ? ` · ${a.handle}` : ''}
                      </option>
                    ))
                  )}
                </select>
                <p className="text-[11px] leading-relaxed text-zinc-400">
                  {selectedClaimTarget?.bookingEmail &&
                  currentUser?.email &&
                  selectedClaimTarget.bookingEmail.toLowerCase() ===
                    currentUser.email.toLowerCase()
                    ? 'Your verified email matches this artist’s booking email — claiming will link your profile immediately.'
                    : 'Submitting a claim notifies Admin (Elmottis Nelson) for 1-click ownership verification so no one else can hijack your artist profile.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="self-stage-name"
                    className="mb-1 block text-zinc-400"
                  >
                    Stage / Artist Name
                  </label>
                  <input
                    id="self-stage-name"
                    type="text"
                    required
                    maxLength={80}
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value)}
                    placeholder="e.g., JayVee"
                    className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="self-genre"
                    className="mb-1 block text-zinc-400"
                  >
                    Primary Genre
                  </label>
                  <input
                    id="self-genre"
                    type="text"
                    required
                    maxLength={60}
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder="e.g., Hip-Hop / R&B"
                    className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="self-social"
                    className="mb-1 block text-zinc-400"
                  >
                    Primary Social Media URL
                  </label>
                  <input
                    id="self-social"
                    type="url"
                    required
                    maxLength={500}
                    value={socialUrl}
                    onChange={(e) => setSocialUrl(e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="self-booking-email"
                    className="mb-1 block text-zinc-400"
                  >
                    Public Booking Email (Optional)
                  </label>
                  <input
                    id="self-booking-email"
                    type="email"
                    maxLength={160}
                    value={bookingEmail}
                    onChange={(e) => setBookingEmail(e.target.value)}
                    placeholder="booking@yourartistbrand.com"
                    className="h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="self-bio"
                    className="mb-1 block text-zinc-400"
                  >
                    Short 3rd-Person Bio
                  </label>
                  <textarea
                    id="self-bio"
                    rows={3}
                    required
                    maxLength={1500}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Anchorage-based artist..."
                    className="w-full rounded-md border border-zinc-800 bg-black p-3 text-sm text-white placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || (mode === 'claim' && unclaimedArtists.length === 0)}
              className="w-full rounded-md bg-red-600 py-2.5 text-xs font-bold text-white transition-colors hover:bg-red-500 disabled:opacity-50"
            >
              {loading
                ? 'Connecting...'
                : mode === 'claim'
                ? 'Claim & Open My Artist Profile'
                : 'Launch My Artist Profile'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default ArtistOnboardingModal;
