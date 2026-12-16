import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { countWords } from '../lib/tierEvaluator';
import type { ArtistProfile } from '../types/attic';

interface RegisterArtistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegister: (artist: Omit<ArtistProfile, 'id'>) => void;
}

export function RegisterArtistModal({
  isOpen,
  onClose,
  onRegister,
}: RegisterArtistModalProps) {
  const [stageName, setStageName] = useState('');
  const [genre, setGenre] = useState('Hip-Hop / Rap');
  const [hometown, setHometown] = useState('Anchorage, AK');
  const [bio, setBio] = useState('');
  const [socialUrl, setSocialUrl] = useState('');
  const [streamingUrl, setStreamingUrl] = useState('');
  const [bookingEmail, setBookingEmail] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const words = countWords(bio);
  const bioMeetsRange = words >= 100 && words <= 150;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!stageName.trim() || !genre.trim()) {
      setError('Stage name and primary genre are required.');
      return;
    }

    onRegister({
      stageName: stageName.trim(),
      genre: genre.trim(),
      hometown: hometown.trim() || 'Anchorage, AK',
      bio: bio.trim(),
      avatarUrl: '',
      hits: 1,
      socialLinks: socialUrl.trim()
        ? [{ platform: 'Instagram', url: socialUrl.trim() }]
        : [],
      streamingUrl: streamingUrl.trim(),
      bookingEmail: bookingEmail.trim(),
      epkUrl: '',
      pressPhotoKitUrl: '',
      videoUrl: '',
      verifiedCredits: [],
      joinedAt: new Date().toISOString().slice(0, 10),
    });

    setStageName('');
    setBio('');
    setSocialUrl('');
    setStreamingUrl('');
    setBookingEmail('');
    setError('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-artist-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-zinc-800 bg-[#09090B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <h2
              id="register-artist-title"
              className="font-display text-2xl font-bold tracking-wide text-zinc-100"
            >
              Register Artist to The Attic
            </h2>
            <p className="text-xs text-zinc-400">
              Adds the artist to the live leaderboard and starts their 4-Tier brand audit
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1.5 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-md border border-red-600/40 bg-red-600/10 px-3 py-2 text-xs text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-stage-name"
                className="block text-xs font-medium text-zinc-300"
              >
                Stage Name
              </label>
              <input
                id="reg-stage-name"
                type="text"
                required
                value={stageName}
                onChange={(e) => setStageName(e.target.value)}
                placeholder="e.g., Lyric Sage"
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="reg-genre"
                className="block text-xs font-medium text-zinc-300"
              >
                Genre
              </label>
              <input
                id="reg-genre"
                type="text"
                required
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Hip-Hop / R&B"
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-hometown"
                className="block text-xs font-medium text-zinc-300"
              >
                Hometown / Market
              </label>
              <input
                id="reg-hometown"
                type="text"
                value={hometown}
                onChange={(e) => setHometown(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="reg-social"
                className="block text-xs font-medium text-zinc-300"
              >
                Social Link (Instagram / YouTube)
              </label>
              <input
                id="reg-social"
                type="url"
                value={socialUrl}
                onChange={(e) => setSocialUrl(e.target.value)}
                placeholder="https://instagram.com/..."
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="reg-bio"
                className="text-xs font-medium text-zinc-300"
              >
                3rd-Person Bio (Tier 1 Target: 100–150 words)
              </label>
              <span
                className={`font-mono text-xs tabular-nums ${
                  bioMeetsRange ? 'text-zinc-200' : 'text-zinc-500'
                }`}
              >
                {words} words
              </span>
            </div>
            <textarea
              id="reg-bio"
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Write in third person (e.g., 'Lyric Sage is an Anchorage vocalist...')"
              className="mt-1.5 w-full rounded-md border border-zinc-800 bg-black p-3 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-streaming"
                className="block text-xs font-medium text-zinc-300"
              >
                Direct Streaming URL (Optional)
              </label>
              <input
                id="reg-streaming"
                type="url"
                value={streamingUrl}
                onChange={(e) => setStreamingUrl(e.target.value)}
                placeholder="https://open.spotify.com/..."
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="reg-booking"
                className="block text-xs font-medium text-zinc-300"
              >
                Booking Email (Optional)
              </label>
              <input
                id="reg-booking"
                type="email"
                value={bookingEmail}
                onChange={(e) => setBookingEmail(e.target.value)}
                placeholder="booking@artist.com"
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
            </div>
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
              Add to Roster
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
