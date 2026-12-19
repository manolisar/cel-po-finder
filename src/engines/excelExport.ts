import * as XLSX from 'xlsx';
import type { AccountStructure } from '../types/account';
import type { PoRecord, ReviewVerdict } from '../types/po';
import type { CancelledAnalysisResult, CancelledOrgGroup } from './cancelledEngine';
import type { CapexAnalysis } from './capexEngine';
import type { GmoRollup } from './opexGmo';
import type { SpendLedgerData } from './spendLedger';
import { accountDescription, formatStatus, naturalOfAccount, shipName } from '../parsers/helpers';

function downloadWorkbook(wb: XLSX.WorkBook, filename: string): void {
  XLSX.writeFile(wb, filename);
}

/**
 * Resolves the exact rows to export for a filtered PO view.
 * Unlike a truthy-length fallback, an empty `filteredKeys` array returns `[]`
 * so a 0-match filter never silently exports the entire dataset.
 */
export function resolveExportRows(
  rows: PoRecord[],
  filteredKeys: string[] | null
): PoRecord[] {
  if (filteredKeys === null) return rows;
  if (filteredKeys.length === 0) return [];
  const keySet = new Set(filteredKeys);
  return rows.filter((r) => keySet.has(r.key));
}

export function exportPosToExcel(
  pos: PoRecord[],
  structure: AccountStructure,
  filename = 'CEL_PO_Finder_Orders.xlsx'
): void {
  const poRows = pos.map((r) => {
    const nats = [...new Set(Object.keys(r.accts).map(naturalOfAccount).filter(Boolean))];
    return {
      Ship: shipName(r.vessel),
      'Vessel Code': r.vessel,
      'Oracle PO #': r.po,
      'AMOS #': r.amos,
      'Requisition #': r.req,
      Status: formatStatus(r.status),
      'AMOS Status': r.amosStatus,
      Date: r.date,
      'ETA / Need By': r.eta,
      Title: r.title,
      Supplier: r.supplier,
      'Account(s)': nats.join(', '),
      'Account Description': nats.map((n) => accountDescription(n, structure)).filter(Boolean).join('; '),
      'Amount USD': r.isVoid ? r.void : r.live,
      'AMOS Est.': r.amosCost,
      Requisitioner: r.requester,
      Buyer: r.buyer,
      'Final Approver': r.lg?.approver || '',
      Project: r.lg?.project || '',
      Lines: r.lines,
    };
  });

  const lineRows = pos.flatMap((r) =>
    r.items.map((it) => ({
      Ship: shipName(r.vessel),
      'Oracle PO #': r.po,
      'AMOS #': r.amos,
      Line: it.n,
      'Line Status': formatStatus(it.st),
      Description: it.d,
      'Item #': it.no,
      'Maker Ref': it.mk,
      Qty: it.q,
      'Rec Qty': it.rq,
      UOM: it.u,
      'Unit Price': it.up,
      'Line USD': it.usd,
      'Chart of Account': it.a,
      Project: typeof it.pj === 'string' ? it.pj : '',
      ETA: it.et,
      'Need By': it.nb,
      'Received Date': it.rd,
    }))
  );

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(poRows), 'Purchase Orders');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lineRows), 'Line Items');
  downloadWorkbook(wb, filename);
}

export function exportSpendLedgerToExcel(
  ledger: SpendLedgerData,
  filename = 'CEL_PO_Finder_Spend_Ledger.xlsx'
): void {
  const rows: Record<string, string | number>[] = [];
  for (const g of ledger.groups) {
    for (const r of g.rows) {
      const obj: Record<string, string | number> = {
        Group: g.name,
        Account: r.nat,
        Description: r.desc,
      };
      for (const col of ledger.columns) {
        obj[col.label] = r.cells[col.key]?.usd || 0;
      }
      obj['Total USD'] = r.totalUsd;
      obj['PO Count'] = r.totalPos;
      rows.push(obj);
    }
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Spend Ledger');
  downloadWorkbook(wb, filename);
}

export function exportOpexGmoToExcel(
  rollup: GmoRollup,
  filename = 'CEL_PO_Finder_OpEx_GMO.xlsx'
): void {
  const summary = [
    { Bucket: 'GMO Total (Hotel Tech + Marine)', USD: rollup.gmoUsd, POs: rollup.gmoPos.size },
    { Bucket: 'Hotel Technical (3033 non-refurb)', USD: rollup.htUsd, POs: rollup.htPos.size },
    { Bucket: 'Marine (3017/3021/3031/3036/3213)', USD: rollup.marUsd, POs: rollup.marPos.size },
    { Bucket: 'Refurbishment (632xxx, 625113)', USD: rollup.rfUsd, POs: rollup.rfPos.size },
    { Bucket: 'Total OpEx', USD: rollup.totalUsd, POs: rollup.totalPos.size },
    { Bucket: 'Drydock (625xxx)', USD: rollup.drydockUsd, POs: rollup.drydockPos.size },
  ];

  const ships = rollup.byShip.map((s) => ({
    Ship: s.name,
    Code: s.vessel,
    'GMO USD': s.gmo,
    'Hotel Tech USD': s.ht,
    'Marine USD': s.mar,
    'Refurb USD': s.rf,
    'Total OpEx USD': s.total,
    POs: s.pos,
  }));

  const months = rollup.byMonth.map((m) => ({
    Month: m.month,
    'GMO USD': m.gmo,
    'Hotel Tech USD': m.ht,
    'Marine USD': m.mar,
    'Refurb USD': m.rf,
    'Total USD': m.total,
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'Summary');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ships), 'By Ship');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(months), 'By Month');
  downloadWorkbook(wb, filename);
}

