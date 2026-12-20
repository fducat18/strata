---
title: "2026-12-20: Demo film with real screens"
description: "Second demo film: the same drawn technique, with the real application in scenes 3 to 5 and its own soundtrack."
---

## Goal

The [first film](/docs/plans/2026-12-20-home-demo-film/) is entirely drawn. This second film
keeps its technique (every frame drawn by code, exported to MP4) and shows the real application
in the middle scenes, with music.

## Decisions

- **Storyboard**: the six scenes already approved. Scenes 1, 2 and 6 are drawn. Scenes 3 to 5
  show the dashboard, its history chart and the financing comparison.
- **No personal data**: the application runs on a new temporary database filled from
  `docs/film/data.js`. The databases in `backend/.data` are never opened, and the browser may
  only reach that temporary instance.
- **Real screens, drawn motion**: the screens are captured at three times their size, then the
  camera, pointer, highlights and perspective are drawn over them. Chart tooltips are captured
  one data point at a time, so every figure on screen comes from the application.
- **Legibility**: the camera moves close to what matters instead of showing whole pages.
- **Music**: an original piece, synthesised by code like the first one. Scene changes and clicks
  fall on the beat.
- **Repository size**: the captures are not committed. Only their measurements are
  (`layout.json`), because the tests need them.

## Steps

1. Move the drawing helpers and the synthesiser of the first film to shared modules. The first
   film must not change: compare frames and sound before and after.
2. Capture the screens (`npm run film:capture`).
3. Draw the scenes and compose the soundtrack.
4. Export `docs/public/video/strata-screens.{mp4,webp}`.
5. Test, and document the commands on the [docs site page](/docs/docs-site/).

## Acceptance criteria

- The figures on the real screens match the drawn ones (€338,000, €102,000, €236,000).
- No real bank, address or database appears in the film or its source.
- The sound never clips and ends in silence.
- The first film's frames and soundtrack are identical before and after the refactor.

## Publication

After review, the film goes on the [Strata App](/docs/strataapp/) page; the home page keeps the
first one. The README shows a silent animated extract that links to it, because GitHub removes
players for videos stored in a repository.

## Execution Summary

- **Actual changes**: `docs/film/screens/` (temporary app, capture, scenes, soundtrack, tests),
  shared `draw.js`, `synth.mjs` and `fake-context.mjs`, a `--screens` option in `render.mjs`, and
  the exported `strata-screens.{mp4,webp}` (50 s, 1920 x 1080).
- **Deviation**: the export now draws frames in four browser pages at once, for both films.
- **Test results**: docs tests 21/21, docs build passed. The first film's MP4 is byte-identical
  after a new export. The second film plays in Chromium and WebKit. Loudness is -16 LUFS, the same
  as the first film. Backend unit (362) and e2e (80), frontend unit (501) and release tooling tests
  passed on a temporary database. The frontend e2e suite was not run, as no frontend code changed.
  Both film pages were played in Chromium and WebKit, at desktop and mobile sizes.
- **Commit SHA(s)**: 4fe71dd, released in [v1.9.1](/docs/releases/v1-9-1/).
- **Key discovery**: the API accepts 100 requests a minute, so ten years of history are written to
  the temporary database directly. The financing scenario still goes through the API.
