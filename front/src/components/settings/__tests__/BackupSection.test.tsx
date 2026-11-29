import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BackupSection } from '../BackupSection';
import { backupApi } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  backupApi: {
    export: vi.fn(),
    restore: vi.fn(),
    exportDb: vi.fn(),
    exportCsv: vi.fn(),
    exportXlsx: vi.fn(),
  },
  assetApi: { getAll: vi.fn() },
  categoryApi: { getAll: vi.fn() },
  tagApi: { getAll: vi.fn() },
  assetTypeApi: { getAll: vi.fn() },
}));

function renderWithQueryClient() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <BackupSection />
    </QueryClientProvider>,
  );
}

describe('BackupSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders Export CSV and Export .xlsx buttons alongside JSON and .db', () => {
    renderWithQueryClient();
    expect(screen.getByRole('button', { name: 'Export backup as JSON' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export backup as SQLite DB' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export backup as CSV zip' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export backup as Excel' })).toBeInTheDocument();
  });

  it('triggers exportCsv when Export CSV is clicked', async () => {
    vi.mocked(backupApi.exportCsv).mockResolvedValue(undefined);
    renderWithQueryClient();
    fireEvent.click(screen.getByRole('button', { name: 'Export backup as CSV zip' }));
    await waitFor(() => expect(backupApi.exportCsv).toHaveBeenCalledTimes(1));
  });

  it('triggers exportXlsx when Export .xlsx is clicked', async () => {
    vi.mocked(backupApi.exportXlsx).mockResolvedValue(undefined);
    renderWithQueryClient();
    fireEvent.click(screen.getByRole('button', { name: 'Export backup as Excel' }));
    await waitFor(() => expect(backupApi.exportXlsx).toHaveBeenCalledTimes(1));
  });
});
