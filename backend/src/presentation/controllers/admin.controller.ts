import { Body, Controller, Get, Post, Res, StreamableFile, UseFilters } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags, ApiBody } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  BackupService,
  BackupPayload,
  RestoreCounts,
} from '../../application/services/backup/index.js';
import { RestoreBackupDto } from '../dto/index.js';
import {
  DomainExceptionFilter,
  PrismaExceptionFilter,
} from '../filters/index.js';

@ApiTags('Admin')
@Controller('api/v1/admin')
@UseFilters(PrismaExceptionFilter, DomainExceptionFilter)
export class AdminController {
  constructor(private readonly backupService: BackupService) {}

  @Get('backup')
  @ApiOperation({
    summary: 'Export full database as a versioned JSON document.',
    description:
      'Returns { schemaVersion, exportedAt, data: { ... entity tables ... } }.\n' +
      'Decimal values are serialized as strings, dates as ISO 8601.',
  })
  @ApiResponse({ status: 200, description: 'JSON backup payload' })
  async exportBackup(): Promise<BackupPayload> {
    return this.backupService.exportBackup();
  }

  @Post('restore')
  @ApiOperation({
    summary: 'Restore (replace or merge) the database from a backup payload.',
  })
  @ApiBody({ type: RestoreBackupDto })
  @ApiResponse({
    status: 201,
    description: 'Insertion counts per entity.',
    schema: {
      example: {
        schemaVersion: '1',
        mode: 'replace',
        counts: {
          assetTypes: 13,
          categories: 5,
          tags: 3,
          assets: 6,
          assetSnapshots: 6,
          portfolioSnapshots: 4,
          transactions: 6,
          categoriesOnAssets: 6,
          tagsOnAssets: 8,
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Invalid or unsupported payload' })
  async restoreBackup(@Body() dto: RestoreBackupDto): Promise<RestoreCounts> {
    return this.backupService.importBackup({
      schemaVersion: dto.schemaVersion,
      data: dto.data,
      mode: dto.mode,
    });
  }

  @Get('backup/sqlite')
  @ApiOperation({
    summary: 'Download the raw SQLite database file.',
    description:
      'Streams the live `.db` file as a binary download. ' +
      'Useful for opening in SQLite viewers (e.g. VSCode SQLite extension). ' +
      'Note: WAL journal data not yet checkpointed may not be included.',
  })
  @ApiResponse({
    status: 200,
    description: 'Binary SQLite database file.',
    headers: {
      'Content-Disposition': {
        description: 'attachment; filename="strata-backup-YYYY-MM-DD.db"',
        schema: { type: 'string' },
      },
    },
  })
  async exportSqliteFile(
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const buffer = await this.backupService.exportSqliteFile();
    return this.streamAttachment(res, buffer, 'application/x-sqlite3', 'db');
  }

  @Get('backup/csv')
  @ApiOperation({
    summary: 'Export all data as a ZIP archive of denormalized CSV files.',
    description:
      'Streams a `.zip` containing 8 UTF-8 BOM CSV files (Assets, Transactions, ' +
      'AssetSnapshots, PortfolioSnapshots, FinancingScenarios, AssetTypes, Categories, Tags).',
  })
  @ApiResponse({
    status: 200,
    description: 'ZIP archive of CSV files.',
    headers: {
      'Content-Disposition': {
        description: 'attachment; filename="strata-backup-YYYY-MM-DD.zip"',
        schema: { type: 'string' },
      },
    },
  })
  async exportCsv(
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const buffer = await this.backupService.exportCsvZip();
    return this.streamAttachment(res, buffer, 'application/zip', 'zip');
  }

  @Get('backup/xlsx')
  @ApiOperation({
    summary: 'Export all data as a multi-sheet Excel (.xlsx) workbook.',
    description:
      'Streams an `.xlsx` workbook with 8 denormalized worksheets ' +
      '(Assets, Transactions, AssetSnapshots, PortfolioSnapshots, FinancingScenarios, ' +
      'AssetTypes, Categories, Tags).',
  })
  @ApiResponse({
    status: 200,
    description: 'Excel workbook file.',
    headers: {
      'Content-Disposition': {
        description: 'attachment; filename="strata-backup-YYYY-MM-DD.xlsx"',
        schema: { type: 'string' },
      },
    },
  })
  async exportXlsx(
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const buffer = await this.backupService.exportXlsx();
    return this.streamAttachment(
      res,
      buffer,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'xlsx',
    );
  }

  private streamAttachment(
    res: Response,
    buffer: Buffer,
    contentType: string,
    extension: string,
  ): StreamableFile {
    const date = new Date().toISOString().split('T')[0];
    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="strata-backup-${date}.${extension}"`,
    });
    return new StreamableFile(buffer);
  }
}
