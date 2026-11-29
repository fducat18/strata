import { test, expect } from '@playwright/test';

let backendOk = false;
test.beforeAll(async ({ request }) => {
  try {
    const res = await request.get('http://localhost:3000/api/v1/assets', { timeout: 2000 });
    backendOk = res.ok();
  } catch {
    backendOk = false;
  }
});

test('export downloads a JSON file (skipped if backend is down)', async ({ page }) => {
  test.skip(!backendOk, 'Backend not reachable — export needs API');
  await page.goto('/settings');
  const exportBtn = page.getByRole('button', { name: /Export backup as JSON/i });
  await expect(exportBtn).toBeVisible();
  await page.waitForLoadState('networkidle');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    exportBtn.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^strata-backup-\d{4}-\d{2}-\d{2}\.json$/);
});

test('export CSV downloads a zip file (skipped if backend is down)', async ({ page }) => {
  test.skip(!backendOk, 'Backend not reachable — export needs API');
  await page.goto('/settings');
  const exportBtn = page.getByRole('button', { name: /Export backup as CSV zip/i });
  await expect(exportBtn).toBeVisible();
  await page.waitForLoadState('networkidle');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    exportBtn.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^strata-backup-\d{4}-\d{2}-\d{2}\.zip$/);
});

test('export xlsx downloads an Excel file (skipped if backend is down)', async ({ page }) => {
  test.skip(!backendOk, 'Backend not reachable — export needs API');
  await page.goto('/settings');
  const exportBtn = page.getByRole('button', { name: /Export backup as Excel/i });
  await expect(exportBtn).toBeVisible();
  await page.waitForLoadState('networkidle');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    exportBtn.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^strata-backup-\d{4}-\d{2}-\d{2}\.xlsx$/);
});

test('import opens confirm dialog with parsed counts', async ({ page }) => {
  // No backend needed for parse/preview step.
  await page.goto('/settings');
  const importBtn = page.getByRole('button', { name: /Import backup from JSON/i });
  await expect(importBtn).toBeVisible();
  await page.waitForLoadState('networkidle');
  const fileChooserPromise = page.waitForEvent('filechooser');
  await importBtn.click();
  const chooser = await fileChooserPromise;
  // Backup format: { schemaVersion, data: { assets, categories, tags, assetTypes } }
  const payload = JSON.stringify({
    schemaVersion: '1',
    data: { assets: [{}, {}], categories: [{}], tags: [{}, {}, {}], assetTypes: [] },
  });
  await chooser.setFiles({
    name: 'fake-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(payload),
  });
  await expect(page.getByText(/2 assets/)).toBeVisible();
  await expect(page.getByText(/3 tags/)).toBeVisible();
});
