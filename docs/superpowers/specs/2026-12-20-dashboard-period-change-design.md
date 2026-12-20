# Dashboard Period Change Indicator: Design

**Status:** approved 2026-12-20 (Plannotator Inbox)
**Target release:** v1.8.0 (minor: new feature)

## Intent

The user enters asset snapshots about once a month. The dashboard should show,
discreetly, how much **Net Worth** and **Total Assets** moved since the previous
entry period.

## Behaviour

Each of the two cards gets one extra line under its existing subtitle:

    ↑ 2.4% vs Nov 18, 2026

- Green with ↑ for a rise, red with ↓ for a fall, muted "0.0%" without an arrow
  when the rounded change is zero. One decimal, formatted with the user's locale.
- Hovering the line shows the signed amount and the reference date.
- The Total Liabilities card is unchanged.

## Rules

1. **Latest period:** the calendar month (UTC) of the most recent asset snapshot.
   It does not depend on today's date.
2. **Reference date:** the most recent snapshot date in any earlier calendar month.
   Entries spread over several days of a month count as one period, and months
   without entries are skipped.
3. **Reference value:** for each asset, its latest snapshot on or before the
   reference date. Assets without one by then count as zero.
4. **Sold assets:** included in the reference value when their DISPOSE transaction
   is dated after the reference date. Still excluded from the current value.
5. **Net Worth** is assets minus liabilities. **Total Assets** excludes liabilities.
6. **Change:** (current - reference) / reference. The current values are the ones
   already displayed on the cards.
7. **No indicator** when there is no earlier period, or when that card's reference
   value is zero or negative.

A newly acquired asset counts as a rise: this measures wealth, not investment
performance.

## Known limit

The Net Worth History chart excludes sold assets from all dates, so its point at
the reference date can differ from the reference value used here. The chart is out
of scope.

## Approaches

| Approach | Trade-off |
|---|---|
| **A. Compute in the frontend (chosen)** | `GET /assets` already returns every asset, sold ones included, with its snapshots, and the dashboard already loads it. Only the sale date is missing: add one `disposalDate` field, mirroring `acquisitionDate`. No new endpoint or extra request. |
| B. New backend endpoint | Reusable by other API clients, but adds a route, queries, DTO, Bruno and Swagger for a single consumer. |
| C. Reuse stored `PortfolioSnapshot` rows | Cannot work: they hold net worth only, not total assets, and exclude sold assets. |

## Parts

- Backend asset response: new nullable `disposalDate`, read from the DISPOSE
  transaction (DTO with its Swagger annotation, and mapper). No database change.
- `front/src/lib/utils/periodChange.ts`: pure function, assets in, reference date
  and reference totals out, using `decimal.js`.
- `front/src/components/dashboard/PeriodChange.tsx`: renders one line, or nothing.
- `DashboardPage.tsx`: wires both cards.

## Testing

- Unit: multi-day periods, skipped months, year change, carried-forward values, new
  asset, asset sold before / on / after the reference date, liabilities, no earlier
  period, zero or negative reference, rise / fall / flat rendering.
- Backend e2e: `GET /assets` returns a sold asset with its snapshots and
  `disposalDate`, and `null` for an asset still held.
- Frontend e2e: the line appears on both cards and not on Total Liabilities.

## Documentation and release

Update `features.md`, `frontend.md` and `api.md`, add the plan page with its execution summary,
merge to `main`, wait for green CI, release v1.8.0, then add its release notes.
