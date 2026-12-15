import {
  detectDateOrder,
  hasPowerBiTruncation,
  isCelebrityBrand,
  isNonEmptyDataRow,
  normalizePersonName,
  normalizeVessel,
  numVal,
  optNumVal,
  parseExcelDate,
  shipFromAmos,
  strVal,
} from './helpers';

export interface RawPoLine {
  po: string;
  line: number;
  status: string;
  lineStatus: string;
  usd: number;
  account: string;
  vessel: string;
  amos: string;
  req: string;
  title: string;
  desc: string;
  item: string;
  supplier: string;
  buyer: string;
  requester: string;
  priority: string;
  date: string;
  eta: string;
  needBy: string;
  recDate: string;
  promised: string;
  latestDel: string;
  approval: string;
  approver: string;
  project?: string;
  task: string;
  ack: string;
  shipTo: string;
  port: string;
  voyage: string;
  consol: string;
  invoice: string;
  comment: string;
  itemNo: string;
  makerRef: string;
  cat: string;
  lineType: string;
  qty: number | null;
  recQty: number | null;
  recUsd: number | null;
  uom: string;
  unitPrice: number | null;
  amount: number | null;
  currency: string;
}

const HUB18_COLS: Record<string, { cols: string[]; need?: boolean; warn?: string }> = {
  po: { cols: ['Order Number'], need: true },
  line: { cols: ['Line Number'], need: true },
  status: { cols: ['Status'], need: true },
  usd: { cols: ['Total Amount USD'], warn: 'PO and line values are left blank' },
  lineStatus: { cols: ['Line Status'] },
  account: {
    cols: ['Chart of Account', 'Account Number', 'Account', 'GL Account', 'Charge Account'],
    warn: 'no PO can be matched to an account',
  },
  date: { cols: ['Order Date', 'Purchase Order Date', 'Creation Date'] },
  amos: { cols: ['Boundary Order Number'] },
  vessel: { cols: ['Vessel Code', 'Vessel'] },
  brand: { cols: ['Brand'] },
  req: { cols: ['Requisition Number'] },
  title: { cols: ['Order Title'] },
  desc: { cols: ['Order Desc'] },
  item: { cols: ['Line Item Description'] },
  supplier: { cols: ['Supplier Name', 'Supplier'] },
  buyer: { cols: ['Buyer Name', 'Buyer'] },
  requester: { cols: ['Requisitioner', 'Requester'] },
  priority: { cols: ['Order Priority'] },
  eta: { cols: ['ETA Onboard Date'] },
  needBy: { cols: ['Need By Date'] },
  received: { cols: ['Received Date'] },
  promised: { cols: ['Promised Date'] },
  latestDel: { cols: ['Latest Delivery Date'] },
  approval: { cols: ['Approval Date'] },
  project: { cols: ['Project Number'] },
  task: { cols: ['Task Number'] },
  approver: {
    cols: [
      'Final Approver',
      'Final Approver Name',
      'Final Approver Full Name',
      'Approver',
      'Approver Name',
      'Approved By',
      'PO Approver',
    ],
  },
  ack: { cols: ['Request Acknowledged Date'] },
  shipTo: { cols: ['Ship to Location'] },
  port: { cols: ['Port'] },
  voyage: { cols: ['Voyage'] },
  consol: { cols: ['Consolidation Code'] },
  invoice: { cols: ['Invoice Number'] },
  comment: { cols: ['Order Comment', 'Comments', 'Note to Supplier'] },
  itemNo: { cols: ['Item Number'] },
  makerRef: { cols: ['Maker Ref', 'Vendor Item Number'] },
  cat: { cols: ['Item Category Code'] },
  lineType: { cols: ['Line Type'] },
  qty: { cols: ['Ordered Quantity', 'Quantity'] },
  recQty: { cols: ['Received Qty', 'Received Quantity'] },
  recUsd: { cols: ['Total Amount Rec USD'] },
  uom: { cols: ['UOM'] },
  unitPrice: { cols: ['Unit Price'] },
  amount: { cols: ['Total Amount'] },
  currency: { cols: ['Currency Code', 'Currency'] },
};

export function findHeaderRow(rows: unknown[][], requiredCols: string[]): number {
  const maxScan = Math.min(rows.length, 25);
  for (let i = 0; i < maxScan; i++) {
    const row = rows[i];
    if (!row) continue;
    const set = new Set(row.map((c) => strVal(c).toLowerCase()));
    if (requiredCols.every((req) => set.has(req.toLowerCase()))) return i;
  }
  return -1;
}

