---
title: "2026-12-20: Home page demo film"
description: "Add a short silent film to the docs home page, drawn by code from invented data."
---

## Summary

The home page gains a silent film of about 45 seconds showing what Strata does. Every frame is drawn in JavaScript on a canvas from elapsed time alone, then exported to MP4. The technique comes from the [AI Mail Assistant film](https://mmornati.github.io/ai-email-assistant/#film).

The story follows the product name: each asset is a layer, and the stack, minus the debts, is the net worth.

| Scene | On screen |
|---|---|
| Scattered | An apartment, savings, a box of LEGO. What is it all worth? |
| Stacked | Everything you own, layer by layer |
| Net worth | What you own, minus what you owe |
| Growth | The layers stretch into ten years of history |
| Financing | Three ways to pay for a €20,000 car |
| Close | Logo, tagline, open source, local data |

## Decisions

- **Fully drawn, no screenshots.** Mixing in real screens was rejected: text is small on video, and captures go stale when the interface changes.
- **English only, silent, text on screen.** A synthetic voice was rejected.
- **Invented data only.** The film reads `docs/film/data.js` and nothing else. It never opens a database. The development seed was rejected because it names a real bank and plausible personal details.
- **Real calculations.** The financing figures come from the application's own calculator, run on the invented inputs recorded in `data.js`.
- **MP4, loaded whole on click.** The production host ignores HTTP range requests, which Safari normally needs for video. The page fetches the whole file, then plays it from memory. Nothing plays until the visitor asks.
- **Own small renderer.** The published `canvas-video-skill` engine was not needed: with no voice track there is no narration timing to synchronise.

## Files

| File | Role |
|---|---|
| `docs/film/data.js` | Invented assets, history and financing figures |
| `docs/film/scenes.js` | `DURATION` and `render(ctx, t, images)`, a pure function of time |
| `docs/film/index.html` | Live preview |
| `docs/film/render.mjs` | Exports the MP4 and the poster |
| `docs/film/film.test.mjs` | Data consistency and published file checks |
| `docs/src/components/DemoFilm.astro` | Poster, play button and player |
| `docs/public/video/` | Published MP4 and poster |

## Tasks

1. Invented data, with tests: totals add up, history ends on today's values, financing figures match the calculator.
2. Six scenes as one continuous animation, reviewed frame by frame.
3. Export to 1920×1080 H.264 at 30 fps, no audio track, under 8 MB.
4. Home page player, checked in Chromium and WebKit, on desktop and mobile widths, in both themes.
5. Documentation and CI step.
6. Approval of the finished film by the maintainer, then release.

## Review focus

- A failed download must leave a working link to the file, not a dead button.
- A second click while loading must not start a second download.
- The film must play on a host without range requests.
- Text must stay readable when the player is about 350 px wide.
- The published file must carry no audio track and no personal metadata.
