# Spreadsheet Export (`CSV .zip` + `Excel .xlsx`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add `Export CSV` (`.zip` of 8 denormalized CSVs) and `Export .xlsx` (8-sheet Excel workbook) alongside `Export JSON` and `Export .db` in `Data Backup`.

**Architecture:** A pure tabular projection helper maps `BackupService.collectAll()` into 8 denormalized datasets (`Assets`, `Transactions`, `AssetSnapshots`, `PortfolioSnapshots`, `FinancingScenarios`, `AssetTypes`, `Categories`, `Tags`). `BackupService` exposes `exportCsvZip()` (`jszip`) and `exportXlsx()` (`exceljs`), wired to `GET /api/v1/admin/backup/csv` and `GET /api/v1/admin/backup/xlsx`, and consumed by `backupApi`, `useBackupExport`, and `BackupSection`.

**Tech Stack:** NestJS, Prisma, `jszip`, `exceljs`, Jest + Supertest, React + Vitest, Astro Starlight docs, Bruno.

**Spec:** `docs/superpowers/specs/2026-11-29-spreadsheet-export-design.md`

## Global Constraints

- 8 datasets exported: `Assets`, `Transactions`, `AssetSnapshots`, `PortfolioSnapshots`, `FinancingScenarios`, `AssetTypes`, `Categories`, `Tags`.
- Human-readable labels denormalized alongside IDs (`assetTypeCode`, `assetTypeLabel`, `assetTypeGroup`, `categories`, `tags`, `assetName`, `parentName`).
- CSV files use UTF-8 BOM (`\uFEFF`) and RFC 4180 escaping.
- `AGENTS.md` gates: backend unit tests (>=90% cov), backend e2e tests, frontend unit tests (>=90% cov), frontend e2e tests, Bruno + Swagger updated, Astro docs updated.

## Review Focus

1. **RFC 4180 escaping & UTF-8 BOM**: fields with commas, double quotes, newlines, or accents (e.g. `Immobilier, "Paris"\nétage`) must remain in a single cell and render cleanly in Excel.
2. **Empty database**: 0 rows in any/all tables must still return a valid `.zip` with 8 header-only CSVs and a valid `.xlsx` with 8 header-only worksheets.
3. **Null / missing relations**: `Category.parentId === null` yields `parentName: ''`; `Asset.quantity === null` yields `''`; assets with 0 categories/tags yield `''` (never `'undefined'`).
4. **Decimal & Date types**: `Decimal` serialized cleanly (string in CSV, finite `number` in XLSX); `Date` as ISO-8601 in CSV and native `Date` in XLSX.
5. **Binary download in Web & Tauri**: `backupApi.exportCsv()` and `backupApi.exportXlsx()` reuse `responseType: 'blob'` + `triggerDownload` pattern from `exportDb()`.

---

### Task 1: Pure Tabular Projection & CSV/XLSX Builders

**Files:**
- Create: `backend/src/application/services/backup/tabular-export.ts`
- Create: `backend/src/application/services/backup/tabular-export.spec.ts`
- Modify: `backend/package.json` (install `jszip`, `exceljs`)

**Interfaces:**
- Consumes: `BackupData` from `./backup.service.js`
- Produces:
  - `export interface TabularSheet { name: string; filename: string; columns: TabularColumn[]; rows: Record<string, string | number | boolean | Date | null>[]; }`
  - `export function buildTabularSheets(data: BackupData): TabularSheet[]`
  - `export function serializeCsv(sheet: TabularSheet): string`
  - `export async function buildCsvZipBuffer(sheets: TabularSheet[]): Promise<Buffer>`
  - `export async function buildXlsxBuffer(sheets: TabularSheet[]): Promise<Buffer>`

- [ ] **Step 1: Install `jszip` and `exceljs` in `backend/`**

Run: `cd backend && npm install jszip exceljs`
Expected: `package.json` and `package-lock.json` updated cleanly.

- [ ] **Step 2: Write failing unit tests in `backend/src/application/services/backup/tabular-export.spec.ts`**

