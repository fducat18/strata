// Photographs the real app for the film. Run from docs/: npm run film:capture
// Writes shots/*.png (not committed) and layout.json, the position of what the film points at.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SCENARIO, startApp } from './app.mjs';

const { chromium } = createRequire(new URL('../../../front/package.json', import.meta.url))('@playwright/test');
const shots = fileURLToPath(new URL('shots', import.meta.url));
const SCALE = 3;
const VIEW = { width: 1200, height: 900 };

await rm(shots, { recursive: true, force: true });
await mkdir(shots, { recursive: true });
const app = await startApp();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: SCALE, locale: 'en-US', colorScheme: 'dark' });
  // The film must only ever see the temporary instance.
  await page.route('**', (route) => {
    const url = route.request().url();
    return url.startsWith(`${app.site}/`) || url.startsWith(`${app.api}/`) ? route.continue() : route.abort();
  });
  await page.addInitScript((api) => {
    localStorage.setItem('STRATA_DESKTOP_BACKEND_URL', api);
    localStorage.setItem('strata.theme', 'dark');
  }, app.api);

  const rect = async (locator) => {
    const { x, y, width, height } = await locator.boundingBox();
    return [x, y, width, height].map((v) => Math.round(v * 100) / 100);
  };
  const shot = (name, clip) => page.screenshot({
    path: `${shots}/${name}.png`, animations: 'disabled', ...(clip && { clip: { x: clip[0], y: clip[1], width: clip[2], height: clip[3] } }),
  });
  const settle = () => page.waitForTimeout(1900); // the app's own chart animation lasts 1.5 s
  const hideSeries = () => page.addStyleTag({ content: '.recharts-area, .recharts-line, .recharts-area-dots { visibility: hidden }' });
  const card = (title) => page.locator('[class*="rounded"]').filter({ has: page.getByText(title, { exact: true }) }).last();
  const layout = { scale: SCALE, view: VIEW };

  // ---- dashboard ----
  await page.goto(`${app.site}/app/`);
  await page.getByText('€338,000').waitFor();
  await settle();
  await page.mouse.move(5, 5);
  const surface = page.locator('svg.recharts-surface').first();
  const plot = async () => rect(surface.locator('.recharts-cartesian-grid'));
  await shot('worth');
  layout.worth = {
    cards: { net: await rect(card('Assets minus liabilities')), assets: await rect(card('Total Assets')), debts: await rect(card('Total Liabilities')) },
    amounts: { net: await rect(page.getByText('€236,000').first()), assets: await rect(page.getByText('€338,000').first()), debts: await rect(page.getByText('€102,000').first()) },
    history: await rect(card('Net Worth History')),
    byCategory: await rect(page.getByText('By Category', { exact: true })),
    plot: await plot(),
  };
  let style = await hideSeries();
  await shot('worth-empty');
  await style.evaluate((el) => el.remove());

  // One picture per data point of the history, with the app's own tooltip.
  const [px, py, pw, ph] = layout.worth.plot;
  const [hx, , hw] = layout.worth.history;
  const tipArea = [hx + 1, py - 8, hw - 2, ph + 16];
  layout.worth.tips = { area: tipArea, points: [] };
  for (let i = 4; i <= 40; i++) {
    const x = px + (pw * i) / 40;
    await page.mouse.move(Math.min(x, px + pw - 0.5), py + ph * 0.55);
    await page.waitForTimeout(450); // the tooltip glides to its place
    await shot(`tip-${i}`, tipArea);
    layout.worth.tips.points.push(i);
  }

  await page.mouse.move(5, 5);
  await page.getByText('By Category', { exact: true }).click();
  await page.mouse.move(5, 5);
  await settle();
  await shot('category');
  layout.category = { plot: await plot(), history: await rect(card('Net Worth History')) };
  style = await hideSeries();
  await shot('category-empty');

  // ---- financing ----
  await page.setViewportSize({ width: VIEW.width, height: 1750 });
  await page.goto(`${app.site}/app/financing/`);
  const row = page.getByText(SCENARIO, { exact: true }).first();
  await row.waitFor();
  await page.waitForTimeout(500);
  await shot('financing');
  layout.financing = { row: await rect(row) };
  await row.click();
  await page.getByText('Scenario comparison').waitFor();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(500);
  await shot('comparison');
  const cells = async (label) => {
    const line = page.locator('tr').filter({ has: page.getByText(label, { exact: true }) });
    return Promise.all([0, 1, 2].map(async (i) => rect(line.locator('td').nth((await line.locator('td').count()) - 3 + i))));
  };
  layout.comparison = {
    table: await rect(page.locator('table').first()),
    head: await Promise.all([1, 2, 3].map((i) => rect(page.locator('table').first().locator('th').nth(i)))),
    cost: await cells('Financing Cost'),
    reserve: await cells('Reserve warning'),
    page: [VIEW.width, 1750],
  };
  await writeFile(new URL('layout.json', import.meta.url), `${JSON.stringify(layout, null, 1).replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, v) => `[${v.replace(/\s+/g, ' ')}]`)}\n`);
  console.log(`Captured to ${shots}`);
} finally {
  await browser.close();
  await app.stop();
}
