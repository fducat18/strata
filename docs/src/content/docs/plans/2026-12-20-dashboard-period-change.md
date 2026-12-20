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
