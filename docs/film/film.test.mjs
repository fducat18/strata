import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import test from 'node:test';
import { ASSETS, FINANCING, LOAN, netWorth, totalAssets, valueAt } from './data.js';
import { SAMPLE_RATE, compose } from './sound.mjs';
import { CUE, DURATION, H, POSTER_AT, W, render } from './scenes.js';

const read = (p) => readFile(new URL(p, import.meta.url));

/** Canvas stand-in that records the text drawn and checks every number it receives. */
function fakeContext() {
  const texts = [];
  const ctx = new Proxy({ globalAlpha: 1 }, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => {
        for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${String(key)} received ${a}`);
        if (key === 'fillText') texts.push(args[0]);
        return { width: 100 };
      };
    },
  });
  return { ctx, texts };
}
const textsAt = (t) => { const { ctx, texts } = fakeContext(); render(ctx, t); return texts; };

test('net worth is assets minus the loan', () => {
  assert.equal(totalAssets(), 338000);
  assert.equal(netWorth(), 338000 - LOAN);
});

test('history starts and ends on the stated values', () => {
  for (const a of ASSETS) {
    assert.ok(Math.abs(valueAt(a, 0) - a.start) < 0.01, a.name);
    assert.ok(Math.abs(valueAt(a, 1) - a.value) < 0.01, a.name);
    for (let x = 0; x <= 1; x += 0.01) assert.ok(valueAt(a, x) > 0, a.name);
  }
});

test('financing options agree with their inputs', () => {
  const { inputs, options } = FINANCING;
  assert.equal(inputs.savings, ASSETS.find((a) => a.name === 'Savings').value);
  const spent = { CASH: inputs.purchasePrice, CUSTOM_DOWN_PAYMENT: inputs.customDownPayment, FULL: 0 };
  for (const o of options) {
    assert.equal(o.savingsLeft, inputs.savings - spent[o.type]);
    assert.equal(o.reserveBreach, o.savingsLeft < inputs.emergencyReserve);
    const principal = inputs.purchasePrice - spent[o.type];
    const rate = inputs.loanRatePercent / 1200;
    const payment = (principal * rate) / (1 - (1 + rate) ** -inputs.loanDurationMonths);
    assert.ok(Math.abs(o.cost - (payment * inputs.loanDurationMonths - principal)) <= 1, o.type);
  }
});

test('every frame draws with finite coordinates and is repeatable', () => {
  for (let t = 0; t <= DURATION; t += 0.1) assert.deepEqual(textsAt(t), textsAt(t));
});

test('each scene shows its message', () => {
  const shows = (t, s) => assert.ok(textsAt(t).includes(s), `${s} at ${t}`);
  shows(CUE.scattered + 5.5, 'What is it all worth?');
  shows(CUE.netWorth + 6, '€236,000');
  shows(CUE.growth + 7.3, '€338,000');
  shows(CUE.financing + 7, 'Dips into your reserve');
  shows(CUE.close + 3, 'Strata');
});

test('the film source names no real bank or address', async () => {
  const source = `${await read('data.js')}${await read('scenes.js')}`;
  assert.doesNotMatch(source, /BNP|Paris|Yaris|Livret|@|\.db\b/i);
});

test('the soundtrack covers the film, never clips and ends in silence', () => {
  const channels = compose();
  const again = compose();
  channels.forEach((c, i) => assert.ok(Buffer.from(c.buffer).equals(Buffer.from(again[i].buffer)), 'repeatable'));
  for (const c of channels) {
    assert.equal(c.length, DURATION * SAMPLE_RATE);
    assert.ok(c.every((v) => Math.abs(v) < 1), 'finite and within range');
    for (let t = 1; t < DURATION - 2; t++) {
      assert.ok(c.subarray(t * SAMPLE_RATE, (t + 1) * SAMPLE_RATE).some((v) => Math.abs(v) > 0.02), `silent at ${t} s`);
    }
    assert.ok(c.subarray(-SAMPLE_RATE / 20).every((v) => v === 0));
  }
});

test('hovering the play link does not download the film', async () => {
  // Starlight turns on Astro's link prefetching, which would fetch the MP4 on hover.
  assert.match(`${await read('../src/components/DemoFilm.astro')}`, /class="play"[^>]*data-astro-prefetch="false"/);
});

test('the published files are ready for the web', async () => {
  const mp4 = await read('../public/video/strata-demo.mp4');
  assert.ok(mp4.length < 8 * 1024 * 1024);
  assert.ok(mp4.indexOf('moov') < mp4.indexOf('mdat'), 'index must come before the data');
  assert.ok(mp4.indexOf('mp4a') > 0, 'audio track');
  assert.ok((await stat(new URL('../public/video/strata-demo.webp', import.meta.url))).size < 300 * 1024);
  assert.ok(POSTER_AT < DURATION && W / H === 16 / 9);
});
