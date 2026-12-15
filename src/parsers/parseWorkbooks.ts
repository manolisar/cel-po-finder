import * as XLSX from 'xlsx';
import type { AccountStructure, AccountStructureSource } from '../types/account';
import type { AmosRecord, DataSourceInfo } from '../types/po';
import { parseAccountStructureWorkbook } from './accountParser';
import { parseAmosRows } from './amosParser';
import { assembleDataset, type AssembledDataset } from './assembleDataset';
import { findHeaderRow, parseHub18Rows, type RawPoLine } from './hub18Parser';
import { parseHub19Rows, type RawReqLine } from './hub19Parser';

export interface FileBufferInput {
  name: string;
  lastModified: number;
  buffer: ArrayBuffer;
}

export interface WorkerParseResult {
  dataset: AssembledDataset;
  sources: DataSourceInfo[];
  accountOverride: {
    structure: AccountStructure;
    source: AccountStructureSource;
    warnings: string[];
  } | null;
  warnings: string[];
}

export function parseFileBuffers(files: FileBufferInput[]): WorkerParseResult {
  // Sort oldest-first so newer files supersede older lines on the same PO/line
  const ordered = [...files].sort(
    (a, b) => a.lastModified - b.lastModified || a.name.localeCompare(b.name)
  );

  const hub18Batches: RawPoLine[][] = [];
  const hub19Batches: Array<{ reqLines: RawReqLine[]; reqStatuses: Record<string, string> }> = [];
  const amosRecords: Record<string, AmosRecord> = {};
  const sources: DataSourceInfo[] = [];
  const warnings: string[] = [];
  let accountOverride: WorkerParseResult['accountOverride'] = null;

  for (const f of ordered) {
    if (!/\.(xlsx|xls|xlsm|xlsb|csv)$/i.test(f.name) || f.name.startsWith('~$')) continue;

    let wb: XLSX.WorkBook;
    try {
      wb = XLSX.read(f.buffer, { type: 'array', cellDates: false });
    } catch (err) {
      const msg = `${f.name}: failed to read workbook (${err instanceof Error ? err.message : String(err)})`;
      warnings.push(msg);
      sources.push({
        name: f.name,
        kind: 'unknown',
        modified: f.lastModified,
        rows: 0,
        warnings: [msg],
      });
      continue;
    }

    const isAcctName = /oracle[_\s-]*accounts/i.test(f.name);
    const hasAcctSheets =
      wb.SheetNames.some((s) => /^orgs$/i.test(s.trim())) &&
      wb.SheetNames.some((s) => /company segment|ships|lob/i.test(s.trim()));

    if (isAcctName || hasAcctSheets) {
      const parsed = parseAccountStructureWorkbook(wb, XLSX);
      if (parsed.counts.accounts > 0) {
        accountOverride = {
          structure: parsed.structure,
          source: {
            kind: 'file',
            name: f.name,
            modified: f.lastModified,
            counts: parsed.counts,
          },
          warnings: parsed.warnings,
        };
        sources.push({
          name: f.name,
          kind: 'accounts',
          modified: f.lastModified,
          rows: parsed.counts.accounts,
          warnings: parsed.warnings,
        });
        warnings.push(...parsed.warnings);
        continue;
      }
    }

    let matched = false;
    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
        header: 1,
        raw: true,
        defval: null,
        blankrows: false,
      });
      if (!rows.length) continue;

      const h18 = findHeaderRow(rows, ['Order Number', 'Line Number', 'Status']);
      if (h18 >= 0) {
        const res = parseHub18Rows(rows, h18, f.name);
        hub18Batches.push(res.lines);
        warnings.push(...res.warnings);
        sources.push({
          name: f.name,
          kind: 'hub18',
          modified: f.lastModified,
          rows: res.lines.length,
          warnings: res.warnings,
          truncated: res.truncated,
        });
        matched = true;
        break;
      }

      const h19 = findHeaderRow(rows, ['Requisition Number', 'Status']);
      if (h19 >= 0) {
        const res = parseHub19Rows(rows, h19, f.name);
        hub19Batches.push({ reqLines: res.reqLines, reqStatuses: res.reqStatuses });
        warnings.push(...res.warnings);
        sources.push({
          name: f.name,
          kind: 'hub19',
          modified: f.lastModified,
          rows: res.reqLines.length,
          warnings: res.warnings,
          truncated: res.truncated,
        });
        matched = true;
        break;
      }

      const hAmos = findHeaderRow(rows, ['Number', 'Form Status']);
      const hAmosAlt = hAmos >= 0 ? hAmos : findHeaderRow(rows, ['Number', 'Title', 'Status']);
      if (hAmosAlt >= 0) {
        const res = parseAmosRows(rows, hAmosAlt);
        Object.assign(amosRecords, res.records);
        warnings.push(...res.warnings);
        sources.push({
          name: f.name,
          kind: 'amos',
          modified: f.lastModified,
          rows: res.count,
          warnings: res.warnings,
        });
        matched = true;
        break;
      }
    }

    if (!matched) {
      const msg = `${f.name}: unrecognized Excel schema (skipped)`;
      warnings.push(msg);
      sources.push({
        name: f.name,
        kind: 'unknown',
        modified: f.lastModified,
        rows: 0,
        warnings: [msg],
      });
    }
  }

  const dataset = assembleDataset({ hub18Batches, hub19Batches, amosRecords });
  return { dataset, sources, accountOverride, warnings };
}
