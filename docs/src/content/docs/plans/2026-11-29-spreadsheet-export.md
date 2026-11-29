---
title: "2026-11-29: Spreadsheet Export (CSV zip + Excel xlsx)"
description: "Add human-readable CSV zip and multi-sheet Excel exports alongside JSON and SQLite backups."
---

> **Spec:** `docs/superpowers/specs/2026-11-29-spreadsheet-export-design.md`  
> **Implementation Plan:** `docs/superpowers/plans/2026-11-29-spreadsheet-export.md`

## Summary

Add two spreadsheet-ready export formats to the **Data Backup** section in Settings:

- **Export CSV** (`GET /api/v1/admin/backup/csv`) — `.zip` archive containing 8 UTF-8 BOM, RFC 4180 CSV files (`assets.csv`, `transactions.csv`, `asset_snapshots.csv`, `portfolio_snapshots.csv`, `financing_scenarios.csv`, `asset_types.csv`, `categories.csv`, `tags.csv`).
- **Export .xlsx** (`GET /api/v1/admin/backup/xlsx`) — single multi-sheet Excel workbook with the same 8 denormalized datasets and native numeric/date cell types.

Both formats share a pure tabular projection helper over `BackupService.collectAll()` so Excel/Google Sheets users get human-readable labels (`assetTypeLabel`, `categories`, `tags`, `assetName`, `parentName`) alongside IDs.
