import { Award } from 'lucide-react';
import type { TierLevel } from '../types/attic';

interface TierBadgeProps {
  tier: TierLevel;
  compact?: boolean;
}

const TIER_LABELS: Record<TierLevel, { code: string; label: string }> = {
  0: { code: 'Pre-Tier', label: 'Onboarding' },
  1: { code: 'Tier 1', label: 'Starter / Demo' },
  2: { code: 'Tier 2', label: 'Stage Ready' },
  3: { code: 'Tier 3', label: 'Press & EPK' },
  4: { code: 'Tier 4', label: 'Industry Certified' },
};

export function TierBadge({ tier, compact = false }: TierBadgeProps) {
  const { code, label } = TIER_LABELS[tier];

  if (tier === 4) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-400">
        <Award className="h-3.5 w-3.5 shrink-0 text-amber-400" />
        <span>{compact ? 'Tier 4 · Certified' : `${code} · ${label}`}</span>
      </span>
    );
  }

  if (tier === 3) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-zinc-100">
        <span className="font-mono text-red-500">{code}</span>
        <span className="text-zinc-600" aria-hidden="true">·</span>
        <span className="text-zinc-300">{label}</span>
      </span>
    );
  }

  if (tier === 2) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-zinc-300">
        <span className="font-mono text-zinc-200">{code}</span>
        <span className="text-zinc-600" aria-hidden="true">·</span>
        <span className="text-zinc-400">{label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-zinc-400">
      <span className="font-mono text-zinc-400">{code}</span>
      <span className="text-zinc-700" aria-hidden="true">·</span>
      <span className="text-zinc-500">{label}</span>
    </span>
  );
}
