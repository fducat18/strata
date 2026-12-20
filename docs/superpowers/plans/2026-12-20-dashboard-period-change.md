# Dashboard Period Change Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show the percentage change since the previous entry period on the Net Worth and Total Assets cards.

**Architecture:** The asset API gains a nullable `disposalDate`. A pure frontend function derives the reference date and totals from the assets the dashboard already loads. A small component renders the line.

**Tech Stack:** NestJS, Jest, React, decimal.js, Vitest, Playwright, Astro Starlight.

**Spec:** `docs/superpowers/specs/2026-12-20-dashboard-period-change-design.md`

## Global Constraints

- Periods are UTC calendar months; never derived from today's date.
- Money uses `decimal.js`, never `parseFloat`.
- One decimal, user's locale. Copy: `↑ 2.4% vs Nov 18, 2026`.
- No indicator without an earlier period or when the reference is <= 0.
- Total Liabilities and the Net Worth History chart are unchanged.
- No database change. No new endpoint, so no new Bruno request.

## Review Focus

1. Entries on consecutive days of one month compare to the previous month, not to the day before (Task 2).
2. January compares to December of the previous year (Task 2).
3. A change that rounds to 0.0% is neutral, with no arrow and no "-0.0%" (Task 3).
4. A net worth that becomes negative from a positive reference shows a fall above 100% (Task 2).
5. An asset sold with no recorded sale date is left out of the reference instead of crashing (Task 2).

### Task 1: Expose `disposalDate`

**Files:** modify `backend/src/presentation/dto/responses/asset.response.ts`, `backend/src/presentation/controllers/mappers/asset.mapper.ts`, `front/src/lib/types/index.ts`; create `mappers/asset.mapper.spec.ts`; extend `backend/test/app.e2e-spec.ts`.

**Produces:** `AssetResponseDto.disposalDate?: string | null` (ISO), same on frontend `Asset`.

- [ ] Failing unit test: ISO date from the DISPOSE transaction, `null` without one
- [ ] Failing e2e assertions: `null` while held; after dispose, `GET /assets` returns the asset with snapshots and `disposalDate` `2025-06-01T00:00:00.000Z`
- [ ] Implement, mirroring `acquisitionDate`; run both suites; commit

### Task 2: `front/src/lib/utils/periodChange.ts`

**Produces:**

- `interface PeriodReference { date: string; netWorth: Decimal; totalAssets: Decimal }`
- `getPreviousPeriodReference(assets: Asset[]): PeriodReference | null`
- `computeChange(current: MoneyInput, reference: Decimal): { amount: Decimal; ratio: Decimal } | null`

- [ ] Failing tests for every rule in the spec and Review Focus 1, 2, 4, 5
- [ ] Implement; run; commit

### Task 3: `front/src/components/dashboard/PeriodChange.tsx`

**Consumes:** Task 2. **Produces:** `PeriodChange({ current, reference, date, currency }: { current: MoneyInput; reference: Decimal; date: string; currency: string })`

- [ ] Failing tests: rise, fall, flat, hidden, tooltip with signed amount and date, locale
- [ ] Failing `DashboardPage` tests: line on both cards, none on Total Liabilities, none with a single period
- [ ] Failing Playwright test with mocked APIs in `front/e2e/dashboard-period-change.spec.ts`
- [ ] Implement and wire into `DashboardPage.tsx`; run; commit

### Task 4: Verify, document, release

- [ ] Check the real app against a copy of the local database
- [ ] Update `features.md`, `frontend.md`, `api.md`; build docs
- [ ] All gates green; review the branch; merge to `main`; push; wait for CI
- [ ] `npm run release -- 1.8.0`; release notes page and index row; execution summary
