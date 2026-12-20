// Starts the real Strata app on an empty temporary database filled with the invented data
// of ../data.js. The databases in backend/.data are never opened: DATABASE_URL always points
// to a new temporary folder, which is deleted at the end.
// Needs the desktop web build (npm run tauri:build makes both):
//   backend/dist and front/dist (STRATA_DESKTOP_STATIC=1)
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { createServer as createSocket } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ASSETS, FINANCING, LOAN, LOAN_START, YEARS, valueAt } from '../data.js';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const backend = path.join(root, 'backend');
const front = path.join(root, 'front/dist');
const fromBackend = createRequire(path.join(backend, 'package.json'));

// How each layer of the film is described in the app.
const KIND = {
  Apartment: ['REAL_ESTATE', 'Residential'],
  'World ETF': ['STOCKS', 'Investments'],
  Savings: ['SAVINGS_ACCOUNT', 'Banking'],
  Crypto: ['CRYPTO', 'Investments'],
  Car: ['VEHICLE', 'Vehicles'],
  'LEGO sets': ['COLLECTIBLES', 'LEGO'],
  Checking: ['CHECKING_ACCOUNT', 'Banking'],
};
const QUARTERS = (YEARS.to - YEARS.from) * 4;
export const SCENARIO = 'New car';

const freePort = async () => {
  const s = createSocket().listen(0, '127.0.0.1');
  await once(s, 'listening');
  const { port } = s.address();
  s.close();
  await once(s, 'close');
  return port;
};

async function seed(url) {
  const { PrismaClient } = fromBackend('@prisma/client');
  const { PrismaBetterSqlite3 } = fromBackend('@prisma/adapter-better-sqlite3');
  const prisma = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
  const date = (q) => new Date(Date.UTC(YEARS.from, 11 + q * 3, 1));
  const add = async (name, code, category, value) => {
    const type = await prisma.assetType.findUniqueOrThrow({ where: { code } });
    const { id: categoryId } = await prisma.category.findUniqueOrThrow({ where: { name: category } });
    const points = Array.from({ length: QUARTERS + 1 }, (_, q) => ({ value: Math.round(value(q / QUARTERS)), observedAt: date(q) }));
    return prisma.asset.create({
      data: {
        name, quantity: 1, assetTypeId: type.id,
        categories: { create: { categoryId } },
        transactions: { create: { type: 'ACQUIRE', unitPrice: points[0].value, quantity: 1, currency: 'EUR', occurredAt: date(0) } },
        snapshots: { create: points },
      },
    });
  };
  let savings;
  for (const a of ASSETS) {
    const asset = await add(a.name, ...KIND[a.name], (x) => valueAt(a, x));
    if (a.name === 'Savings') savings = asset.id;
  }
  await add('Home loan', 'LOAN', 'Mortgages', (x) => LOAN_START + (LOAN - LOAN_START) * x);
  await prisma.$disconnect();
  return savings;
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };

export async function startApp() {
  const temp = await mkdtemp(path.join(tmpdir(), 'strata-film-app-'));
  const env = { ...process.env, DATABASE_URL: `file:${path.join(temp, 'film.db')}`, STRATA_SEED_PROFILE: 'production', NODE_ENV: 'production' };
  const run = (...args) => execFileSync('npx', args, { cwd: backend, env, stdio: ['ignore', 'ignore', 'inherit'] });
  run('prisma', 'migrate', 'deploy');
  run('tsx', 'prisma/seed.ts');
  const savings = await seed(env.DATABASE_URL);

  const web = createServer(async (req, res) => {
    const name = path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/app/, '');
    const file = path.join(front, path.extname(name) ? name : `${name}/index.html`);
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch { res.writeHead(404).end(); }
  }).listen(0, '127.0.0.1');
  await once(web, 'listening');
  const site = `http://127.0.0.1:${web.address().port}`;
  const port = await freePort();
  const api = `http://127.0.0.1:${port}/api/v1`;
  const child = spawn(process.execPath, ['dist/main.js'], { cwd: backend, env: { ...env, PORT: String(port), ALLOWED_ORIGINS: site }, stdio: ['ignore', 'ignore', 'inherit'] });
  for (let i = 0; ; i++) {
    if (await fetch(`${api}/health`).then((r) => r.ok, () => false)) break;
    if (i > 100 || child.exitCode !== null) throw new Error('the backend did not start');
    await new Promise((r) => setTimeout(r, 200));
  }

  const { inputs } = FINANCING;
  const s = (v) => String(v);
  const created = await fetch(`${api}/financing-scenarios`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name: SCENARIO, purchasePrice: s(inputs.purchasePrice), customDownPayment: s(inputs.customDownPayment),
      emergencyReserve: s(inputs.emergencyReserve), monthlyAvailableAmount: s(inputs.monthlyAvailableAmount),
      loanRatePercent: s(inputs.loanRatePercent), insuranceFeePercent: s(inputs.insuranceFeePercent),
      loanDurationMonths: inputs.loanDurationMonths, loanSetupFee: s(inputs.loanSetupFee),
      assets: [{ assetId: savings, available: true, annualReturnPercent: s(inputs.annualReturnPercent) }],
    }),
  });
  if (!created.ok) throw new Error(`scenario refused: ${await created.text()}`);

  return {
    site, api,
    async stop() {
      child.kill();
      web.close();
      web.closeAllConnections();
      await rm(temp, { recursive: true, force: true });
    },
  };
}
