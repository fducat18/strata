# Spreadsheet Export Design (`CSV .zip` + `Excel .xlsx`)

**Date:** 2026-11-29  
**Size:** Small change (extends existing `BackupService.collectAll()` and `BackupSection`)

## Intent & Why

Resilience / anti-lock-in: if Strata becomes permanently unusable due to a critical bug, the user must be able to recover all raw data in formats directly usable in Excel or Google Sheets without writing scripts.

## Goals, Non-Goals, Anti-Goals

- **Goals:**
  - Two new export buttons in `Data Backup` (`BackupSection.tsx`): **Export CSV** (`.zip`) and **Export .xlsx**.
  - 8 denormalized datasets covering 100% of domain data (human-readable labels + IDs):
    1. `Assets` (`id`, `name`, `assetTypeCode`, `assetTypeLabel`, `assetTypeGroup`, `categories`, `tags`, `quantity`, `disposed`, `createdAt`, `updatedAt`)
    2. `Transactions` (`id`, `assetId`, `assetName`, `type`, `unitPrice`, `quantity`, `currency`, `occurredAt`, `createdAt`)
    3. `AssetSnapshots` (`id`, `assetId`, `assetName`, `value`, `observedAt`, `createdAt`)
    4. `PortfolioSnapshots` (`id`, `value`, `currency`, `notes`, `observedAt`, `createdAt`)
    5. `FinancingScenarios` (`id`, `name`, `currency`, `inputsJson`, `createdAt`, `updatedAt`)
    6. `AssetTypes` (`id`, `code`, `label`, `group`)
    7. `Categories` (`id`, `name`, `parentId`, `parentName`)
    8. `Tags` (`id`, `name`)
  - CSV `.zip`: UTF-8 BOM + RFC 4180 escaping so Excel/Sheets open accents and commas cleanly.
  - `.xlsx`: 8 worksheets, bold headers, native numeric/date types where appropriate.
  - Works identically in Web (Docker) and Desktop (Tauri).
- **Non-Goals:**
  - Importing back from CSV/XLSX (already covered by `Export JSON` + `Import Backup`).
  - Excel formulas, charts, or offline CLI SQLite extraction.
- **Anti-Goals:**
  - Raw UUID-only tables without human-readable names.
  - Broken encoding/delimiters in Excel.

## Approaches Considered

1. **CSV `.zip` only** — Plain-text universal longevity, lightweight `jszip`, but requires importing each CSV tab manually in Excel/Sheets.
2. **`.xlsx` workbook only** — 1-click multi-tab open in Excel/Sheets with typed cells, but heavier binary dependency (`exceljs`).
3. **Single flat CSV** — Zero deps, but cannot represent transactions/snapshots cleanly.

**Selected:** **Both (`Export CSV` `.zip` + `Export .xlsx`)** sharing a single pure tabular projection helper in `BackupService`.

## Architecture & Touchpoints

- **Backend:**
  - Pure tabular mapper over `BackupData` (reusing `BackupService.collectAll()`).
  - `BackupService.exportCsvZip()` (`jszip`) and `BackupService.exportXlsx()` (`exceljs`).
  - `AdminController`: `GET /admin/backup/csv` and `GET /admin/backup/xlsx` with Swagger decorators.
  - Bruno collection requests in `.bruno/Strata/`.
- **Frontend:**
  - `front/src/lib/api/backup.ts`: `exportCsv()`, `exportXlsx()` blob downloads.
  - `front/src/components/settings/useBackupExport.ts`: `csvStatus`, `xlsxStatus`.
  - `front/src/components/settings/BackupSection.tsx`: two new buttons + helper text.
- **Quality & Docs:**
  - Backend unit + e2e tests (>=90% coverage), Frontend unit + e2e tests (>=90% coverage).
  - Astro Starlight docs update + plan saved in `docs/src/content/docs/plans/`.