export function exportCapexToExcel(
  capex: CapexAnalysis,
  filename = 'CEL_PO_Finder_CapEx.xlsx'
): void {
  const rows = capex.projects.map((p) => ({
    Project: p.project,
    'Sample Title': p.titleHint,
    Orgs: p.orgCodes.join(', '),
    Ships: p.ships.map(shipName).join(', '),
    'Best Guess': p.split.toUpperCase(),
    Reason: p.why,
    POs: p.poCount,
    Lines: p.lineCount,
    'Hotel Tech USD': p.htUsd,
    'Refurb USD': p.rfUsd,
    'Marine USD': p.marineUsd,
    'Unclear USD': p.unclearUsd,
    'Total USD': p.usd,
    'POs with AMOS #': p.hasAmosCount,
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'CapEx by Project');
  downloadWorkbook(wb, filename);
}

export function exportCancelledToExcel(
  analysis: CancelledAnalysisResult,
  tree: CancelledOrgGroup[],
  filename = 'CEL_PO_Finder_Cancelled.xlsx'
): void {
  const notRedoneRows = analysis.notRedone.map((item) => ({
    Org: item.org,
    Account: item.acct,
    'Account Description': item.acctDesc,
    Ship: shipName(item.po.vessel),
    'Oracle PO #': item.po.po,
    'AMOS #': item.po.amos,
    Date: item.po.date,
    Status: formatStatus(item.po.status),
    Title: item.po.title,
    Supplier: item.po.supplier,
    'Cancelled USD': item.val,
    Certainty: item.certaintyLabel,
    'Possible Match PO': item.match?.rep.po || '',
    'Match Score %': item.match?.score || 0,
    'Match Signals': item.match?.by || '',
  }));

  const treeRows = tree.flatMap((o) =>
    o.accounts.map((a) => ({
      'Org Code': o.code,
      'Org Name': o.name,
      Account: a.acct,
      'Account Description': a.desc,
      'PO Count': a.count,
      'Cancelled USD': a.usd,
    }))
  );

  const redoneRows = analysis.redone.map((item) => ({
    Org: item.org,
    Account: item.acct,
    Ship: shipName(item.po.vessel),
    'Cancelled PO #': item.po.po,
    'Cancelled AMOS #': item.po.amos,
    'Cancelled Date': item.po.date,
    Title: item.po.title,
    'Cancelled USD': item.val,
    Certainty: item.certaintyLabel,
    'Score %': item.match?.score || 0,
    'Replacement PO #': item.match?.rep.po || '',
    'Replacement AMOS #': item.match?.rep.amos || '',
    'Replacement Date': item.match?.rep.date || '',
    'Replacement Status': item.match ? formatStatus(item.match.rep.status) : '',
    'Match Signals': item.match?.by || '',
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(notRedoneRows), 'Not recreated');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(treeRows), 'By Org & Account');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(redoneRows), 'Recreated (matched)');
  downloadWorkbook(wb, filename);
}

export function exportAccountCheckToExcel(
  items: Array<{
    po: PoRecord;
    level: string;
    category: string;
    reason: string;
    suggestedAccount: string;
    review?: ReviewVerdict;
  }>,
  filename = 'CEL_PO_Finder_Account_Check.xlsx'
): void {
  const rows = items.map((x) => ({
    Ship: shipName(x.po.vessel),
    'Oracle PO #': x.po.po,
    'AMOS #': x.po.amos,
    Date: x.po.date,
    Status: formatStatus(x.po.status),
    Title: x.po.title,
    Supplier: x.po.supplier,
    'Charged Accounts': Object.keys(x.po.accts).map(naturalOfAccount).filter(Boolean).join(', '),
    'Amount USD': x.po.live,
    Confidence: x.level,
    Flag: x.category,
    Reason: x.reason,
    'Suggested Account': x.suggestedAccount,
    'Your Verdict': x.review?.verdict || '',
    'Target Account': x.review?.targetAccount || '',
    Notes: x.review?.note || '',
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Account Check');
  downloadWorkbook(wb, filename);
}
