import {
  AKTALK_CATALOG_ARTISTS,
  AKTALK_CATALOG_EVENTS,
  SEED_ARTISTS,
  SEED_EVENTS,
} from '../data/seedData';
import type { ArtistProfile, UpcomingEvent } from '../types/attic';

const ARTISTS_STORAGE_KEY = 'the_attic_artists_v1';
const EVENTS_STORAGE_KEY = 'the_attic_events_v1';
const HIT_COOLDOWNS_STORAGE_KEY = 'the_attic_hit_cooldowns_v1';

export const HIT_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours per artist per viewer

export type HitCooldownMap = Record<string, number>;

export function getHitCooldownKey(scope: string, artistId: string): string {
  return `${scope}:${artistId}`;
}

export function isHitWithinCooldown(
  cooldowns: HitCooldownMap,
  scope: string,
  artistId: string,
  nowMs: number = Date.now()
): boolean {
  const lastHit = cooldowns[getHitCooldownKey(scope, artistId)];
  if (!lastHit) return false;
  return nowMs - lastHit < HIT_COOLDOWN_MS;
}

/**
 * Local preview storage & client-side 24-hour hit cooldown cache.
 */
export const atticStore = {
  loadArtists(): ArtistProfile[] {
    try {
      const raw = localStorage.getItem(ARTISTS_STORAGE_KEY);
      if (!raw) return SEED_ARTISTS;
      const parsed = JSON.parse(raw) as ArtistProfile[];
      if (!Array.isArray(parsed) || parsed.length === 0) return SEED_ARTISTS;
      const catalogById = new Map(AKTALK_CATALOG_ARTISTS.map((a) => [a.id, a]));
      const upgraded = parsed.map((artist) => {
        const catalogMatch = catalogById.get(artist.id);
        const hasPlaceholder =
          !artist.avatarUrl?.trim() || artist.avatarUrl.includes('placehold.co');
        if (
          catalogMatch &&
          hasPlaceholder &&
          catalogMatch.avatarUrl &&
          !catalogMatch.avatarUrl.includes('placehold.co')
        ) {
          return { ...artist, avatarUrl: catalogMatch.avatarUrl };
        }
        return artist;
      });
      const existingIds = new Set(upgraded.map((a) => a.id));
      const missingCatalog = AKTALK_CATALOG_ARTISTS.filter(
        (a) => !existingIds.has(a.id)
      );
      return missingCatalog.length > 0
        ? [...upgraded, ...missingCatalog]
        : upgraded;
    } catch {
      return SEED_ARTISTS;
    }
  },

  saveArtists(artists: ArtistProfile[]): void {
    try {
      localStorage.setItem(ARTISTS_STORAGE_KEY, JSON.stringify(artists));
    } catch {
      // Ignore storage quota issues in restricted iframes
    }
  },

  loadEvents(): UpcomingEvent[] {
    try {
      const raw = localStorage.getItem(EVENTS_STORAGE_KEY);
      if (!raw) return SEED_EVENTS;
      const parsed = JSON.parse(raw) as UpcomingEvent[];
      if (!Array.isArray(parsed)) return SEED_EVENTS;
      const existingIds = new Set(parsed.map((e) => e.id));
      const missingCatalog = AKTALK_CATALOG_EVENTS.filter(
        (e) => !existingIds.has(e.id)
      );
      return missingCatalog.length > 0 ? [...parsed, ...missingCatalog] : parsed;
    } catch {
      return SEED_EVENTS;
    }
  },

  saveEvents(events: UpcomingEvent[]): void {
    try {
      localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(events));
    } catch {
      // Ignore storage quota issues in restricted iframes
    }
  },

  loadHitCooldowns(): HitCooldownMap {
    try {
      const raw = localStorage.getItem(HIT_COOLDOWNS_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as HitCooldownMap;
      if (!parsed || typeof parsed !== 'object') return {};
      const now = Date.now();
      const active: HitCooldownMap = {};
      for (const [key, ts] of Object.entries(parsed)) {
        if (typeof ts === 'number' && now - ts < HIT_COOLDOWN_MS) {
          active[key] = ts;
        }
      }
      return active;
    } catch {
      return {};
    }
  },

  saveHitCooldowns(cooldowns: HitCooldownMap): void {
    try {
      localStorage.setItem(HIT_COOLDOWNS_STORAGE_KEY, JSON.stringify(cooldowns));
    } catch {
      // Ignore storage quota issues
    }
  },

  resetToSeed(): { artists: ArtistProfile[]; events: UpcomingEvent[] } {
    localStorage.removeItem(ARTISTS_STORAGE_KEY);
    localStorage.removeItem(EVENTS_STORAGE_KEY);
    localStorage.removeItem(HIT_COOLDOWNS_STORAGE_KEY);
    return { artists: SEED_ARTISTS, events: SEED_EVENTS };
  },
};
