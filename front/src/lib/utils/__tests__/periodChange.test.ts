import Decimal from 'decimal.js';
import { computeChange, getPreviousPeriodReference } from '../periodChange';
import type { Asset } from '../../types';

type Entry = [date: string, value: string];

let seq = 0;
function asset(entries: Entry[], options: { group?: string; disposed?: boolean; disposalDate?: string | null } = {}): Asset {
  const id = `a${++seq}`;
  return {
    id,
    name: id,
    quantity: null,
    disposed: options.disposed ?? false,
    disposalDate: options.disposalDate ?? null,
    assetTypeId: 'at',
    assetType: { id: 'at', code: 'X', label: 'X', group: options.group ?? 'FINANCIAL' },
    categories: [],
    tags: [],
    transactions: [],
    snapshots: entries.map(([date, value], i) => ({
      id: `${id}-${i}`, assetId: id, value, observedAt: `${date}T00:00:00.000Z`, createdAt: '',
    })),
    createdAt: '',
    updatedAt: '',
    currentValue: null,
  };
}

function reference(assets: Asset[]) {
  const ref = getPreviousPeriodReference(assets);
  return ref && { date: ref.date.slice(0, 10), netWorth: ref.netWorth.toString(), totalAssets: ref.totalAssets.toString() };
}

describe('getPreviousPeriodReference', () => {
  it('uses the previous month entry', () => {
    expect(reference([asset([['2026-12-20', '110'], ['2026-11-18', '100']])]))
      .toEqual({ date: '2026-11-18', netWorth: '100', totalAssets: '100' });
  });

  it('treats entries on several days of one month as a single period', () => {
    expect(reference([
      asset([['2026-05-10', '100'], ['2026-06-11', '120']]),
      asset([['2026-05-10', '10'], ['2026-06-12', '20']]),
    ])).toEqual({ date: '2026-05-10', netWorth: '110', totalAssets: '110' });
  });

  it('uses the last entry date when the previous period spans several days', () => {
    expect(reference([
      asset([['2026-07-15', '100'], ['2026-08-11', '130']]),
      asset([['2026-07-17', '50'], ['2026-08-11', '50']]),
    ])).toEqual({ date: '2026-07-17', netWorth: '150', totalAssets: '150' });
  });

  it('skips months without entries', () => {
    expect(reference([asset([['2026-01-30', '90'], ['2026-03-06', '100']])])?.date).toBe('2026-01-30');
  });

  it('compares January with December of the previous year', () => {
    expect(reference([asset([['2025-12-30', '90'], ['2026-01-30', '100']])])?.date).toBe('2025-12-30');
  });

  it('carries forward the last known value of an asset without an entry', () => {
    expect(reference([
      asset([['2026-11-18', '100'], ['2026-12-20', '110']]),
      asset([['2026-03-01', '40']]),
    ])?.netWorth).toBe('140');
  });

  it('counts an asset acquired since then as zero', () => {
    expect(reference([
      asset([['2026-11-18', '100']]),
      asset([['2026-12-05', '500']]),
    ])?.totalAssets).toBe('100');
  });

  it('subtracts liabilities from net worth and leaves them out of total assets', () => {
    expect(reference([
      asset([['2026-11-18', '100'], ['2026-12-20', '110']]),
      asset([['2026-11-18', '30']], { group: 'LIABILITIES' }),
    ])).toEqual({ date: '2026-11-18', netWorth: '70', totalAssets: '100' });
  });

  it.each([
    ['after the reference date', '2026-12-20', '150'],
    ['on the reference date', '2026-11-18', '100'],
    ['before the reference date', '2026-11-01', '100'],
    ['at an unknown date', null, '100'],
  ])('handles an asset sold %s', (_label, day, expected) => {
    expect(reference([
      asset([['2026-11-18', '100'], ['2026-12-20', '110']]),
      asset([['2026-10-22', '50']], { disposed: true, disposalDate: day && `${day}T00:00:00.000Z` }),
    ])?.totalAssets).toBe(expected);
  });

  it('keeps decimal precision', () => {
    expect(reference([
      asset([['2026-11-18', '0.1'], ['2026-12-20', '1']]),
      asset([['2026-11-18', '0.2']]),
    ])?.netWorth).toBe('0.3');
  });

  it('returns null without an earlier period', () => {
    expect(getPreviousPeriodReference([])).toBeNull();
    expect(getPreviousPeriodReference([asset([])])).toBeNull();
    expect(getPreviousPeriodReference([asset([['2026-12-01', '1'], ['2026-12-20', '2']])])).toBeNull();
  });
});

describe('computeChange', () => {
  it('returns the signed amount and ratio', () => {
    const rise = computeChange('102.4', new Decimal(100));
    expect(rise?.amount.toString()).toBe('2.4');
    expect(rise?.ratio.toString()).toBe('0.024');
    expect(computeChange(99, new Decimal(100))?.ratio.toString()).toBe('-0.01');
  });

  it('reports a fall above 100% when the value turns negative', () => {
    expect(computeChange('-50', new Decimal(100))?.ratio.toString()).toBe('-1.5');
  });

  it('returns null when the ratio is meaningless', () => {
    expect(computeChange('100', new Decimal(0))).toBeNull();
    expect(computeChange('100', new Decimal(-10))).toBeNull();
    expect(computeChange(null, new Decimal(100))).toBeNull();
  });
});