export function mapColumns(
  headerRow: unknown[],
  spec: Record<string, { cols: string[]; need?: boolean; warn?: string }>
): { idx: Record<string, number>; missing: string[]; warnings: string[] } {
  const lookup = new Map<string, number>();
  headerRow.forEach((cell, i) => {
    const key = strVal(cell).toLowerCase();
    if (key && !lookup.has(key)) lookup.set(key, i);
  });
  const idx: Record<string, number> = {};
  const missing: string[] = [];
  const warnings: string[] = [];
  for (const [field, def] of Object.entries(spec)) {
    const found = def.cols.find((c) => lookup.has(c.toLowerCase()));
    if (found) {
      idx[field] = lookup.get(found.toLowerCase())!;
    } else if (def.need) {
      missing.push(def.cols[0]);
    } else if (def.warn) {
      warnings.push(`Missing "${def.cols[0]}": ${def.warn}`);
    }
  }
  return { idx, missing, warnings };
}

export interface Hub18ParseOutput {
  lines: RawPoLine[];
  otherBrands: Record<string, number>;
  warnings: string[];
  truncated: boolean;
}

export function parseHub18Rows(
  rows: unknown[][],
  headerIdx: number,
  fileName: string
): Hub18ParseOutput {
  const { idx, missing, warnings } = mapColumns(rows[headerIdx] || [], HUB18_COLS);
  if (missing.length) {
    throw new Error(`${fileName}: missing column ${missing.join(', ')}`);
  }

  const truncated = hasPowerBiTruncation(rows);
  if (truncated) {
    warnings.push(
      `${fileName}: reached Power BI's 150,000-row export limit — split exports by fewer ships and import together.`
    );
  }

  const dateColIdxs = ['date', 'eta', 'needBy', 'received']
    .map((k) => idx[k])
    .filter((i): i is number => i !== undefined);
  const dateOrder = detectDateOrder(rows, headerIdx, dateColIdxs);
  const preferDmy = dateOrder.dmy && !dateOrder.mdy;
  if (dateOrder.dmy && dateOrder.mdy) {
    warnings.push(`${fileName}: mixed DMY/MDY text dates detected.`);
  }

  const get = (row: unknown[], k: string) => (idx[k] === undefined ? undefined : row[idx[k]]);
  const lines: RawPoLine[] = [];
  const otherBrands: Record<string, number> = {};

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!isNonEmptyDataRow(row)) continue;

    const brand = strVal(get(row, 'brand'));
    if (!isCelebrityBrand(brand)) {
      const bKey = brand.toUpperCase();
      otherBrands[bKey] = (otherBrands[bKey] || 0) + 1;
      continue;
    }

    const po = strVal(get(row, 'po'));
    if (!po) continue;

    const amos = strVal(get(row, 'amos'));
    const vessel = normalizeVessel(strVal(get(row, 'vessel'))) || shipFromAmos(amos);
    const projectRaw = get(row, 'project');

    lines.push({
      po,
      line: numVal(get(row, 'line')),
      status: strVal(get(row, 'status')),
      lineStatus: strVal(get(row, 'lineStatus')),
      usd: numVal(get(row, 'usd')),
      account: strVal(get(row, 'account')),
      vessel,
      amos,
      req: strVal(get(row, 'req')),
      title: strVal(get(row, 'title')),
      desc: strVal(get(row, 'desc')),
      item: strVal(get(row, 'item')),
      supplier: strVal(get(row, 'supplier')),
      buyer: normalizePersonName(strVal(get(row, 'buyer'))),
      requester: normalizePersonName(strVal(get(row, 'requester'))),
      priority: strVal(get(row, 'priority')),
      date: parseExcelDate(get(row, 'date'), preferDmy),
      eta: parseExcelDate(get(row, 'eta'), preferDmy),
      needBy: parseExcelDate(get(row, 'needBy'), preferDmy),
      recDate: parseExcelDate(get(row, 'received'), preferDmy),
      promised: parseExcelDate(get(row, 'promised'), preferDmy),
      latestDel: parseExcelDate(get(row, 'latestDel'), preferDmy),
      approval: parseExcelDate(get(row, 'approval'), preferDmy),
      approver: normalizePersonName(strVal(get(row, 'approver'))),
      project: projectRaw === undefined ? undefined : strVal(projectRaw),
      task: strVal(get(row, 'task')),
      ack: parseExcelDate(get(row, 'ack'), preferDmy),
      shipTo: strVal(get(row, 'shipTo')),
      port: strVal(get(row, 'port')),
      voyage: strVal(get(row, 'voyage')),
      consol: strVal(get(row, 'consol')),
      invoice: strVal(get(row, 'invoice')),
      comment: strVal(get(row, 'comment')),
      itemNo: strVal(get(row, 'itemNo')),
      makerRef: strVal(get(row, 'makerRef')),
      cat: strVal(get(row, 'cat')),
      lineType: strVal(get(row, 'lineType')),
      qty: optNumVal(get(row, 'qty')),
      recQty: optNumVal(get(row, 'recQty')),
      recUsd: optNumVal(get(row, 'recUsd')),
      uom: strVal(get(row, 'uom')),
      unitPrice: optNumVal(get(row, 'unitPrice')),
      amount: optNumVal(get(row, 'amount')),
      currency: strVal(get(row, 'currency')).toUpperCase(),
    });
  }

  return { lines, otherBrands, warnings, truncated };
}
