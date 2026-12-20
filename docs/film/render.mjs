// Film tool, run from docs/:
//   node film/render.mjs                 export public/video/strata-demo.{mp4,webp}
//   node film/render.mjs stills DIR 1 2  write PNG frames at the given seconds
//   node film/render.mjs teaser --screens  rewrite the silent animated picture of the README
//   node film/render.mjs preview         serve the live preview (picture only)
// Add --screens for the second film, strata-screens (run npm run film:capture first).
// An export with --screens also writes that picture.
// Needs ffmpeg, img2webp for the teaser (Homebrew: webp), and the Playwright install of front/ (npm ci there first).
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAMPLE_RATE } from './synth.mjs';

const FPS = 30;
const WORKERS = 4; // browser pages drawing frames at the same time
const docs = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };

/** Silent animated picture for the README: GitHub shows no player for a video kept in the repository. */
async function writeTeaser() {
  const rate = 10;
  const temp = await mkdtemp(path.join(tmpdir(), 'strata-teaser-'));
  execFileSync('ffmpeg', ['-v', 'error', '-ss', '4.2', '-to', '41.4', '-i', path.join(dest, 'strata-screens.mp4'),
    '-vf', `fps=${rate},scale=800:-1:flags=lanczos`, path.join(temp, '%04d.png')]);
  const frames = (await readdir(temp)).sort().map((f) => path.join(temp, f));
  execFileSync('img2webp', ['-loop', '0', '-d', String(1000 / rate), '-lossy', '-q', '70', '-m', '4', ...frames,
    '-o', path.join(dest, 'strata-screens-teaser.webp')], { stdio: ['ignore', 'ignore', 'inherit'] });
  await rm(temp, { recursive: true });
}

const server = createServer(async (req, res) => {
  const file = path.join(docs, path.normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  const type = TYPES[path.extname(file)];
  try {
    if (!type) throw new Error('not served');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': type }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
const screens = process.argv.includes('--screens');
const dest = path.join(docs, 'public/video');
const [command = 'export', ...args] = process.argv.slice(2).filter((a) => a !== '--screens');
const name = screens ? 'strata-screens' : 'strata-demo';
server.listen(command === 'preview' ? 8002 : 0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/film/index.html?film=${screens ? 'screens' : 'demo'}`;

if (command === 'preview') {
  console.log(`Preview: ${url}`);
} else if (command === 'teaser') {
  await writeTeaser();
  server.close();
} else {
  const { chromium } = createRequire(path.join(docs, '../front/package.json'))('@playwright/test');
  const browser = await chromium.launch();
  try {
    const pages = await Promise.all(Array.from({ length: command === 'export' ? WORKERS : 1 }, async () => {
      const page = await (await browser.newContext()).newPage();
      page.on('pageerror', (error) => { console.error(error.message); process.exit(1); });
      await page.goto(`${url}&capture`);
      await page.waitForFunction(() => window.film);
      return page;
    }));
    const [page] = pages;
    const frame = async (t, type, quality, from = page) =>
      Buffer.from(await from.evaluate((a) => window.film.frame(...a), [t, type, quality]), 'base64');

    if (command === 'stills') {
      const [dir, ...times] = args;
      await mkdir(dir, { recursive: true });
      for (const t of times) await writeFile(path.join(dir, `${t.padStart(5, '0')}.png`), await frame(Number(t)));
    } else {
      await mkdir(dest, { recursive: true });
      const { DURATION, POSTER_AT } = await page.evaluate(() => ({ ...window.film }));
      const temp = await mkdtemp(path.join(tmpdir(), 'strata-film-'));
      const sound = path.join(temp, 'sound.f32');
      const { compose, GAIN } = await import(screens ? './screens/sound.mjs' : './sound.mjs');
      const [left, right] = compose();
      const samples = new Float32Array(left.length * 2);
      left.forEach((v, i) => { samples[i * 2] = v; samples[i * 2 + 1] = right[i]; });
      await writeFile(sound, samples);
      const ffmpeg = spawn('ffmpeg', [
        '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
        '-f', 'f32le', '-ar', String(SAMPLE_RATE), '-ac', '2', '-i', sound, '-map', '0:v', '-map', '1:a',
        '-af', `volume=${GAIN}dB,alimiter=limit=0.75:level=0:latency=1`, '-c:a', 'aac', '-b:a', '160k',
        '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-map_metadata', '-1',
        '-movflags', '+faststart', path.join(dest, `${name}.mp4`),
      ], { stdio: ['pipe', 'inherit', 'inherit'] });
      const closed = once(ffmpeg, 'close');
      for (let i = 0; i < DURATION * FPS; i += WORKERS) {
        const batch = pages.map((p, j) => i + j).filter((n) => n < DURATION * FPS);
        for (const png of await Promise.all(batch.map((n, j) => frame(n / FPS, 'image/png', undefined, pages[j])))) {
          if (!ffmpeg.stdin.write(png)) await once(ffmpeg.stdin, 'drain');
        }
      }
      ffmpeg.stdin.end();
      const [code] = await closed;
      await rm(temp, { recursive: true });
      if (code) throw new Error(`ffmpeg exited with ${code}`);
      await writeFile(path.join(dest, `${name}.webp`), await frame(POSTER_AT, 'image/webp', 0.9));
      if (screens) await writeTeaser();
      console.log(`Exported ${DURATION} s to ${dest}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}
