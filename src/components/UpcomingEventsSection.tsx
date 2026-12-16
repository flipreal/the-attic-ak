import { Calendar, ExternalLink, MapPin, Plus } from 'lucide-react';
import { sanitizeExternalUrl } from '../lib/firestoreRepository';
import type { UpcomingEvent } from '../types/attic';

interface UpcomingEventsSectionProps {
  events: UpcomingEvent[];
  onOpenAddEvent: () => void;
  onSelectArtist: (artistId: string) => void;
  searchQuery: string;
}

function formatEventDate(isoDate: string): { month: string; day: string; full: string } {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return { month: 'TBD', day: '--', full: isoDate };
  }
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const month = dateObj.toLocaleDateString('en-US', { month: 'short' });
  const day = String(parts[2]).padStart(2, '0');
  const full = dateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return { month, day, full };
}

export function UpcomingEventsSection({
  events,
  onOpenAddEvent,
  onSelectArtist,
  searchQuery,
}: UpcomingEventsSectionProps) {
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <section className="rounded-lg border border-zinc-800 bg-[#09090B] overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-zinc-100">
            Upcoming Artist Events Calendar
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Live shows across the AK Talk circuit · Verified dates automatically fulfill Tier 2 Stage Ready requirements
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddEvent}
          className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Upcoming Event</span>
        </button>
      </div>

      {/* Grid */}
      {sorted.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <Calendar className="h-8 w-8 text-zinc-600" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            {searchQuery
              ? `No upcoming shows match "${searchQuery}"`
              : 'No upcoming events scheduled yet'}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Submit a live showcase, open mic, or release party to appear on the calendar.
          </p>
          <button
            type="button"
            onClick={onOpenAddEvent}
            className="mt-4 rounded-md border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-semibold text-zinc-100 hover:border-red-600 hover:bg-red-600 transition-colors"
          >
            + Submit First Show Date
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
          {sorted.map((evt) => {
            const { month, day, full } = formatEventDate(evt.date);
            return (
              <article
                key={evt.id}
                className="flex flex-col justify-between rounded-md border border-zinc-800 bg-black p-4 transition-colors hover:border-zinc-700"
              >
                <div>
                  {/* Date & Artist Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectArtist(evt.artistId)}
                        className="text-xs font-semibold text-red-500 hover:text-red-400 transition-colors text-left"
                      >
                        {evt.artistName}
                      </button>
                      <h3 className="mt-1 text-sm font-semibold leading-snug text-zinc-100">
                        {evt.title}
                      </h3>
                    </div>
                    <div className="flex shrink-0 flex-col items-center rounded border border-zinc-800 bg-[#09090B] px-2.5 py-1.5 text-center">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        {month}
                      </span>
                      <span className="font-mono text-base font-bold leading-tight tabular-nums text-zinc-100">
                        {day}
                      </span>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="mt-4 space-y-1.5 text-xs text-zinc-400">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span className="font-mono tabular-nums text-zinc-300">
                        {full}
                        {evt.time ? ` · ${evt.time}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                      <span className="truncate">
                        {evt.venue}
                        {evt.city ? ` · ${evt.city}` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Action */}
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-900 pt-3">
                  <button
                    type="button"
                    onClick={() => onSelectArtist(evt.artistId)}
                    className="text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
                  >
                    Inspect Tier
                  </button>
                  {sanitizeExternalUrl(evt.ticketUrl) ? (
                    <a
                      href={sanitizeExternalUrl(evt.ticketUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-100 hover:text-red-500 transition-colors whitespace-nowrap"
                    >
                      <span>Tickets &amp; Info</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-xs text-zinc-500">Door Admission</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
