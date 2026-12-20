import { test, expect } from '@playwright/test';

const API_BASE_URL = 'http://localhost:3000/api/v1';

function asset(id: string, group: string, entries: [string, string][], sale: string | null = null) {
  return {
    id, name: id, quantity: null, disposed: sale !== null, disposalDate: sale, assetTypeId: group,
    assetType: { id: group, code: group, label: group, group },
    categories: [], tags: [], transactions: [],
    snapshots: entries.map(([date, value]) => ({
      id: `${id}-${date}`, assetId: id, value, observedAt: `${date}T12:00:00.000Z`, createdAt: `${date}T12:00:00.000Z`,
    })),
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    currentValue: entries[0][1],
  };
}

test.use({ locale: 'en-US' });

test('shows the change since the previous entry period on both cards', async ({ page }) => {
  const assets = [
    asset('savings', 'SAVINGS', [['2026-12-20', '2100'], ['2026-12-19', '2090'], ['2026-11-18', '1000']]),
    asset('sold-car', 'PERSONAL_PROPERTY', [['2026-10-22', '1000']], '2026-12-20T00:00:00.000Z'),
    asset('loan', 'LIABILITIES', [['2026-11-18', '500']]),
  ];
  await page.route(`${API_BASE_URL}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/v1/assets') return route.fulfill({ json: assets });
    if (path === '/api/v1/portfolio-snapshots/current-value') {
      return route.fulfill({ json: { value: '1600', currency: 'EUR' } });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/');

  // Net worth: 1600 vs 2000 - 500 = 1500. Total assets: 2100 vs 1000 + 1000 (sold car still held).
  const changes = page.getByText('vs Nov 18, 2026');
  await expect(changes).toHaveCount(2);
  await expect(changes.nth(0)).toContainText('6.7%');
  await expect(changes.nth(0)).toHaveAttribute('title', '+€100 since Nov 18, 2026');
  await expect(changes.nth(1)).toContainText('5.0%');
  await expect(page.locator('a', { hasText: 'Total Liabilities' })).not.toContainText('vs');
});
