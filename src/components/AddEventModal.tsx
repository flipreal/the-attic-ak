import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { ArtistProfile, UpcomingEvent } from '../types/attic';

interface AddEventModalProps {
  isOpen: boolean;
  artists: ArtistProfile[];
  defaultArtistId?: string;
  onClose: () => void;
  onSubmit: (event: Omit<UpcomingEvent, 'id'>) => void;
}

export function AddEventModal({
  isOpen,
  artists,
  defaultArtistId,
  onClose,
  onSubmit,
}: AddEventModalProps) {
  const initialArtistId = defaultArtistId || artists[0]?.id || '';
  const [artistId, setArtistId] = useState(initialArtistId);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2027-02-20');
  const [time, setTime] = useState('8:30 PM AKST');
  const [venue, setVenue] = useState('');
  const [city, setCity] = useState('Anchorage, AK');
  const [ticketUrl, setTicketUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && defaultArtistId) {
      setArtistId(defaultArtistId);
    }
  }, [isOpen, defaultArtistId]);

  if (!isOpen) return null;

  const selectedArtist =
    artists.find((a) => a.id === artistId) ?? artists[0];

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedArtist) {
      setError('Please select an artist.');
      return;
    }
    if (!title.trim() || !date.trim() || !venue.trim()) {
      setError('Event title, show date, and venue are required.');
      return;
    }

    onSubmit({
      artistId: selectedArtist.id,
      artistName: selectedArtist.stageName,
      title: title.trim(),
      date: date.trim(),
      time: time.trim(),
      venue: venue.trim(),
      city: city.trim(),
      ticketUrl: ticketUrl.trim(),
    });

    setTitle('');
    setVenue('');
    setTicketUrl('');
    setError('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-event-modal-title"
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
              id="add-event-modal-title"
              className="font-display text-2xl font-bold tracking-wide text-zinc-100"
            >
              Add Upcoming Event
            </h2>
            <p className="text-xs text-zinc-400">
              Publishes to The Attic calendar and unlocks Tier 2 live date credit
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

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-md border border-red-600/40 bg-red-600/10 px-3 py-2 text-xs text-red-400">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="event-artist"
              className="block text-xs font-medium text-zinc-300"
            >
              Artist
            </label>
            <select
              id="event-artist"
              value={selectedArtist?.id ?? ''}
              onChange={(e) => setArtistId(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 focus:border-red-600 focus:outline-none"
            >
              {artists.map((artist) => (
                <option key={artist.id} value={artist.id}>
                  {artist.stageName}
                  {artist.genre ? ` (${artist.genre})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="event-title"
              className="block text-xs font-medium text-zinc-300"
            >
              Event Title
            </label>
            <input
              id="event-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., The Attic Live Showcase — Winter Cypher"
              className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-date"
                className="block text-xs font-medium text-zinc-300"
              >
                Show Date
              </label>
              <input
                id="event-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 font-mono text-sm text-zinc-100 focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="event-time"
                className="block text-xs font-medium text-zinc-300"
              >
                Doors / Set Time
              </label>
              <input
                id="event-time"
                type="text"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="8:30 PM AKST"
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-venue"
                className="block text-xs font-medium text-zinc-300"
              >
                Venue Name
              </label>
              <input
                id="event-venue"
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g., Williwaw Social"
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="event-city"
                className="block text-xs font-medium text-zinc-300"
              >
                City / State
              </label>
              <input
                id="event-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Anchorage, AK"
                className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="event-ticket-url"
              className="block text-xs font-medium text-zinc-300"
            >
              Ticket URL
            </label>
            <input
              id="event-ticket-url"
              type="url"
              value={ticketUrl}
              onChange={(e) => setTicketUrl(e.target.value)}
              placeholder="https://aktalk.net/tickets/..."
              className="mt-1.5 h-10 w-full rounded-md border border-zinc-800 bg-black px-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-red-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-zinc-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-zinc-800 bg-black px-4 py-2 text-xs font-medium text-zinc-300 hover:text-zinc-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-red-600 px-5 py-2 text-xs font-semibold text-white hover:bg-red-500 transition-colors"
            >
              Publish Event
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
