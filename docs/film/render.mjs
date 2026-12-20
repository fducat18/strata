// Film tool, run from docs/:
//   node film/render.mjs                 export public/video/strata-demo.{mp4,webp}
//   node film/render.mjs stills DIR 1 2  write PNG frames at the given seconds
//   node film/render.mjs preview         serve the live preview (picture only)
// Needs ffmpeg, and the Playwright install of front/ (npm ci there first).
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAMPLE_RATE, compose } from './sound.mjs';

const FPS = 30;
const docs = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };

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
const [command = 'export', ...args] = process.argv.slice(2);
server.listen(command === 'preview' ? 8002 : 0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/film/index.html`;

if (command === 'preview') {
  console.log(`Preview: ${url}`);
} else {
  const { chromium } = createRequire(path.join(docs, '../front/package.json'))('@playwright/test');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(`${url}?capture`);
    await page.waitForFunction(() => window.film);
    const frame = async (t, type, quality) =>
      Buffer.from(await page.evaluate((a) => window.film.frame(...a), [t, type, quality]), 'base64');

    if (command === 'stills') {
      const [dir, ...times] = args;
      await mkdir(dir, { recursive: true });
      for (const t of times) await writeFile(path.join(dir, `${t.padStart(5, '0')}.png`), await frame(Number(t)));
    } else {
      const dest = path.join(docs, 'public/video');
      await mkdir(dest, { recursive: true });
      const { DURATION, POSTER_AT } = await page.evaluate(() => ({ ...window.film }));
      const temp = await mkdtemp(path.join(tmpdir(), 'strata-film-'));
      const sound = path.join(temp, 'sound.f32');
      const [left, right] = compose();
      const samples = new Float32Array(left.length * 2);
      left.forEach((v, i) => { samples[i * 2] = v; samples[i * 2 + 1] = right[i]; });
      await writeFile(sound, samples);
      const ffmpeg = spawn('ffmpeg', [
        '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
        '-f', 'f32le', '-ar', String(SAMPLE_RATE), '-ac', '2', '-i', sound, '-map', '0:v', '-map', '1:a',
        '-af', 'volume=0.4dB,alimiter=limit=0.75:level=0:latency=1', '-c:a', 'aac', '-b:a', '160k',
        '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-map_metadata', '-1',
        '-movflags', '+faststart', path.join(dest, 'strata-demo.mp4'),
      ], { stdio: ['pipe', 'inherit', 'inherit'] });
      const closed = once(ffmpeg, 'close');
      for (let i = 0; i < DURATION * FPS; i++) {
        if (!ffmpeg.stdin.write(await frame(i / FPS))) await once(ffmpeg.stdin, 'drain');
      }
      ffmpeg.stdin.end();
      const [code] = await closed;
      await rm(temp, { recursive: true });
      if (code) throw new Error(`ffmpeg exited with ${code}`);
      await writeFile(path.join(dest, 'strata-demo.webp'), await frame(POSTER_AT, 'image/webp', 0.9));
      console.log(`Exported ${DURATION} s to ${dest}`);
    }
  } finally {
    await browser.close();
    server.close();
  }
}
