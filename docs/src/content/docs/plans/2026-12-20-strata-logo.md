---
title: "2026-12-20: Stacked layers logo"
description: "Replace the temple and tree logo with the pyramid of coloured layers shown at the end of the demo film."
---

## Summary

The logo becomes the pyramid of seven coloured layers that closes the home page film. It says what the product does: each asset is a layer. The previous logo, a tree on a temple, only existed as a 48-pixel image and looked blurred in every larger icon.

## Decisions

- **Same shape and colours as the film.** Colours are read from `docs/film/data.js`, so the film and the logo cannot drift apart.
- **SVG source, generated files.** One script writes every variant, favicon and desktop icon.
- **Four layers for favicons.** At 16 pixels, seven layers blur into each other. Favicons keep the same silhouette with four thicker layers.
- **Opaque dark tile for app icons.** iOS does not support transparency, and the dark background matches the film. Browser favicons stay transparent.

## Variants

| File in `assets/brand/` | Use |
|---|---|
| `strata-mark` | Transparent background |
| `strata-mark-white` | White background |
| `strata-mark-dark` | Dark background |
| `strata-mark-mono-black`, `strata-mark-mono-white` | Single colour, transparent |
| `strata-logo-light`, `strata-logo-dark` | Mark and name, transparent, for light or dark pages |

## Files

| File | Role |
|---|---|
| `docs/brand/mark.js` | Shape of the logo and its variants |
| `docs/brand/render.mjs` | Writes all generated files |
| `docs/brand/brand.test.mjs` | Checks that the committed files match the source |
| `assets/brand/` | Variants, as SVG and PNG |
| `docs/public/`, `front/public/` | Favicons |
| `src-tauri/icons/` | Desktop and mobile icons |

## Execution Summary

- **Actual changes**: as planned, plus an SVG favicon on both sites. The PNG favicons remain as fallbacks. The README shows the mark with the name, and switches version with the GitHub theme.
- **Deviations**: the smallest desktop icons (up to 32 pixels, and the two smallest Windows tiles) also use the four-bar version. The script merges them into the `.ico` and `.icns` files written by the Tauri CLI.
- **Test results**: docs tests (13) and build pass; backend unit 362 (97.3% statements) and e2e 80; frontend build, unit 501 (95.96%) and e2e 39, against a throwaway database; release tooling. Not run: a full desktop build.
- **Commits**: `0f5831b` (feature), `bab205d` (release v1.9.0).
- **Key discoveries**: the previous logo file was only 48 pixels wide, and every desktop icon had been enlarged from it.