Test cases:
- `buildTabularSheets` returns 8 sheets in order: `Assets`, `Transactions`, `AssetSnapshots`, `PortfolioSnapshots`, `FinancingScenarios`, `AssetTypes`, `Categories`, `Tags`.
- Denormalizes `assetTypeCode`, `assetTypeLabel`, `assetTypeGroup`, `categories` (joined with `'; '`), `tags` (joined with `'; '`) on `Assets`; `assetName` on `Transactions` and `AssetSnapshots`; `parentName` on `Categories` (`''` when `parentId` is null).
- Handles empty `BackupData` (all 8 sheets present, 0 rows).
- `serializeCsv` prepends `\uFEFF`, escapes commas/quotes/newlines per RFC 4180, formats `Date` as ISO string and `null` as `''`.
- `buildCsvZipBuffer` produces a valid zip readable by `JSZip.loadAsync` containing all 8 `.csv` files (`assets.csv`, `transactions.csv`, `asset_snapshots.csv`, `portfolio_snapshots.csv`, `financing_scenarios.csv`, `asset_types.csv`, `categories.csv`, `tags.csv`).
- `buildXlsxBuffer` produces a valid `.xlsx` readable by `ExcelJS.Workbook` with 8 worksheets and bold header rows, preserving numeric values for `quantity`, `unitPrice`, `value`.

- [ ] **Step 3: Run tests to verify failure**

Run: `cd backend && npx jest src/application/services/backup/tabular-export.spec.ts`
Expected: FAIL (`Cannot find module './tabular-export.js'`).

- [ ] **Step 4: Implement `backend/src/application/services/backup/tabular-export.ts`**

Implement `buildTabularSheets`, `serializeCsv`, `buildCsvZipBuffer`, `buildXlsxBuffer` with strict typing (`TabularColumn` with `key`, `header`, `type?: 'string' | 'number' | 'boolean' | 'date'`).

- [ ] **Step 5: Run tests to verify pass**

Run: `cd backend && npx jest src/application/services/backup/tabular-export.spec.ts`
Expected: PASS (all cases green).

- [ ] **Step 6: Commit**

```bash
git add backend/package.json backend/package-lock.json backend/src/application/services/backup/tabular-export.ts backend/src/application/services/backup/tabular-export.spec.ts
git commit -m "feat(backup): add tabular CSV zip and XLSX builders"
```

---

### Task 2: `BackupService`, `AdminController`, Swagger & Bruno

**Files:**
- Modify: `backend/src/application/services/backup/backup.service.ts`
- Modify: `backend/src/application/services/backup/backup.service.spec.ts`
- Modify: `backend/src/presentation/controllers/admin.controller.ts`
- Modify: `backend/src/presentation/controllers/admin.controller.spec.ts`
- Modify: `backend/test/admin-backup.e2e-spec.ts`
- Create: `.bruno/Strata/Admin/GetBackupCSV.bru`
- Create: `.bruno/Strata/Admin/GetBackupXLSX.bru`

**Interfaces:**
- Consumes: `buildTabularSheets`, `buildCsvZipBuffer`, `buildXlsxBuffer` from `./tabular-export.js`
- Produces:
  - `BackupService.exportCsvZip(): Promise<Buffer>`
  - `BackupService.exportXlsx(): Promise<Buffer>`
  - `GET /api/v1/admin/backup/csv` (`application/zip`, `attachment; filename="strata-backup-YYYY-MM-DD.zip"`)
  - `GET /api/v1/admin/backup/xlsx` (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `attachment; filename="strata-backup-YYYY-MM-DD.xlsx"`)

- [ ] **Step 1: Write failing unit tests in `backup.service.spec.ts` and `admin.controller.spec.ts`**

Assert:
- `backupService.exportCsvZip()` calls `collectAll` queries and returns a `Buffer`.
- `backupService.exportXlsx()` calls `collectAll` queries and returns a `Buffer`.
- `adminController.exportCsv(res)` sets `Content-Type: application/zip` and `Content-Disposition` with `strata-backup-YYYY-MM-DD.zip` and returns `StreamableFile`.
- `adminController.exportXlsx(res)` sets `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` and `Content-Disposition` with `strata-backup-YYYY-MM-DD.xlsx` and returns `StreamableFile`.

- [ ] **Step 2: Run unit tests to verify failure**

Run: `cd backend && npx jest src/application/services/backup/backup.service.spec.ts src/presentation/controllers/admin.controller.spec.ts`
Expected: FAIL (`exportCsvZip is not a function`, etc.).

- [ ] **Step 3: Implement `exportCsvZip` and `exportXlsx` in `BackupService` and endpoints in `AdminController` (with `@ApiOperation` / `@ApiResponse`)**

- [ ] **Step 4: Add e2e tests in `backend/test/admin-backup.e2e-spec.ts`**

