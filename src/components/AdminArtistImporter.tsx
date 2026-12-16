import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  RefreshCw,
  Search,
  UserPlus,
} from 'lucide-react';
import type { AKTalkDirectoryProfile, ArtistProfile } from '../types/attic';
import { ArtistAvatar } from './ArtistAvatar';

interface AdminArtistImporterProps {
  existingArtists: ArtistProfile[];
  directoryProfiles: AKTalkDirectoryProfile[];
  isLiveMode: boolean;
  canManage: boolean;
  onImportSingle: (entry: AKTalkDirectoryProfile) => Promise<void>;
  onBatchImport: (entries: AKTalkDirectoryProfile[]) => Promise<void>;
}

const ARTIST_CATEGORY_KEYWORDS = [
  'artist',
  'musician',
  'rapper',
  'singer',
  'dj',
  'producer',
  'band',
];

function normalizeIdKey(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 64);
}

export function AdminArtistImporter({
  existingArtists,
  directoryProfiles,
  isLiveMode,
  canManage,
  onImportSingle,
  onBatchImport,
}: AdminArtistImporterProps) {
  const [filterText, setFilterText] = useState('');
  const [onlyArtistsCategory, setOnlyArtistsCategory] = useState(true);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [batchImporting, setBatchImporting] = useState(false);

  // Track which AK Talk IDs or stage names are already in The Attic's `artists` roster
  const existingLookup = useMemo(() => {
    const ids = new Set<string>();
    const names = new Set<string>();
    existingArtists.forEach((a) => {
      ids.add(a.id);
      ids.add(normalizeIdKey(a.id));
      if (a.stageName) names.add(a.stageName.trim().toLowerCase());
    });
    return { ids, names };
  }, [existingArtists]);

  const isAlreadyImported = (entry: AKTalkDirectoryProfile) => {
    const displayName = (entry.businessOrStageName || entry.name || '')
      .trim()
      .toLowerCase();
    return (
      existingLookup.ids.has(entry.id) ||
      existingLookup.ids.has(normalizeIdKey(entry.id)) ||
      (Boolean(displayName) && existingLookup.names.has(displayName))
    );
  };

  const filteredDirectory = useMemo(() => {
    const term = filterText.trim().toLowerCase();
    return directoryProfiles.filter((entry) => {
      const displayName = entry.businessOrStageName || entry.name || '';
      const cat = (entry.category || '').toLowerCase();

      if (
        onlyArtistsCategory &&
        cat &&
        !ARTIST_CATEGORY_KEYWORDS.some((k) => cat.includes(k))
      ) {
        return false;
      }

      if (!term) return true;
      return (
        displayName.toLowerCase().includes(term) ||
        (entry.genre || '').toLowerCase().includes(term) ||
        (entry.category || '').toLowerCase().includes(term) ||
        (entry.bookingEmail || entry.email || '').toLowerCase().includes(term)
      );
    });
  }, [directoryProfiles, filterText, onlyArtistsCategory]);

  const unimportedList = useMemo(
    () => filteredDirectory.filter((entry) => !isAlreadyImported(entry)),
    [filteredDirectory, existingLookup]
  );

  const handleSingleClick = async (entry: AKTalkDirectoryProfile) => {
    if (!canManage) return;
    setImportingId(entry.id);
    try {
      await onImportSingle(entry);
    } finally {
      setImportingId(null);
    }
  };

  const handleBatchClick = async () => {
    if (!canManage || unimportedList.length === 0) return;
    setBatchImporting(true);
    try {
      await onBatchImport(unimportedList);
    } finally {
      setBatchImporting(false);
    }
  };

  return (
    <section className="space-y-4 rounded-lg border border-zinc-800 bg-[#09090B] p-5 text-xs text-zinc-200">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-bold tracking-wide text-white">
            <Database className="h-4 w-4 text-red-500" />
            <span>AKTalk.net Direct Artist Importer</span>
          </h2>
          <p className="mt-0.5 text-zinc-400">
            Pulls live submissions from{' '}
            <code className="font-mono text-zinc-300">directory_profiles</code>{' '}
            into The Attic without duplicates
          </p>
        </div>

        <button
          type="button"
          disabled={!canManage || batchImporting || unimportedList.length === 0}
          onClick={() => void handleBatchClick()}
          className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-red-500 disabled:opacity-40 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>
            {batchImporting
              ? 'Importing...'
              : `Import All New (${unimportedList.length})`}
          </span>
        </button>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter AK Talk directory..."
            className="h-9 w-full rounded-md border border-zinc-800 bg-black pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-red-600 focus:outline-none"
          />
        </div>

        <label className="inline-flex cursor-pointer select-none items-center gap-2 text-zinc-300">
          <input
            type="checkbox"
            checked={onlyArtistsCategory}
            onChange={(e) => setOnlyArtistsCategory(e.target.checked)}
            className="rounded border-zinc-700 bg-black text-red-600 accent-red-600 focus:ring-red-600"
          />
          <span>
            Show Artist / Musician entries only (hide general businesses)
          </span>
        </label>
      </div>

      {/* Directory Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-800 text-[11px] uppercase tracking-wider text-zinc-400">
              <th className="py-2.5 pr-3">AK Talk Entry</th>
              <th className="px-3 py-2.5">Category / Genre</th>
              <th className="px-3 py-2.5">Email / Social</th>
              <th className="py-2.5 pl-3 text-right">Sync Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-900">
            {filteredDirectory.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-8 text-center text-zinc-500">
                  {!isLiveMode ? (
                    <span>
                      Sign in as Admin to stream live submissions from{' '}
                      <code className="font-mono text-zinc-400">
                        directory_profiles
                      </code>
                      .
                    </span>
                  ) : (
                    <span>
                      No matching entries found in{' '}
                      <code className="font-mono text-zinc-400">
                        directory_profiles
                      </code>
                      .
                    </span>
                  )}
                </td>
              </tr>
            ) : (
              filteredDirectory.map((entry) => {
                const imported = isAlreadyImported(entry);
                const displayName =
                  entry.businessOrStageName || entry.name || 'Unnamed Artist';
                const avatarSrc = entry.avatarUrl || entry.photoUrl || '';

                return (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-zinc-900/40"
                  >
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        <ArtistAvatar
                          src={avatarSrc}
                          name={displayName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-bold text-white">
                            {displayName}
                          </p>
                          <p className="font-mono text-[11px] text-zinc-500">
                            ID: {entry.id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3 text-zinc-300">
                      {entry.genre || entry.category || '—'}
                    </td>

                    <td className="px-3 py-3 text-zinc-400">
                      <p className="max-w-[200px] truncate">
                        {entry.bookingEmail || entry.email || 'No email'}
                      </p>
                      <p className="max-w-[200px] truncate text-[11px] text-zinc-500">
                        {entry.instagram || entry.socialUrl || 'No social link'}
                      </p>
                    </td>

                    <td className="py-3 pl-3 text-right">
                      {imported ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-400 whitespace-nowrap">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Synced to The Attic</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={
                            !canManage ||
                            batchImporting ||
                            importingId === entry.id
                          }
                          onClick={() => void handleSingleClick(entry)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-3 py-1.5 font-semibold text-white transition-colors hover:border-red-600 hover:bg-red-600 disabled:opacity-50 whitespace-nowrap"
                        >
                          {importingId === entry.id ? (
                            <>
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                              <span>Pulling...</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3.5 w-3.5 text-red-400" />
                              <span>Pull to The Attic</span>
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default AdminArtistImporter;
