import { useState } from 'react';
import { LogOut, Search, UserCheck, UserPlus, X } from 'lucide-react';
import { ATTIC_LOGO_URL } from '../data/seedData';
import type { ActiveTab } from '../types/attic';

interface HeaderNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  counts: {
    artists: number;
    events: number;
    pendingAdmin: number;
  };
  authUser: {
    displayName: string | null;
    email: string | null;
  } | null;
  isAdmin: boolean;
  showAdminTab: boolean;
  authBusy: boolean;
  hasClaimedProfile: boolean;
  onOpenArtistPortal: () => void;
  onOpenMyProfile: () => void;
  onSignOut: () => void;
}

const BASE_NAV_TABS: { id: ActiveTab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'directory', label: 'Artist Directory' },
  { id: 'events', label: 'Upcoming Events' },
  { id: 'coach', label: 'Brand Coach (Tiers)' },
];

export function HeaderNav({
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  counts,
  authUser,
  isAdmin,
  showAdminTab,
  authBusy,
  hasClaimedProfile,
  onOpenArtistPortal,
  onOpenMyProfile,
  onSignOut,
}: HeaderNavProps) {
  const [logoError, setLogoError] = useState(false);

  const accountTitle = authUser
    ? isAdmin
      ? 'Admin: Elmottis Nelson'
      : authUser.displayName || authUser.email || 'Signed-in Artist'
    : 'Admin: Elmottis Nelson';

  const accountSubtitle = authUser
    ? isAdmin
      ? 'Firebase Live · Admin'
      : 'Firebase Live · Member'
    : 'AK Talk Ecosystem';

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800 bg-black/95 backdrop-blur-sm">
      {/* Primary Top Row */}
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:flex-nowrap lg:gap-8">
        {/* Left: The Attic Logo & Platform Label */}
        <button
          type="button"
          onClick={() => onTabChange('dashboard')}
          className="flex items-center gap-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 rounded-md shrink-0"
        >
          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-md border border-zinc-800 bg-black flex items-center justify-center">
            {!logoError ? (
              <img
                src={ATTIC_LOGO_URL}
                alt="The Attic — Rhythm & Flows logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-display text-lg font-bold tracking-tight text-zinc-100">
                TA
              </span>
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold leading-none tracking-wide text-zinc-100 whitespace-nowrap">
                THE ATTIC
              </span>
              <span className="hidden sm:inline text-xs font-medium tracking-wider text-red-500 whitespace-nowrap">
                Rhythm &amp; Flows
              </span>
            </div>
            <p className="mt-0.5 text-[11px] font-medium text-zinc-400 whitespace-nowrap">
              Artist Movement &amp; Marketing Platform
            </p>
          </div>
        </button>

        {/* Center: Live Global Search */}
        <div className="order-3 w-full lg:order-2 lg:max-w-md lg:flex-1">
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search artists, genres, venues..."
              aria-label="Search artists, genres, venues"
              className="h-10 w-full rounded-md border border-zinc-800 bg-[#09090B] pl-9 pr-9 text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors focus:border-red-600 focus:outline-none focus:ring-1 focus:ring-red-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-200 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Admin Identity & Artist Portal / Auth Controls */}
        <div className="order-2 flex items-center gap-2.5 shrink-0 lg:order-3">
          <div className="hidden sm:block text-right mr-1">
            <p className="text-xs font-medium text-zinc-200 whitespace-nowrap">
              {accountTitle}
            </p>
            <p className="text-[11px] text-zinc-500 whitespace-nowrap">
              {accountSubtitle}
            </p>
          </div>
          {authUser ? (
            <>
              {hasClaimedProfile ? (
                <button
                  type="button"
                  onClick={onOpenMyProfile}
                  className="inline-flex items-center gap-1.5 rounded-md border border-red-600/60 bg-red-600/15 px-3 py-2 text-xs font-semibold text-red-400 transition-colors hover:bg-red-600 hover:text-white whitespace-nowrap shrink-0"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>My Profile</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenArtistPortal}
                  className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-black px-3 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-red-600 hover:text-white whitespace-nowrap shrink-0"
                >
                  <UserPlus className="h-3.5 w-3.5 text-red-500" />
                  <span>Connect Profile</span>
                </button>
              )}
              <button
                type="button"
                disabled={authBusy}
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-[#09090B] px-3 py-2 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={authBusy}
              onClick={onOpenArtistPortal}
              className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>{authBusy ? 'Connecting...' : 'Artist Portal'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs Row */}
      <nav
        aria-label="Primary workspace navigation"
        className="border-t border-zinc-900 bg-black"
      >
        <div className="mx-auto flex max-w-[1440px] items-center gap-1 overflow-x-auto px-4 sm:px-6">
          {(showAdminTab
            ? [...BASE_NAV_TABS, { id: 'admin' as const, label: 'Admin Portal' }]
            : BASE_NAV_TABS
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            const suffix =
              tab.id === 'directory'
                ? counts.artists
                : tab.id === 'events'
                ? counts.events
                : tab.id === 'admin' && counts.pendingAdmin > 0
                ? counts.pendingAdmin
                : null;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`relative flex items-center gap-2 whitespace-nowrap shrink-0 px-3.5 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 ${
                  isActive
                    ? 'text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <span>{tab.label}</span>
                {suffix !== null && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      tab.id === 'admin' ? 'text-amber-400 font-semibold' : 'text-zinc-500'
                    }`}
                  >
                    {suffix}
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-red-600"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
