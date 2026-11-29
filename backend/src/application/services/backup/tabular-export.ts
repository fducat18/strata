import JSZip from 'jszip';
import ExcelJS from 'exceljs';
import type { BackupData } from './backup.service.js';

export type TabularCell = string | number | boolean | Date | null;

export interface TabularColumn {
  key: string;
  header: string;
  width?: number;
}

export interface TabularSheet {
  name: string;
  filename: string;
  columns: TabularColumn[];
  rows: Record<string, TabularCell>[];
}

function toNumberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(String(value));
  return Number.isFinite(num) ? num : null;
}

function toDateOrNull(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) return value;
  const parsed = new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function groupManyToMany(
  links: Array<Record<string, unknown>>,
  idKey: string,
  lookup: Map<string, string>,
): Map<string, string[]> {
  const grouped = new Map<string, string[]>();
  for (const link of links) {
    const assetId = String(link.assetId ?? '');
    const label = lookup.get(String(link[idKey] ?? ''));
    if (!assetId || !label) continue;
    const list = grouped.get(assetId) ?? [];
    list.push(label);
    grouped.set(assetId, list);
  }
  for (const [k, list] of grouped) {
    grouped.set(k, list.sort((a, b) => a.localeCompare(b)));
  }
  return grouped;
}

export function buildTabularSheets(data: BackupData): TabularSheet[] {
  const assetTypeById = new Map<string, any>(
    data.assetTypes.map((at) => [at.id, at]),
  );
  const categoryNameById = new Map<string, string>(
    data.categories.map((c) => [c.id, c.name]),
  );
  const tagNameById = new Map<string, string>(
    data.tags.map((t) => [t.id, t.name]),
  );
  const assetNameById = new Map<string, string>(
    data.assets.map((a) => [a.id, a.name]),
  );

  const categoriesByAsset = groupManyToMany(
    data.categoriesOnAssets,
    'categoryId',
    categoryNameById,
  );
  const tagsByAsset = groupManyToMany(data.tagsOnAssets, 'tagId', tagNameById);

  return [
    {
      name: 'Assets',
      filename: 'assets.csv',
      columns: [
        { key: 'id', header: 'id', width: 38 },
        { key: 'name', header: 'name', width: 28 },
        { key: 'assetTypeCode', header: 'assetTypeCode', width: 18 },
        { key: 'assetTypeLabel', header: 'assetTypeLabel', width: 22 },
        { key: 'assetTypeGroup', header: 'assetTypeGroup', width: 20 },
        { key: 'categories', header: 'categories', width: 28 },
        { key: 'tags', header: 'tags', width: 24 },
        { key: 'quantity', header: 'quantity', width: 14 },
        { key: 'disposed', header: 'disposed', width: 10 },
        { key: 'createdAt', header: 'createdAt', width: 24 },
        { key: 'updatedAt', header: 'updatedAt', width: 24 },
      ],
      rows: data.assets.map((a) => {
        const assetType = assetTypeById.get(a.assetTypeId);
        return {
          id: a.id,
          name: a.name,
          assetTypeCode: assetType?.code ?? '',
          assetTypeLabel: assetType?.label ?? '',
          assetTypeGroup: assetType?.group ?? '',
          categories: (categoriesByAsset.get(a.id) ?? []).join('; '),
          tags: (tagsByAsset.get(a.id) ?? []).join('; '),
          quantity: toNumberOrNull(a.quantity),
          disposed: Boolean(a.disposed),
          createdAt: toDateOrNull(a.createdAt),
          updatedAt: toDateOrNull(a.updatedAt),
        };
      }),
    },
    {
      name: 'Transactions',
      filename: 'transactions.csv',
      columns: [
        { key: 'id', header: 'id', width: 38 },
        { key: 'assetId', header: 'assetId', width: 38 },
        { key: 'assetName', header: 'assetName', width: 28 },
        { key: 'type', header: 'type', width: 12 },
        { key: 'unitPrice', header: 'unitPrice', width: 16 },
        { key: 'quantity', header: 'quantity', width: 14 },
        { key: 'currency', header: 'currency', width: 10 },
        { key: 'occurredAt', header: 'occurredAt', width: 24 },
        { key: 'createdAt', header: 'createdAt', width: 24 },
      ],
      rows: data.transactions.map((t) => ({
        id: t.id,
        assetId: t.assetId,
        assetName: assetNameById.get(t.assetId) ?? '',
        type: t.type,
        unitPrice: toNumberOrNull(t.unitPrice),
        quantity: toNumberOrNull(t.quantity),
        currency: t.currency,
        occurredAt: toDateOrNull(t.occurredAt),
        createdAt: toDateOrNull(t.createdAt),
      })),
    },
    {
      name: 'AssetSnapshots',
      filename: 'asset_snapshots.csv',
      columns: [
        { key: 'id', header: 'id', width: 38 },
        { key: 'assetId', header: 'assetId', width: 38 },
        { key: 'assetName', header: 'assetName', width: 28 },
        { key: 'value', header: 'value', width: 16 },
        { key: 'observedAt', header: 'observedAt', width: 24 },
        { key: 'createdAt', header: 'createdAt', width: 24 },
      ],
      rows: data.assetSnapshots.map((s) => ({
        id: s.id,
        assetId: s.assetId,
        assetName: assetNameById.get(s.assetId) ?? '',
        value: toNumberOrNull(s.value),
        observedAt: toDateOrNull(s.observedAt),
        createdAt: toDateOrNull(s.createdAt),
      })),
    },
    {
      name: 'PortfolioSnapshots',
      filename: 'portfolio_snapshots.csv',
      columns: [
        { key: 'id', header: 'id', width: 38 },
        { key: 'value', header: 'value', width: 16 },
        { key: 'currency', header: 'currency', width: 10 },
        { key: 'notes', header: 'notes', width: 36 },
        { key: 'observedAt', header: 'observedAt', width: 24 },
        { key: 'createdAt', header: 'createdAt', width: 24 },
      ],
      rows: data.portfolioSnapshots.map((p) => ({
        id: p.id,
        value: toNumberOrNull(p.value),
        currency: p.currency,
        notes: p.notes ?? '',
        observedAt: toDateOrNull(p.observedAt),
        createdAt: toDateOrNull(p.createdAt),
      })),
    },
    {
      name: 'FinancingScenarios',
      filename: 'financing_scenarios.csv',
      columns: [
        { key: 'id', header: 'id', width: 38 },
        { key: 'name', header: 'name', width: 28 },
        { key: 'currency', header: 'currency', width: 10 },
        { key: 'inputsJson', header: 'inputsJson', width: 48 },
        { key: 'createdAt', header: 'createdAt', width: 24 },
        { key: 'updatedAt', header: 'updatedAt', width: 24 },
      ],
      rows: data.financingScenarios.map((f) => ({
        id: f.id,
        name: f.name,
        currency: f.currency,
        inputsJson: f.inputsJson,
        createdAt: toDateOrNull(f.createdAt),
        updatedAt: toDateOrNull(f.updatedAt),
      })),
    },
    {
      name: 'AssetTypes',
      filename: 'asset_types.csv',
      columns: [
        { key: 'id', header: 'id', width: 38 },
        { key: 'code', header: 'code', width: 18 },
        { key: 'label', header: 'label', width: 24 },
        { key: 'group', header: 'group', width: 20 },
      ],
      rows: data.assetTypes.map((at) => ({
        id: at.id,
        code: at.code,
        label: at.label,
        group: at.group,
      })),
    },
    {
      name: 'Categories',
      filename: 'categories.csv',
      columns: [
        { key: 'id', header: 'id', width: 38 },
        { key: 'name', header: 'name', width: 26 },
        { key: 'parentId', header: 'parentId', width: 38 },
        { key: 'parentName', header: 'parentName', width: 26 },
      ],
      rows: data.categories.map((c) => ({
        id: c.id,
        name: c.name,
        parentId: c.parentId ?? '',
        parentName: c.parentId ? (categoryNameById.get(c.parentId) ?? '') : '',
      })),
    },
    {
      name: 'Tags',
      filename: 'tags.csv',
      columns: [
        { key: 'id', header: 'id', width: 38 },
        { key: 'name', header: 'name', width: 26 },
      ],
      rows: data.tags.map((t) => ({
        id: t.id,
        name: t.name,
      })),
    },
  ];
}

function escapeCsvCell(value: TabularCell): string {
  if (value === null || value === undefined) return '';
  const raw = value instanceof Date ? value.toISOString() : String(value);
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

export function serializeCsv(sheet: TabularSheet): string {
  const headerLine = sheet.columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = sheet.rows.map((row) =>
    sheet.columns.map((c) => escapeCsvCell(row[c.key] ?? null)).join(','),
  );
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}\r\n`;
}

export async function buildCsvZipBuffer(
  sheets: TabularSheet[],
): Promise<Buffer> {
  const zip = new JSZip();
  for (const sheet of sheets) {
    zip.file(sheet.filename, serializeCsv(sheet));
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export async function buildXlsxBuffer(sheets: TabularSheet[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();

  for (const sheet of sheets) {
    const ws = workbook.addWorksheet(sheet.name);
    ws.columns = sheet.columns.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.width ?? 20,
    }));
    ws.getRow(1).font = { bold: true };
    for (const row of sheet.rows) {
      ws.addRow(row);
    }
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
