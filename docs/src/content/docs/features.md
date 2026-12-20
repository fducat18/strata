---
title: "✨ Features"
---


## Universal Asset Tracking

Strata organizes assets into **7 groups** (enum field on AssetType):

- **FINANCIAL** — cash, checking, stocks, bonds, crypto
- **SAVINGS** — savings accounts and user-defined savings products
- **REAL_ESTATE** — properties, rentals
- **PHYSICAL_COLLECTIONS** — LEGO, books, art, collectibles
- **PERSONAL_PROPERTY** — wardrobe, furniture, household items, electronics, vehicles
- **LIABILITIES** — mortgages, loans
- **OTHER** — miscellaneous assets 

## Flexible Organization

WordPress-style categories (many-to-many) plus hierarchical structure.

- Hierarchical: `Real Estate > Residential > Apartments`
- Cross-cutting: `Income Generating Assets`, `Primary Residence`
- Tags for additional metadata: `paris`, `vintage`, `collectible`

## Value Tracking

Monitor asset values over time with snapshots and transaction history. 

- **Asset Snapshots** — Record values at any point in time per asset
- **Transaction History** — Track acquisitions, disposals, and adjustments
- **Net Worth Snapshot** — Capture total net worth at any moment via POST `/api/v1/portfolio-snapshots`
- **Growth Visualization** — Understand how your wealth evolves over time

## Net Worth Overview

See your complete net worth across all asset types — loans and liabilities automatically reduce the total via negative snapshot values.

### Change Since the Previous Period

On the dashboard, the **Net Worth** and **Total Assets** cards show how much they moved since your previous entry period, for example `↑ 2.4% vs Nov 18, 2026`. Hover the line to see the change in money.

- **Previous period** — the last entry made in an earlier calendar month than your most recent entry. Entries spread over several days of a month count as one period, and months without entries are skipped.
- **Assets without a new snapshot** keep their last known value.
- **Newly acquired assets** count as a rise: the figure measures your wealth, not investment performance.
- **Sold assets** still count in the previous period if you held them then, so turning an asset into cash is not shown as a gain.
- Nothing is shown when there is no earlier period, or when the earlier value is zero or negative.

The history chart below leaves sold assets out of every date, so its value at the comparison date can differ.

### Net Worth History Chart

The chart shows your portfolio value over time and supports **4 filter modes**:

| Mode | Description |
|------|-------------|
| **Total only** | Single bar per date — total portfolio value |
| **By group** | Stacked bars by asset type **group** (FINANCIAL, SAVINGS, REAL_ESTATE, PERSONAL_PROPERTY, PHYSICAL_COLLECTIONS, LIABILITIES, OTHER) |
| **By asset type** | Stacked bars per individual asset type code |
| **By category** | Stacked bars per user-defined category |

Each chart series can be shown or hidden independently, with multiple series visible at once. Net Worth toggles the aggregate Assets and Liabilities series; Group, Type, and Category toggle their respective series. The chart rescales to the values of visible series.

**LIABILITIES group** assets always appear **below the zero axis** (red bars) — reflecting that loans reduce your net worth.

Portfolio snapshots are **calculated automatically** every time you add or modify an asset snapshot — no manual action needed.

## Major Purchase Planning

[Financing Scenarios](./features/financing-scenarios-poc) let users compare Cash Financing, Custom Down Payment Financing, and Full Financing before a purchase. Each option reports loan cost, savings return retained or lost, final projected savings, and Emergency Reserve risk. Scenarios save detached input snapshots and never change actual assets, liabilities, transactions, or PortfolioSnapshots.

## 🔮 Planned (v2)

- Budgeting and expense tracking
- Goal setting and progress tracking
- Multi-currency support
- Bank API / MCP integration via `ADJUST` transactions — new asset snapshot values flow in automatically, triggering the same portfolio snapshot recalculation cascade
