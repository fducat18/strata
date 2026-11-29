import JSZip from 'jszip';
import ExcelJS from 'exceljs';
import { Decimal } from 'decimal.js';
import type { BackupData } from './backup.service.js';
import {
  buildCsvZipBuffer,
  buildTabularSheets,
  buildXlsxBuffer,
  serializeCsv,
} from './tabular-export.js';

function makeSampleData(): BackupData {
  const now = new Date('2026-11-29T12:00:00.000Z');
  return {
    assetTypes: [
      { id: 'at-1', code: 'STOCK', label: 'Stocks & ETFs', group: 'FINANCIAL' },
      { id: 'at-2', code: 'CASH', label: 'Cash', group: 'SAVINGS' },
    ],
    categories: [
      { id: 'cat-1', name: 'Investments', parentId: null },
      { id: 'cat-2', name: 'Equity, "Core"', parentId: 'cat-1' },
    ],
    tags: [
      { id: 'tag-1', name: 'long-term' },
      { id: 'tag-2', name: 'pea' },
    ],
    assets: [
      {
        id: 'asset-1',
        name: 'MSCI World, "ETF"\nCore',
        quantity: new Decimal('12.5'),
        disposed: false,
        assetTypeId: 'at-1',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'asset-2',
        name: 'Empty Asset',
        quantity: null,
        disposed: true,
        assetTypeId: 'at-2',
        createdAt: now,
        updatedAt: now,
      },
    ],
    categoriesOnAssets: [{ assetId: 'asset-1', categoryId: 'cat-2' }],
    tagsOnAssets: [
      { assetId: 'asset-1', tagId: 'tag-2' },
      { assetId: 'asset-1', tagId: 'tag-1' },
    ],
    transactions: [
      {
        id: 'tx-1',
        assetId: 'asset-1',
        type: 'ACQUIRE',
        unitPrice: new Decimal('100.25'),
        quantity: new Decimal('12.5'),
        currency: 'EUR',
        occurredAt: now,
        createdAt: now,
      },
    ],
    assetSnapshots: [
      {
        id: 'as-1',
        assetId: 'asset-1',
        value: new Decimal('1500.50'),
        observedAt: now,
        createdAt: now,
      },
    ],
    portfolioSnapshots: [
      {
        id: 'ps-1',
        value: new Decimal('2500.75'),
        currency: 'EUR',
        notes: 'Monthly close',
        observedAt: now,
        createdAt: now,
      },
    ],
    financingScenarios: [
      {
        id: 'fs-1',
        name: 'Home Loan',
        currency: 'EUR',
        inputsJson: '{"rate":3.2}',
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

function makeEmptyData(): BackupData {
  return {
    assetTypes: [],
    categories: [],
    tags: [],
    assets: [],
    assetSnapshots: [],
    portfolioSnapshots: [],
    transactions: [],
    categoriesOnAssets: [],
    tagsOnAssets: [],
    financingScenarios: [],
  };
}

describe('tabular-export', () => {
  it('buildTabularSheets returns all 8 sheets with denormalized labels', () => {
    const sheets = buildTabularSheets(makeSampleData());

    expect(sheets.map((s) => s.name)).toEqual([
      'Assets',
      'Transactions',
      'AssetSnapshots',
      'PortfolioSnapshots',
      'FinancingScenarios',
      'AssetTypes',
      'Categories',
      'Tags',
    ]);

    const assets = sheets[0];
    expect(assets.rows).toHaveLength(2);
    expect(assets.rows[0]).toMatchObject({
      id: 'asset-1',
      name: 'MSCI World, "ETF"\nCore',
      assetTypeCode: 'STOCK',
      assetTypeLabel: 'Stocks & ETFs',
      assetTypeGroup: 'FINANCIAL',
      categories: 'Equity, "Core"',
      tags: 'long-term; pea',
      quantity: 12.5,
      disposed: false,
    });
    expect(assets.rows[1]).toMatchObject({
      id: 'asset-2',
      categories: '',
      tags: '',
      quantity: null,
      disposed: true,
    });

    const txs = sheets[1];
    expect(txs.rows[0]).toMatchObject({
      id: 'tx-1',
      assetId: 'asset-1',
      assetName: 'MSCI World, "ETF"\nCore',
      type: 'ACQUIRE',
      unitPrice: 100.25,
      quantity: 12.5,
      currency: 'EUR',
    });

    const assetSnapshots = sheets[2];
    expect(assetSnapshots.rows[0]).toMatchObject({
      id: 'as-1',
      assetId: 'asset-1',
      assetName: 'MSCI World, "ETF"\nCore',
      value: 1500.5,
    });

    const categories = sheets[6];
    expect(categories.rows).toEqual([
      { id: 'cat-1', name: 'Investments', parentId: '', parentName: '' },
      {
        id: 'cat-2',
        name: 'Equity, "Core"',
        parentId: 'cat-1',
        parentName: 'Investments',
      },
    ]);
  });

  it('serializeCsv prepends UTF-8 BOM and escapes RFC 4180 fields', () => {
    const sheets = buildTabularSheets(makeSampleData());
    const csv = serializeCsv(sheets[0]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"MSCI World, ""ETF""\nCore"');
    expect(csv).toContain('"Equity, ""Core"""');
    expect(csv).toContain('2026-11-29T12:00:00.000Z');
  });

  it('buildCsvZipBuffer writes all 8 CSV files into a valid zip', async () => {
    const sheets = buildTabularSheets(makeSampleData());
    const buf = await buildCsvZipBuffer(sheets);
    const zip = await JSZip.loadAsync(buf);

    expect(Object.keys(zip.files).sort()).toEqual([
      'asset_snapshots.csv',
      'asset_types.csv',
      'assets.csv',
      'categories.csv',
      'financing_scenarios.csv',
      'portfolio_snapshots.csv',
      'tags.csv',
      'transactions.csv',
    ]);

    const assetsCsv = await zip.file('assets.csv')!.async('string');
    expect(assetsCsv.startsWith('\uFEFF')).toBe(true);
    expect(assetsCsv).toContain('Stocks & ETFs');
  });

  it('buildXlsxBuffer writes all 8 worksheets with bold headers and typed numbers', async () => {
    const sheets = buildTabularSheets(makeSampleData());
    const buf = await buildXlsxBuffer(sheets);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      'Assets',
      'Transactions',
      'AssetSnapshots',
      'PortfolioSnapshots',
      'FinancingScenarios',
      'AssetTypes',
      'Categories',
      'Tags',
    ]);

    const assetsSheet = wb.getWorksheet('Assets')!;
    expect(assetsSheet.getRow(1).font?.bold).toBe(true);
    expect(assetsSheet.getRow(1).getCell(8).value).toBe('quantity');
    expect(assetsSheet.getRow(2).getCell(8).value).toBe(12.5);
  });

  it('handles empty database cleanly for both zip and xlsx', async () => {
    const sheets = buildTabularSheets(makeEmptyData());
    expect(sheets).toHaveLength(8);
    expect(sheets.every((s) => s.rows.length === 0)).toBe(true);

    const zipBuf = await buildCsvZipBuffer(sheets);
    const zip = await JSZip.loadAsync(zipBuf);
    expect(Object.keys(zip.files)).toHaveLength(8);

    const xlsxBuf = await buildXlsxBuffer(sheets);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxBuf as unknown as ArrayBuffer);
    expect(wb.worksheets).toHaveLength(8);
  });
});
