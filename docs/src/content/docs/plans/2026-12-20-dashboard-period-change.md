---
title: "2026-12-20: Dashboard period change indicator"
description: "Show the percentage change since the previous entry period on the Net Worth and Total Assets cards."
---

> **Spec:** `docs/superpowers/specs/2026-12-20-dashboard-period-change-design.md`  
> **Implementation Plan:** `docs/superpowers/plans/2026-12-20-dashboard-period-change.md`

## Summary

Snapshots are entered about once a month. The **Net Worth** and **Total Assets** cards gain a discreet line, `↑ 2.4% vs Nov 18, 2026`, comparing the current value to the previous entry period.

## Decisions

- **Period:** the last entry made in an earlier calendar month than the latest entry. Comparing to the previous entry date was rejected because entries are often spread over several days. A fixed 30-day window was rejected because it can skip an entry.
- **Missing snapshots:** an asset keeps its last known value.
- **Sold assets:** counted in the reference if still held at that date, so selling an asset for cash does not look like a gain.
- **Where it is computed:** in the frontend, from the assets the dashboard already loads. `GET /assets` gains a `disposalDate` field. A dedicated endpoint was rejected as too much for one consumer, and stored portfolio snapshots hold net worth only.

## Known limit

The Net Worth History chart still leaves out sold assets, so its point at the reference date can differ from the reference used here.

## Execution Summary

- **Actual changes:** as planned. `GET /assets` returns `disposalDate`; `periodChange.ts` computes the reference; `PeriodChange` renders the line on both cards.
- **Deviations:** none in behaviour. No new endpoint, so no new Bruno request.
- **Test results:** backend unit 362 passed (97.3% statements), backend e2e 80 passed, frontend unit 501 passed (95.96% statements), frontend e2e 39 passed, docs build and release tooling tests passed. CI on `main` was green before the release.
- **Manual check:** run against a copy of a real database; the displayed percentages matched an independent SQL calculation.
- **Commits:** `1311042`, `693768f`, `6a84f40`, `251bfbf`, `c9d06a6`.
- **Release:** [v1.8.0](../../releases/v1-8-0/), tag and GitHub release published.
- **Key discoveries:** the asset API exposed the acquisition date but not the sale date, which the calculation needs. The Net Worth History chart leaves sold assets out of past dates, so it can differ from the reference used by the indicator.
