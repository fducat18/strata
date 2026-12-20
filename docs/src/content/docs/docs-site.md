---
title: "Docs Site"
description: How the Strata documentation site is built, served, and developed locally.
---

The Strata documentation is a separate Astro Starlight site. It is **pre-built to static HTML** at image build time, then served by nginx in Docker — no Node.js required at runtime.

## Stack

| Component | Technology | Why |
|-----------|-----------|-----|
| Framework | Astro 6 + Starlight 0.38 | Content-focused static sites, built-in search (Pagefind), dark mode |
| Styling | Starlight defaults + `custom.css` | Minimal custom CSS; Starlight handles dark/light |
| Search | Pagefind (built-in to Starlight) | Zero-JS search at build time — no external dependency |
| Diagrams | Mermaid.js (CDN) | `mermaid` code blocks render to interactive diagrams |
| Serving (Docker) | nginx | Static HTML/CSS/JS — nginx is lighter than a Node.js process |

## Why nginx? (SSR vs Static — the key difference)

Strata has two Astro projects. Both use Astro, but with **different output modes**:

| | Frontend (`front/`) | Docs site (`docs/`) |
|---|---|---|
| `astro.config.mjs` | `output: "server"` | `output: "static"` |
| Pages generated | At **request time** (live, per user visit) | At **build time** (once, into plain HTML files) |
| Needs a runtime process | ✅ Node.js must be running | ❌ No process needed — just files on disk |
| Served by | `@astrojs/node` adapter (Node.js) | nginx — a lightweight static file server |
| Port | 6543 (dev + Docker) | 8001 (dev + Docker) |

**Why `output: "server"` for the frontend?** The frontend renders pages that embed `PUBLIC_API_URL` and serve React hydration scripts — it must run a Node.js process both locally and in Docker.

**Why `output: "static"` for the docs?** The docs are just Markdown → HTML. Nothing is computed per-request. nginx reads pre-built files from disk and sends them directly — far simpler and faster than running a Node.js server.

**Rule of thumb:** If a page needs to run code at request time, use Node.js. If all pages are known at build time, use a static server.

**Config proof:**
```js
// front/astro.config.mjs
output: 'server',         // Node.js process required
adapter: node({ mode: 'standalone' }),

// docs/astro.config.mjs
// No output field = defaults to 'static'
// No adapter needed
```

## Directory Structure

```
docs/
├── brand/               ← Source of the logo, favicons and app icons (see below)
├── film/                ← Source of the two demo films (see below)
├── public/video/        ← Exported films and posters
├── src/
│   ├── assets/          ← Logo and static assets
│   ├── components/      ← Custom components (site title, demo film player)
│   ├── content/
│   │   └── docs/        ← All Markdown pages (one file = one page)
│   ├── plugins/         ← Custom remark plugins (remark-mermaid.mjs)
│   └── styles/          ← custom.css (Starlight CSS overrides)
├── astro.config.mjs     ← Sidebar structure, integrations, social links
├── Dockerfile           ← Build static site → copy to nginx
└── nginx.conf           ← Serve /docs from /usr/share/nginx/html/docs
```

## Data Flow (Production)

```mermaid
flowchart TD
    A[Markdown Page\n.md file in content/docs/] --> B[Astro Build\nnpm run build]
    B --> C[Static HTML/CSS/JS\ndist/ directory]
    C --> D[Docker COPY\ninto nginx image]
    D --> E[nginx\nserves /docs at port 8001]
    E --> F[Your Browser\nhttp://localhost:8001/docs/]
```

## Adding a Page

1. Create `docs/src/content/docs/your-page.md` with a frontmatter title.
2. Add it to the sidebar in `docs/astro.config.mjs`.
3. Run `npm run build` in `docs/` to verify it builds.

## Mermaid Diagrams

Use standard fenced code blocks with `mermaid` as the language:

````
```mermaid
flowchart TD
    A --> B
```
````

The custom `remark-mermaid.mjs` plugin converts these blocks to `<pre class="mermaid">` elements, and the Mermaid.js CDN script renders them client-side.

## Production hosting (Cloudflare Pages + `/docs` proxy)

Production docs are hosted on Cloudflare Pages but served at:

`https://strata.ducatillon.net/docs`

