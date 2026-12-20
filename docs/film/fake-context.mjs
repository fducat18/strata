import assert from 'node:assert/strict';

/** Canvas stand-in that records the text drawn and checks every number it receives. */
export function fakeContext() {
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
