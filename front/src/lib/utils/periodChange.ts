import Decimal from 'decimal.js';
import { toDecimal, type MoneyInput } from '../format';
import type { Asset } from '../types';

const LIABILITY_GROUP = 'LIABILITIES';

export interface PeriodReference {
  /** ISO date of the last entry of the previous period. */
  date: string;
  netWorth: Decimal;
  totalAssets: Decimal;
}

/** Snapshot dates are stored as UTC midnight, so the month is read in UTC. */
function monthIndex(time: number): number {
  const d = new Date(time);
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

function isHeldAt(asset: Asset, time: number): boolean {
  if (!asset.disposed) return true;
  return !!asset.disposalDate && new Date(asset.disposalDate).getTime() > time;
}

function valueAt(asset: Asset, time: number): Decimal {
  let latestTime = -Infinity;
  let latestValue: string | null = null;
  for (const snapshot of asset.snapshots ?? []) {
    const observed = new Date(snapshot.observedAt).getTime();
    if (observed <= time && observed > latestTime) {
      latestTime = observed;
      latestValue = snapshot.value;
    }
  }
  return toDecimal(latestValue) ?? new Decimal(0);
}

/**
 * Totals at the previous entry period: the last entry made in an earlier
 * calendar month than the most recent entry. Assets without an entry then keep
 * their last known value; assets sold since then are still counted.
 */
export function getPreviousPeriodReference(assets: Asset[]): PeriodReference | null {
  const times = assets.flatMap((a) => (a.snapshots ?? []).map((s) => new Date(s.observedAt).getTime()));
  if (times.length === 0) return null;

  const latestMonth = monthIndex(times.reduce((a, b) => Math.max(a, b)));
  const earlier = times.filter((t) => monthIndex(t) < latestMonth);
  if (earlier.length === 0) return null;
  const referenceTime = earlier.reduce((a, b) => Math.max(a, b));

  let totalAssets = new Decimal(0);
  let totalLiabilities = new Decimal(0);
  for (const asset of assets) {
    if (!isHeldAt(asset, referenceTime)) continue;
    const value = valueAt(asset, referenceTime);
    if (asset.assetType?.group === LIABILITY_GROUP) totalLiabilities = totalLiabilities.plus(value);
    else totalAssets = totalAssets.plus(value);
  }

  return {
    date: new Date(referenceTime).toISOString(),
    netWorth: totalAssets.minus(totalLiabilities),
    totalAssets,
  };
}

/** Change against a reference, or null when a percentage would be meaningless. */
export function computeChange(
  current: MoneyInput,
  reference: Decimal,
): { amount: Decimal; ratio: Decimal } | null {
  const value = toDecimal(current);
  if (!value || reference.lte(0)) return null;
  const amount = value.minus(reference);
  return { amount, ratio: amount.div(reference) };
}
