---
title: "Releases"
description: "Strata release notes — one page per version."
sidebar:
  order: 0
---

All Strata release notes, newest first.

| Version | Highlights |
|---|---|
| [v1.9.1](./v1-9-1) | Second demo film, with the real screens and music, on the Strata App page; animated extract in the README |
| [v1.9.0](./v1-9-0) | New logo: a pyramid of coloured layers, with matching favicons, desktop icons and variants |
| [v1.8.2](./v1-8-2) | Home page film gains an original soundtrack; no more download on hover |
| [v1.8.1](./v1-8-1) | Home page gains a 45-second silent demo film, drawn by code from invented data |
| [v1.8.0](./v1-8-0) | Dashboard shows how much Net Worth and Total Assets changed since the previous entry period |
| [v1.7.0](./v1-7-0) | Spreadsheet export: Export CSV (.zip of 8 denormalized CSVs) and Export .xlsx (8-sheet Excel workbook) for resilience and anti-lock-in |
| [v1.6.3](./v1-6-3) | Desktop startup seed PATH-independent: fixes "spawn tsx ENOENT" upgrade failure when launched from Finder/LaunchServices |
| [v1.6.2](./v1-6-2) | Large JSON backups restore: 10 MiB request limit + exportedAt metadata accepted |
| [v1.6.1](./v1-6-1) | NestJS 12 upgrade and stable backend dependency refresh |
| [v1.6.0](./v1-6-0) | Net Worth History series toggles with auto-rescaling; Cargo.lock version sync |
| [v1.5.3](./v1-5-3) | Desktop Prisma CLI path resolution + strict production seed reliability, with stock/crypto additions to development demo seed |
| [v1.5.2](./v1-5-2) | Desktop startup hotfix: robust Node binary resolution for Prisma migrate in Tauri runtime, better diagnostics, and docs parity |
| [v1.5.1](./v1-5-1) | Seed profiles split (dev/prod), manual dev e2e-data cleanup command, 10-year demo snapshots, frontend dependency refresh |
| [v1.5.0](./v1-5-0) | Financing scenario insurance-fee modeling, improved defaults, comparison matrix, and glossary clarifications |
| [v1.4.0](./v1-4-0) | One-click sorting for asset list Name, Type, Current Value, Categories, Tags, and Status columns |
| [v1.3.1](./v1-3-1) | Fix asset detail blank page (hook-order regression in AssetValueChart) + desktop session persistence |
| [v1.3.0](./v1-3-0) | 2026-07-17 | Asset history time range filtering, dashboard refactor (DRY) |
| [v1.2.13](./v1-2-13) | Fix endless "Starting services…" in desktop app: CORS middleware overhaul + base-aware asset navigation links |
| [v1.2.12](./v1-2-12) | Fix tauri-install loader marker false failure with deterministic log-window polling and regression script coverage |
| [v1.2.11](./v1-2-11) | Fix desktop tab navigation bounce to loader by making frontend links base-aware for `/app/` static mode |
| [v1.2.10](./v1-2-10) | Fix desktop install regression: strict post-install checks, stale legacy `:4321` cleanup, robust bundled-frontend navigation fallback |
| [v1.2.9](./v1-2-9) | Desktop quit-path hotfix: backend sidecar now reliably stops on app close; no lingering localhost listener |
| [v1.2.8](./v1-2-8) | Desktop hardening: no localhost frontend page serving, desktop-token backend auth, stale sidecar cleanup + shutdown reliability |
| [v1.2.7](./v1-2-7) | Frontend port migration to 6543 across Docker/Tauri/runtime docs, plus theme e2e hydration-race stabilization |
| [v1.2.6](./v1-2-6) | Fix backend crash on desktop launch — npx in main.ts fails with stripped macOS PATH |
| [v1.2.5](./v1-2-5) | Fix Prisma exit 127 on desktop launch (PATH stripping), release title format, shorten Why Strata callout |
| [v1.2.4](./v1-2-4) | Fix CI frontend coverage gate (89% → 100%), add 5 missing unit tests, correct coverage gate commands in agent instructions |
| [v1.2.3](./v1-2-3) | Desktop install to /Applications (`npm run tauri:install`), architecture diagram overhaul, strataapp.md intro fix |
| [v1.2.2](./v1-2-2) | Doc site consistency: standardized release note titles, fixed sidebar ordering, added plans index table, Node 24 dev-setup fixes |
| [v1.2.1](./v1-2-1) | Doc site sidebar newest-first, Node 24 reference fixes (7 files), architecture diagram correction |
| [v1.2.0](./v1-2-0) | Snapshot delete, pagination, sort toggle, 0-decimal values, date-only format, asset type delete dialog |
| [v1.1.2](./v1-1-2) | GitHub Actions Node.js 24 upgrade, AGENTS.md conventions 10/11/14 |
| [v1.1.1](./v1-1-1) | History filters fix, distinct chart colors, docker:dev reliability, 15-month seed history |
| [v1.1.0](./v1-1-0) | SQLite DB export, backup round-trip fix, Docker seed fix, versioning display overhaul |
| [v1.0.0](./v1-0-0) | First stable release — NestJS + Astro full-Node.js stack, Tauri desktop, canonical repo |
