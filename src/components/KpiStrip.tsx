import { motion } from 'motion/react';

interface KpiStripProps {
  totalHits: number;
  activeArtists: number;
  upcomingEvents: number;
  tier4Count: number;
  lastHitBumpAt: number;
}

export function KpiStrip({
  totalHits,
  activeArtists,
  upcomingEvents,
  tier4Count,
  lastHitBumpAt,
}: KpiStripProps) {
  const certifiedRate =
    activeArtists > 0 ? Math.round((tier4Count / activeArtists) * 100) : 0;

  return (
    <section
      aria-label="Platform key metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* KPI 1: Total Platform Hits */}
      <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-5">
        <p className="text-xs font-medium text-zinc-400">Total Platform Hits</p>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <motion.span
            key={lastHitBumpAt}
            initial={{ scale: lastHitBumpAt ? 1.04 : 1, color: lastHitBumpAt ? '#DC2626' : '#f4f4f5' }}
            animate={{ scale: 1, color: '#f4f4f5' }}
            transition={{ duration: 0.2 }}
            className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-100"
          >
            {totalHits.toLocaleString()}
          </motion.span>
          <span className="text-xs font-medium text-red-500 whitespace-nowrap">
            Live counter
          </span>
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Real-time profile views across The Attic
        </p>
      </div>

      {/* KPI 2: Active Artists Tracked */}
      <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-5">
        <p className="text-xs font-medium text-zinc-400">Active Artists Tracked</p>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-100">
            {activeArtists}
          </span>
          <span className="text-xs text-zinc-400 whitespace-nowrap">
            AK Talk roster
          </span>
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Ranked by movement hits &amp; tier progress
        </p>
      </div>

      {/* KPI 3: Upcoming Live Events */}
      <div className="rounded-lg border border-zinc-800 bg-[#09090B] p-5">
        <p className="text-xs font-medium text-zinc-400">Upcoming Live Events</p>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-100">
            {upcomingEvents}
          </span>
          <span className="text-xs text-zinc-400 whitespace-nowrap">
            Confirmed dates
          </span>
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Synced to Tier 2 Stage Ready checks
        </p>
      </div>

      {/* KPI 4: Industry Certified (Tier 4) */}
      <div className="rounded-lg border border-amber-500/30 bg-[#09090B] p-5">
        <p className="text-xs font-medium text-amber-400">
          Industry Certified (Tier 4)
        </p>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-amber-400">
            {tier4Count}
          </span>
          <span className="font-mono text-xs tabular-nums text-zinc-400 whitespace-nowrap">
            {certifiedRate}% of roster
          </span>
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          Verified photo &amp; cinema visual credits
        </p>
      </div>
    </section>
  );
}
