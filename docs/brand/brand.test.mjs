import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import sharp from 'sharp';
import { ASSETS } from '../film/data.js';
import { DARK, square, svgFiles } from './mark.js';

const read = (p) => readFile(new URL(`../../${p}`, import.meta.url));
const corner = async (p) => [...await sharp(await read(p)).ensureAlpha().extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer()];
const rgba = (hex) => [...Buffer.from(hex.slice(1), 'hex'), 255];

test('the mark has one bar per layer of the film, in the same colours', () => {
  assert.deepEqual([...square().matchAll(/fill="(#\w+)"/g)].map((m) => m[1]), ASSETS.map((a) => a.color));
});

test('the committed SVG files match the source', async () => {
  for (const [file, svg] of Object.entries(svgFiles())) assert.equal(`${await read(file)}`, svg, file);
});

test('each variant has the background it claims', async () => {
  for (const v of ['mark', 'mark-mono-black', 'mark-mono-white', 'logo-light', 'logo-dark']) {
    assert.equal((await corner(`assets/brand/strata-${v}.png`))[3], 0, v);
  }
  assert.deepEqual(await corner('assets/brand/strata-mark-white.png'), [255, 255, 255, 255]);
  assert.deepEqual(await corner('assets/brand/strata-mark-dark.png'), rgba(DARK));
});

test('both sites have the same icons, at the sizes their names state', async () => {
  for (const [file, size] of [['favicon-16x16.png', 16], ['favicon-32x32.png', 32], ['apple-touch-icon.png', 180]]) {
    const icon = await read(`docs/public/${file}`);
    const { width, height } = await sharp(icon).metadata();
    assert.deepEqual([width, height], [size, size], file);
    assert.ok(icon.equals(await read(`front/public/${file}`)), file);
  }
  assert.deepEqual(await corner('docs/public/apple-touch-icon.png'), rgba(DARK), 'iOS needs an opaque icon');
});
