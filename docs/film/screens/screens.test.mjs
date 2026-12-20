import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';
import { LOAN, LOAN_START, netWorth, totalAssets } from '../data.js';
import { fakeContext } from '../fake-context.mjs';
import { SAMPLE_RATE } from '../synth.mjs';
import { CUE, DURATION, H, POSTER_AT, W, WIN, camera, render, shotNames, tipAt } from './scenes.js';
import { compose } from './sound.mjs';

const read = (p) => readFile(new URL(p, import.meta.url));
const layout = JSON.parse(await read('layout.json'));
const shots = Object.fromEntries(shotNames(layout).map((name) => [name, { name, width: 3600, height: 2700 }]));

/** Texts and photographs drawn at time t. */
function drawnAt(t) {
  const { ctx, texts } = fakeContext();
  const layer = fakeContext().ctx;
  const photos = [];
  layer.drawImage = (image, ...place) => {
    assert.ok(image, `photograph missing at ${t}`);
    assert.ok(place.every(Number.isFinite), `photograph misplaced at ${t}`);
    photos.push(image.name);
  };
  render(ctx, t, { layout, shots, layer: { canvas: {}, ctx: layer } });
  return { texts, photos };
}

test('every frame draws with finite coordinates and is repeatable', () => {
  for (let t = 0; t <= DURATION; t += 0.1) assert.deepEqual(drawnAt(t), drawnAt(t));
});

test('the middle scenes show the real app, the others do not', () => {
  const at = (t) => drawnAt(t).photos;
  assert.deepEqual(at(CUE.stacked + 3), []);
  assert.ok(at(CUE.worth).includes('worth-empty'));
  assert.ok(at(CUE.scrub + 3.1).includes('tip-40'));
  assert.ok(at(CUE.category + 2).includes('category'));
  assert.ok(at(CUE.cost).includes('comparison'));
  assert.deepEqual(at(CUE.close + 3), []);
});

test('the drawn figures match the data shown by the app', () => {
  const shows = (t, s) => assert.ok(drawnAt(t).texts.includes(s), `${s} at ${t}`);
  assert.equal(tipAt(CUE.scrub), 4);
  assert.equal(tipAt(CUE.scrub + 3), 40);
  assert.equal(netWorth(), totalAssets() - LOAN);
  assert.ok(LOAN_START > LOAN);
  shows(CUE.worth + 1, '€236,000');
  shows(CUE.scrub + 3.1, '€236,000');
  shows(CUE.reserve + 1.5, 'Dips into your reserve');
  shows(CUE.close + 3, 'Strata');
});

test('what the film points at stays inside the window', () => {
  const inside = (t, [x, y, w, h]) => {
    const c = camera(t);
    const left = (x - c.x) * c.z, top = (y - c.y) * c.z;
    assert.ok(left >= 0 && top >= 0 && left + w * c.z <= WIN.w && top + h * c.z <= WIN.h, `at ${t}`);
  };
  Object.values(layout.worth.cards).forEach((r) => inside(CUE.worth, r));
  inside(CUE.scrub, layout.worth.plot);
  inside(CUE.category, layout.worth.byCategory);
  inside(CUE.category + 1, layout.category.plot);
  inside(CUE.open, layout.financing.row);
  layout.comparison.cost.forEach((r) => inside(CUE.cost, r));
  layout.comparison.reserve.forEach((r) => inside(CUE.reserve, r));
});

test('the film source names no real bank or address, and never opens the real databases', async () => {
  const source = `${await read('scenes.js')}${await read('capture.mjs')}${await read('layout.json')}`;
  assert.doesNotMatch(source, /BNP|\bParis\b|Yaris|Livret|\.db\b/i);
  const app = `${await read('app.mjs')}`;
  assert.match(app, /DATABASE_URL: `file:\$\{path\.join\(temp, /);
  assert.doesNotMatch(app, /strata(-dev)?\.db/);
});

test('the soundtrack covers the film, never clips and ends in silence', () => {
  const channels = compose();
  for (const c of channels) {
    assert.equal(c.length, DURATION * SAMPLE_RATE);
    assert.ok(c.every((v) => Math.abs(v) < 1), 'finite and within range');
    for (let t = 1; t < DURATION - 2; t++) {
      assert.ok(c.subarray(t * SAMPLE_RATE, (t + 1) * SAMPLE_RATE).some((v) => Math.abs(v) > 0.02), `silent at ${t} s`);
    }
    assert.ok(c.subarray(-SAMPLE_RATE / 20).every((v) => v === 0));
  }
});

test('scene changes and clicks fall on the beat', () => {
  for (const [name, t] of Object.entries(CUE)) assert.equal((t * 2) % 1, 0, name);
});

test('the exported files are ready for the web', async () => {
  const mp4 = await read('../../public/video/strata-screens.mp4');
  assert.ok(mp4.length < 8 * 1024 * 1024);
  assert.ok(mp4.indexOf('moov') < mp4.indexOf('mdat'), 'index must come before the data');
  assert.ok(mp4.indexOf('mp4a') > 0, 'audio track');
  assert.ok((await stat(new URL('../../public/video/strata-screens.webp', import.meta.url))).size < 300 * 1024);
  assert.ok((await stat(new URL('../../public/video/strata-screens-teaser.webp', import.meta.url))).size < 8 * 1024 * 1024);
  assert.ok(POSTER_AT < DURATION && W / H === 16 / 9);
});
