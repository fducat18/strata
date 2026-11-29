/**
 * Hook: export data as a JSON file or raw SQLite .db file.
 *
 * Tries the dedicated backend `/admin/backup` endpoint first; if it 404s
 * (endpoint not yet deployed), falls back to assembling a JSON bundle from
 * the existing per-resource endpoints. Either way, downloads the result.
 * For `.db` export, calls `/admin/backup/sqlite` directly.
 */
import { useState, useEffect, useRef } from 'react';
import {
  backupApi,
  assetApi,
  categoryApi,
  tagApi,
  assetTypeApi,
  type ApiError,
  type BackupPayload,
} from '@/lib/api';

export type ExportStatus = 'idle' | 'loading' | 'success' | 'error';
export type ExportFormat = 'json' | 'db' | 'csv' | 'xlsx';

function downloadJson(payload: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function assembleBackupFromResources(): Promise<BackupPayload> {
  const [assets, categories, tags, assetTypes] = await Promise.all([
    assetApi.getAll(),
    categoryApi.getAll(),
    tagApi.getAll(),
    assetTypeApi.getAll(),
  ]);
  return {
    schemaVersion: '1',
    exportedAt: new Date().toISOString(),
    data: { assets, categories, tags, assetTypes },
  };
}

export function useBackupExport(): {
  jsonStatus: ExportStatus;
  dbStatus: ExportStatus;
  csvStatus: ExportStatus;
  xlsxStatus: ExportStatus;
  exportNow: (format?: ExportFormat) => Promise<void>;
} {
  const [statuses, setStatuses] = useState<Record<ExportFormat, ExportStatus>>({
    json: 'idle',
    db: 'idle',
    csv: 'idle',
    xlsx: 'idle',
  });
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const setFormatStatus = (format: ExportFormat, status: ExportStatus) =>
    setStatuses((prev) => ({ ...prev, [format]: status }));

  const exportNow = async (format: ExportFormat = 'json'): Promise<void> => {
    setFormatStatus(format, 'loading');
    try {
      if (format === 'db') {
        await backupApi.exportDb();
      } else if (format === 'csv') {
        await backupApi.exportCsv();
      } else if (format === 'xlsx') {
        await backupApi.exportXlsx();
      } else {
        const payload = await fetchBackupPayload();
        const date = new Date().toISOString().split('T')[0];
        downloadJson(payload, `strata-backup-${date}.json`);
      }
      setFormatStatus(format, 'success');
    } catch {
      setFormatStatus(format, 'error');
    } finally {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => setFormatStatus(format, 'idle'), 3000);
    }
  };

  return {
    jsonStatus: statuses.json,
    dbStatus: statuses.db,
    csvStatus: statuses.csv,
    xlsxStatus: statuses.xlsx,
    exportNow,
  };
}

async function fetchBackupPayload(): Promise<BackupPayload> {
  try {
    return await backupApi.export();
  } catch (err) {
    const apiErr = err as ApiError;
    if (apiErr?.status === 404) {
      // TODO: remove fallback once backend `/admin/backup` is deployed.
      return assembleBackupFromResources();
    }
    throw err;
  }
}