Because docs live under a path (`/docs`) on the same domain, Strata uses a Cloudflare Worker proxy route (`/docs*`) to forward docs requests to the docs Pages origin. The worker source lives in:

`proxy-worker/`

High-level flow:

1. Browser requests `/docs/...` on `strata.ducatillon.net`
2. Cloudflare Worker forwards to docs origin (`DOCS_ORIGIN`)
3. Response returns under the main domain path

## Home Page Film

The home page shows a 45-second film with music. It is not a screen recording: `docs/film/scenes.js` draws every frame on a canvas from elapsed time alone, and the result is exported to MP4. All figures come from `docs/film/data.js` and are invented. The film never reads a database, so no personal data can appear in it.

The music is original and also comes from code: `docs/film/sound.mjs` synthesises it, with accents placed on the scene times (`CUE`) of `scenes.js`. The export mixes it in; the preview shows the picture only.

```bash
cd docs
npm run film:preview   # Live preview with a time slider, http://127.0.0.1:8002/film/index.html
npm run film:export    # Writes public/video/strata-demo.mp4 and .webp
npm test               # Checks the figures, every scene, the soundtrack, and the published files
```

Exporting needs `ffmpeg` and the Playwright install of `front/`. The site build does not: the exported files are committed. After changing `film/`, export again and update the text version in `index.mdx`. Both films use the player in `src/components/DemoFilm.astro`.

The player fetches the whole file when the visitor presses play, then plays it with sound and returns to the poster at the end. The production host answers range requests with the full file, and Safari normally needs range support to stream a video.

## Second Film, with Real Screens

`public/video/strata-screens.mp4` lasts 50 seconds, with its own music. It uses the same technique, but its middle scenes show the real application: the dashboard, the history chart, and the financing comparison. It plays on the [Strata App](/docs/strataapp/) page.

`docs/film/screens/app.mjs` starts Strata on a new temporary database filled from `docs/film/data.js`, and deletes it afterwards. The databases in `backend/.data` are never opened. `capture.mjs` photographs the screens at three times their size and records where things are in `layout.json`. `scenes.js` then draws the camera moves, the pointer, and the highlights over the photographs.

```bash
cd docs
npm run film:capture                # Photographs the app into film/screens/shots/ (not committed)
npm run film:preview                # Then open http://127.0.0.1:8002/film/index.html?film=screens
npm run film:export -- --screens    # Writes public/video/strata-screens.mp4, its poster and the README teaser
```

The export also writes `strata-screens-teaser.webp`, the silent animated picture in the repository README. GitHub does not play videos stored in a repository, so this picture links to the film on the site. It needs `img2webp` (`brew install webp`).

Capturing needs `backend/dist` and the desktop build of the front end in `front/dist`; `npm run tauri:build` makes both. Capture and export again when the dashboard or the financing page changes, and update the text version in `strataapp.mdx`. `film/draw.js` and `film/synth.mjs` hold the drawing helpers and the synthesiser shared by both films.

## Logo and Icons

The logo is the pyramid of coloured layers that closes the home page film: one bar per asset. `docs/brand/mark.js` defines the shape and reads its colours from `docs/film/data.js`. Every other file is generated and committed.

| File | Use |
|---|---|
| `assets/brand/strata-mark` | Transparent background |
| `assets/brand/strata-mark-white`, `strata-mark-dark` | White or dark background |
| `assets/brand/strata-mark-mono-black`, `strata-mark-mono-white` | Single colour, transparent |
| `assets/brand/strata-logo-light`, `strata-logo-dark` | Mark and name, for light or dark pages |
| `docs/public/`, `front/public/` | Favicons and iOS home screen icon |
| `src-tauri/icons/` | Desktop and mobile application icons |

Each variant in `assets/brand/` exists as SVG and PNG. Favicons and the smallest application icons use four thicker bars, because seven are unreadable at 16 pixels.

```bash
npm ci               # Once, at the repository root: provides the Tauri CLI
cd docs
npm run brand:export # Writes every file above
npm test             # Checks that the committed files match the source
```

## Running Locally

```bash
cd docs
npm install
npm run dev      # Astro dev server (hot reload) — http://localhost:8001/docs/
npm run build    # Static build into docs/dist/
npm run preview  # Preview the static build
```

> Local dev URL: `http://localhost:8001/docs/` (port 8001 matches Docker — no conflict with the frontend on 6543).
