'use client';

import type { CanonicalComparisonResult } from '@/types';
import { getComparisonStrategies } from '@/services/diffEngine';

const STRATEGIES = getComparisonStrategies().filter(strategy => strategy.id !== 'image-pixel-diff');

export default function StrategySelector({
  result,
  value,
  onChange,
}: {
  result: CanonicalComparisonResult | null;
  value: string;
  onChange: (value: string) => void;
}) {
  const selected = STRATEGIES.find(strategy => strategy.id === result?.selectedStrategy);
  const detected = result
    ? [...new Set(result.detectedTypes)].join(' + ')
    : 'waiting for input';

  return (
    <div className="flex min-w-0 items-center gap-2 rounded-lg border border-[var(--qzl-border)] bg-[var(--qzl-surface)] px-2 py-1">
      <span className="hidden truncate text-[10px] text-[var(--qzl-text-muted)] sm:inline" title={`Detected: ${detected}`}>
        Detected: <strong className="text-[var(--qzl-text)]">{detected}</strong>
        {selected ? <> · Using: <strong className="text-[var(--qzl-primary)]">{selected.label}</strong></> : null}
      </span>
      <label className="sr-only" htmlFor="comparison-strategy">Comparison strategy</label>
      <select
        id="comparison-strategy"
        value={value}
        onChange={event => onChange(event.target.value)}
        className="max-w-40 bg-transparent text-[11px] font-semibold text-[var(--qzl-text)] outline-none"
        title="Choose automatic detection or manually override the comparison strategy"
      >
        <option value="auto">Automatic</option>
        {STRATEGIES.map(strategy => (
          <option key={strategy.id} value={strategy.id}>{strategy.label}</option>
        ))}
      </select>
    </div>
  );
}