Assert:
- `GET /api/v1/admin/backup/csv` returns `200`, `Content-Type` `application/zip`, `Content-Disposition` `strata-backup-YYYY-MM-DD.zip`, and valid ZIP containing all 8 CSVs with expected seeded/created asset row.
- `GET /api/v1/admin/backup/xlsx` returns `200`, `Content-Type` `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition` `strata-backup-YYYY-MM-DD.xlsx`, and valid `.xlsx` with 8 sheets.

- [ ] **Step 5: Add Bruno requests `.bruno/Strata/Admin/GetBackupCSV.bru` and `GetBackupXLSX.bru`**

- [ ] **Step 6: Run backend unit + coverage + e2e tests**

Run: `cd backend && npm run test:cov && npm run test:e2e`
Expected: PASS, coverage >= 90%.

- [ ] **Step 7: Commit**

```bash
git add backend/ .bruno/Strata/Admin/
git commit -m "feat(backend): add CSV zip and XLSX backup endpoints"
```

---

### Task 3: Frontend API, Hook, UI Buttons & Tests

**Files:**
- Modify: `front/src/lib/api/backup.ts`
- Modify: `front/src/components/settings/useBackupExport.ts`
- Modify: `front/src/components/settings/BackupSection.tsx`
- Create or Modify: `front/src/components/settings/__tests__/BackupSection.test.tsx` (and `useBackupExport` / `backup.ts` tests)
- Modify/Create: `front/e2e/` test for Settings backup buttons

**Interfaces:**
- Consumes: `GET /api/v1/admin/backup/csv`, `GET /api/v1/admin/backup/xlsx`
- Produces:
  - `backupApi.exportCsv(): Promise<void>`
  - `backupApi.exportXlsx(): Promise<void>`
  - `ExportFormat = 'json' | 'db' | 'csv' | 'xlsx'`
  - `useBackupExport()` returning `{ jsonStatus, dbStatus, csvStatus, xlsxStatus, exportNow }`
  - UI buttons in `BackupSection.tsx`: `Export CSV` (`aria-label="Export backup as CSV zip"`) and `Export .xlsx` (`aria-label="Export backup as Excel"`)

- [ ] **Step 1: Write failing unit tests for `backupApi.exportCsv` / `exportXlsx`, `useBackupExport`, and `BackupSection`**

Assert:
- `backupApi.exportCsv()` requests `/admin/backup/csv` with `{ responseType: 'blob' }` and triggers download `strata-backup-YYYY-MM-DD.zip`.
- `backupApi.exportXlsx()` requests `/admin/backup/xlsx` with `{ responseType: 'blob' }` and triggers download `strata-backup-YYYY-MM-DD.xlsx`.
- `BackupSection` renders `Export CSV` and `Export .xlsx` buttons and triggers `exportNow('csv')` / `exportNow('xlsx')`.

- [ ] **Step 2: Run frontend tests to verify failure**

Run: `cd front && npx vitest run`
Expected: FAIL.

- [ ] **Step 3: Implement `backup.ts`, `useBackupExport.ts`, `BackupSection.tsx`**

- [ ] **Step 4: Add frontend e2e test verifying `Export CSV` and `Export .xlsx` buttons on `/settings` trigger downloads**

- [ ] **Step 5: Run frontend unit coverage + e2e tests**

Run: `cd front && npx vitest run --coverage && npm run test:e2e`
Expected: PASS, coverage >= 90%.

- [ ] **Step 6: Commit**

```bash
git add front/
git commit -m "feat(front): add Export CSV and Export .xlsx buttons in Data Backup"
```

---

### Task 4: Documentation Update & Plan Execution Summary

**Files:**
- Modify: `docs/src/content/docs/backup.md`
- Modify: `docs/src/content/docs/plans/2026-11-29-spreadsheet-export.md` (append `## Execution Summary`)

- [ ] **Step 1: Update `docs/src/content/docs/backup.md`**

Document `Export CSV` (`.zip` of 8 denormalized CSVs) and `Export .xlsx` (8-sheet Excel workbook), endpoints `GET /api/v1/admin/backup/csv` and `GET /api/v1/admin/backup/xlsx`, and table contents.

- [ ] **Step 2: Verify docs build**

Run: `cd docs && npm run build`
Expected: Astro Starlight builds with 0 errors.

- [ ] **Step 3: Commit docs**

```bash
git add docs/
git commit -m "docs: document CSV zip and XLSX spreadsheet export"
```
