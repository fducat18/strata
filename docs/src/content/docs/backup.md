---
title: "Backup & Restore"
---

> 🛡️ **How do I operate Strata?** Backup, recovery, migrations, and versioning — everything you need to keep your data safe and the app running.

## Why backups exist

Strata is a **single-user, self-hosted app** backed by a local SQLite file
(`backend/.data/strata.db`). There is no cloud, no shared service, no operator
watching over your data — your data is **your** responsibility. To make that
responsibility easy to discharge, Strata supports two complementary backup
paths: a **portable JSON dump** via the `/admin/backup` API (also exposed in
the Settings UI), and the **raw SQLite file** which you can copy yourself.
Either one is sufficient to restore; keeping both is belt-and-braces.

---

## What's in a backup vs what's NOT

A JSON backup contains **every row of every domain table** managed by Strata:

| Included                                               | NOT included                                       |
| ------------------------------------------------------ | -------------------------------------------------- |
| Asset types (`assetTypes`)                             | Auth tokens, sessions, API keys (none exist today) |
| Categories (`categories`, including parent hierarchy)  | Application logs (`backend/logs/`, stdout)         |
| Tags (`tags`)                                          | Anything outside `backend/.data/strata.db`         |
| Assets (`assets`)                                      | Frontend localStorage (theme, locale preferences)  |
| Asset snapshots (`assetSnapshots`)                     | Prisma migration history rows                      |
| Portfolio snapshots (`portfolioSnapshots`)             | OS-level backups, Docker volumes other than `.data` |
| Transactions (`transactions`)                          | Generated/derived data (it's recomputed on read)   |
| Join rows (`categoriesOnAssets`, `tagsOnAssets`)       |                                                    |
| Saved scenario inputs (`financingScenarios`)           |                                                    |

If you store attachments, screenshots, or notes outside the database, **back
those up separately** — Strata won't see them.

---

## JSON backup format

The export endpoint returns a single JSON document with three top-level keys:

```json
{
  "schemaVersion": "1",
  "exportedAt": "2025-01-15T09:42:11.123Z",
  "data": {
    "assetTypes":         [ /* ... */ ],
    "categories":         [ /* ... */ ],
    "tags":               [ /* ... */ ],
    "assets":             [ /* ... */ ],
    "assetSnapshots":     [ /* ... */ ],
    "portfolioSnapshots": [ /* ... */ ],
    "transactions":       [ /* ... */ ],
    "categoriesOnAssets": [ /* ... */ ],
    "tagsOnAssets":       [ /* ... */ ],
    "financingScenarios": [ /* ... */ ]
  }
}
```

Minimal example:

```json
{
  "schemaVersion": "1",
  "exportedAt": "2025-01-15T09:42:11.123Z",
  "data": {
    "assetTypes": [
      { "id": "at_cash", "code": "CASH", "label": "Cash" }
    ],
    "assets": [
      { "id": "a_1", "assetTypeId": "at_cash", "name": "Wallet", "quantity": "1.00000000" }
    ],
    "assetSnapshots": [
      { "id": "s_1", "assetId": "a_1", "value": "250.00", "currency": "EUR", "observedAt": "2025-01-15T00:00:00.000Z" }
    ],
    "portfolioSnapshots": [
      { "id": "ps_1", "value": "250.00", "currency": "EUR", "observedAt": "2025-01-15T00:00:00.000Z" }
    ],
    "categories": [], "tags": [],
    "transactions": [],
    "categoriesOnAssets": [], "tagsOnAssets": [],
    "financingScenarios": []
  }
}
```

### Serialization rules

- **`Decimal` values** (monetary amounts, quantities) are emitted as **strings**
  in plain decimal notation (no scientific notation). This avoids any
  floating-point loss.
- **`exportedAt`** is optional ISO 8601 metadata describing when a backup was
  created. Current exports include it; restore accepts but ignores it. Older
  backups without it remain valid.
- **Entity timestamps** (fields ending in `At` inside `data`) are ISO 8601
  strings; they are parsed back to `Date` on import.
- Saved financing scenarios are exported with their `inputsJson` snapshots and
  timestamps. Projections are derived from those assumptions, not accounting
  records.

### `schemaVersion` strategy

`schemaVersion` is currently **`"1"`**. The contract:

- **Bump on breaking format changes only** — renamed/removed fields, structural
  reshapes, semantic changes that the importer can't auto-handle.
- **Don't bump for additive changes** — new optional fields, new entity tables.
  Older backups stay restorable; new fields simply default.
- The optional `financingScenarios` field was added without changing version 1;
  a version-1 backup created earlier restores with no saved scenarios.
- When bumped, Strata ships a **migration note** in the release notes
  describing how to upgrade an older JSON to the new version (and, where
  feasible, a one-shot conversion script).

The `/admin/restore` endpoint **rejects unknown versions** with HTTP 400 rather
than guessing — you'll never silently lose data to a format mismatch.

---

## API: Export

```bash
curl -fsS http://localhost:3000/api/v1/admin/backup \
  -o "strata-backup-$(date +%F).json"
```

Result: a file like `strata-backup-2025-01-15.json` in your current directory.
The file is plain JSON — open it in any editor, diff it, grep it.

---

## API: Restore

The restore endpoint accepts the same payload shape, plus an optional `mode`:

| Mode      | Behaviour                                                                 |
| --------- | ------------------------------------------------------------------------- |
| `replace` | (default) **Wipe** every domain table, then insert the backup. Destructive. |
| `merge`   | **Upsert** rows by primary key. Existing rows with matching ids are updated; non-matching rows are kept. |

Both modes run inside a single Prisma transaction — if any row fails, the
entire restore is rolled back (all-or-nothing).

JSON request bodies are limited to **10 MiB** across the API. Requests above
this limit, including restore payloads, are rejected with HTTP 413.

### Replace (clean restore)

> ⚠️ **`replace` deletes everything currently in the database** before inserting
> the backup. Take a fresh export _first_ if there's any chance you want to keep
> the current state.

```bash
curl -fsS -X POST http://localhost:3000/api/v1/admin/restore \
  -H 'Content-Type: application/json' \
  --data-binary @strata-backup-2025-01-15.json
```

(The exported file already has the `{schemaVersion, exportedAt, data}` shape
the endpoint expects. `mode` defaults to `replace`.)

### Merge (additive)

```bash
jq '. + {mode: "merge"}' strata-backup-2025-01-15.json \
  | curl -fsS -X POST http://localhost:3000/api/v1/admin/restore \
      -H 'Content-Type: application/json' \
      --data-binary @-
```

Response:

```json
{
  "schemaVersion": "1",
  "mode": "replace",
  "counts": {
    "assetTypes": 13,
    "categories": 5,
    "tags": 3,
    "assets": 12,
    "assetSnapshots": 47,
    "portfolioSnapshots": 8,
    "transactions": 0,
    "categoriesOnAssets": 9,
    "tagsOnAssets": 4,
    "financingScenarios": 2
  }
}
```

`counts` is the number of rows the importer touched per table — a quick sanity
check against your expectations.

---

## UI: Tauri / Web

The Settings page (`front/` → **Settings → Backup**) wraps the same two
endpoints with a friendlier flow:

- **Export JSON** — click *Export JSON*; the browser (or Tauri file dialog) prompts you
  to save `strata-backup-YYYY-MM-DD.json` wherever you want.
- **Export .db** — click *Export .db*; downloads `strata-backup-YYYY-MM-DD.db`,
  the raw SQLite file. Open it directly in any SQLite viewer
  (e.g. the [SQLite Viewer VSCode extension](https://marketplace.visualstudio.com/items?itemName=qwtel.sqlite-viewer))
  without needing to run the app. Uses `GET /api/v1/admin/backup/sqlite`.
- **Export CSV** — click *Export CSV*; downloads `strata-backup-YYYY-MM-DD.zip`, a
  ZIP archive containing **8 denormalized CSV files** ready to open in Excel or Google Sheets
  (see [Spreadsheet exports](#spreadsheet-exports-csv-and-xlsx) below).
- **Export .xlsx** — click *Export .xlsx*; downloads `strata-backup-YYYY-MM-DD.xlsx`,
  a single multi-sheet Excel workbook with the same 8 datasets — one click to open.
- **Import** — click *Import*, pick a `.json` file with the file picker, review
  the parsed summary, then confirm. The confirm step is deliberate: import
  defaults to `replace` mode and overwrites your current data.

> **Note on `.db` exports:** The download is a point-in-time snapshot of the
> SQLite main database file. WAL journal entries not yet checkpointed may not
> be reflected. For a guaranteed-consistent copy, stop the backend before
> copying the file manually.

Under the hood the JSON export/import uses `GET /api/v1/admin/backup` and
`POST /api/v1/admin/restore`; the `.db` button uses `GET /api/v1/admin/backup/sqlite`;
CSV uses `GET /api/v1/admin/backup/csv`; XLSX uses `GET /api/v1/admin/backup/xlsx`.

---

## Spreadsheet exports (CSV and XLSX)

These two formats are designed for **resilience and anti-lock-in**: if Strata
ever becomes permanently unavailable, you can open your financial data directly
in Excel or Google Sheets without scripts or database tools.

### What's included

Both formats produce the **same 8 datasets**, fully denormalized for human readability:

| File / Sheet         | Contents                                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------|
| `assets.csv`         | id, name, assetTypeCode, assetTypeLabel, assetTypeGroup, categories (`;`-separated), tags (`;`-separated), quantity, disposed, createdAt, updatedAt |
| `transactions.csv`   | id, assetId, **assetName**, type, unitPrice, quantity, currency, occurredAt, createdAt                  |
| `asset_snapshots.csv`| id, assetId, **assetName**, value, observedAt, createdAt                                                |
| `portfolio_snapshots.csv` | id, value, currency, notes, observedAt, createdAt                                                 |
| `financing_scenarios.csv` | id, name, currency, inputsJson, createdAt, updatedAt                                              |
| `asset_types.csv`    | id, code, label, group                                                                                  |
| `categories.csv`     | id, name, parentId, **parentName**                                                                      |
| `tags.csv`           | id, name                                                                                                |

> [!TIP]
> Human-readable labels (`assetName`, `assetTypeLabel`, `categories`, `tags`, `parentName`) are
> denormalized alongside IDs so you can read and filter the spreadsheet without joining tables.

### CSV specifics

- **Encoding:** UTF-8 with BOM (`\uFEFF`) — Excel and LibreOffice open accented characters correctly.
- **Delimiter:** comma (`,`), RFC 4180 escaping (fields containing commas, double-quotes, or newlines are double-quoted).
- **Line endings:** `\r\n` (Windows-compatible).
- **Dates:** ISO 8601 strings (e.g. `2026-11-29T12:00:00.000Z`).

### XLSX specifics

- 8 worksheets, one per dataset, with **bold header rows**.
- Numeric columns (`quantity`, `unitPrice`, `value`) are stored as native Excel numbers.
- Date columns are stored as native Excel dates.

### Endpoints

```
GET /api/v1/admin/backup/csv   → application/zip
GET /api/v1/admin/backup/xlsx  → application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
```

---

## Raw SQLite alternative

For a **full-fidelity, byte-for-byte copy**, you can also copy the database file
directly from the filesystem (requires stopping the server first for consistency):

```bash
# Stop the backend (or `docker-compose stop backend`) so SQLite isn't mid-write
cp backend/.data/strata.db backup-strata-$(date +%F).db
```

When to prefer the raw file:

- You want **identical** state restored — including Prisma migration history
  and any future tables not yet covered by the JSON exporter.
- You want the smallest possible recovery (no API needed — just drop the file
  back into `backend/.data/`).
- You're snapshotting before a risky operation and want a one-line rollback.

When to prefer JSON:

- You're moving between machines / OSes / Docker volumes.
- You want a human-readable, diff-able, grep-able archive.
- You want forward-compatibility across schema changes (the importer normalises
  old shapes; a raw `.db` from an older Prisma schema may not open against a
  newer binary without running migrations).

**Both at once is fine.** Recommended.

---

## Restoring on a fresh laptop

The "three years from now, new laptop, where do I start?" recipe. See also
[Quick Start → Recovery](/docs/quickstart/#recovery-fresh-laptop-three-years-from-now)
for the full walkthrough; below is the short version assuming you have a JSON
backup in hand.

```bash
# 1. Install Docker Desktop, then:
git clone https://github.com/fducat18/strata.git
cd strata

# 2. Boot the stack — this applies migrations and seeds reference data.
docker-compose up --build -d
# Wait until backend logs show "Nest application successfully started"

# 3. Restore your backup (replace mode wipes the freshly-seeded empty DB).
curl -fsS -X POST http://localhost:3000/api/v1/admin/restore \
  -H 'Content-Type: application/json' \
  --data-binary @/path/to/strata-backup-YYYY-MM-DD.json

# 4. Verify.
curl -fsS http://localhost:3000/api/v1/assets | jq 'length'
curl -fsS http://localhost:3000/api/v1/portfolio-snapshots | jq 'length'
open http://localhost:6543
```

If you also kept the raw `strata.db`, you can skip step 3 entirely:

```bash
docker-compose down
cp /path/to/your/strata.db backend/.data/strata.db
docker-compose up -d
```

---

## Backup hygiene tips

- **Encrypt at rest.** Backups contain your full financial picture. Store them
  in an encrypted volume (FileVault / LUKS / VeraCrypt) or encrypt the file
  itself: `gpg --symmetric --cipher-algo AES256 strata-backup-2025-01-15.json`.
- **Keep an off-laptop copy.** A backup that lives only on the laptop you're
  trying to recover is not a backup. Cloud storage (encrypted), an external
  drive, a second machine — anything off-machine.
- **Export on a schedule.** A reasonable baseline:
  - Manual export after any large data-entry session.
  - Automated weekly export (a cron + the `curl` snippet above).
  - Monthly raw `strata.db` copy as a "belt" backup.
- **Test the restore.** Once a quarter, restore your latest backup into a
  throwaway directory and confirm the dashboard looks right. An untested
  backup is a wish, not a backup.
- **Version your backups.** Keep at least the last few — if a corrupted state
  gets exported, you'll want yesterday's file, not just today's.

---

## Troubleshooting

### `Unsupported backup schemaVersion 'X', expected '1'`

The file you're importing was produced by a Strata version with a different
backup format. Check release notes for a migration script, or open the file
and bump `schemaVersion` only if the release notes say it's safe.

### `400 Bad Request` on restore

`RestoreBackupDto` validates that `schemaVersion` is a non-empty string and
`data` is an object, and validates `exportedAt` when present as an ISO 8601
date string. The most common causes:

- The file is wrapped in something extra (e.g. an `axios` response with
  `{ data: { schemaVersion, ... } }`). Send the inner object only.
- `Content-Type` is not `application/json`.
- The file was edited by hand and is no longer valid JSON (`jq . file.json`
  to verify).

### `413 Payload Too Large` on restore

JSON request bodies have a global **10 MiB** limit. Reduce the backup size or
use the [raw SQLite workflow](#raw-sqlite-alternative) for a larger database.

### Partial restore? (no — it's all-or-nothing)

The importer runs every delete + every insert inside a single Prisma
transaction. If any single row fails (FK violation, unique-constraint
collision in `merge` mode, malformed value), the **whole transaction is rolled
back** and your existing data is untouched. There is no "half-restored" state
to clean up.

### `replace` deleted my data and the import then failed

It can't — the wipe and the inserts are in the same transaction. If you see
empty tables after a failed restore, something else is wrong (e.g. you ran a
manual `DELETE` separately). Restore from your most recent backup.

### Decimal precision drift

All `Decimal` fields round-trip as strings. If you see a value like `"1.5"`
restored as `"1.50"`, that's expected: Prisma re-formats Decimals according to
their column scale (`Numeric(20, 2)` for money, `Numeric(20, 8)` for
quantities). The mathematical value is identical.
