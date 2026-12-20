import { Decimal } from 'decimal.js';
import { Asset, Transaction } from '../../../domain/entities/index.js';
import { mapAssetToResponse } from './asset.mapper.js';

const now = new Date('2026-12-20T00:00:00.000Z');

function tx(type: 'ACQUIRE' | 'DISPOSE', occurredAt: string): Transaction {
  return {
    id: `tx-${type}`,
    assetId: 'a1',
    type,
    unitPrice: new Decimal(1),
    quantity: new Decimal(1),
    currency: 'EUR',
    occurredAt: new Date(occurredAt),
    createdAt: now,
  } as unknown as Transaction;
}

function asset(disposed: boolean, transactions: Transaction[]): Asset {
  return new Asset(
    'a1', 'Car', null, disposed, 'at1', now, now, null, [], transactions,
  );
}

describe('mapAssetToResponse disposalDate', () => {
  it('exposes the DISPOSE transaction date', () => {
    const dto = mapAssetToResponse(
      asset(true, [tx('ACQUIRE', '2025-01-01'), tx('DISPOSE', '2026-12-20')]),
    );
    expect(dto.disposalDate).toBe('2026-12-20T00:00:00.000Z');
    expect(dto.acquisitionDate).toBe('2025-01-01T00:00:00.000Z');
  });

  it('is null for an asset still held', () => {
    const dto = mapAssetToResponse(asset(false, [tx('ACQUIRE', '2025-01-01')]));
    expect(dto.disposalDate).toBeNull();
  });
});
