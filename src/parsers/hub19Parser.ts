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
import { mapColumns } from './hub18Parser';

export interface RawReqLine {
  po: string;
  req: string;
  line: number;
  status: string;
  lineStatus: string;
  usd: number;
  account: string;
  vessel: string;
  amos: string;
  title: string;
  desc: string;
  item: string;
  supplier: string;
  buyer: string;
  requester: string;
  priority: string;
  date: string;
  eta: string;
  approval: string;
  project?: string;
  needBy: string;
  itemNo: string;
  makerRef: string;
  cat: string;
  qty: number | null;
  uom: string;
  unitPrice: number | null;
  amount: number | null;
  currency: string;
  poNo: string;
  neg: string;
}

const HUB19_COLS: Record<string, { cols: string[]; need?: boolean; warn?: string }> = {
  req: { cols: ['Requisition Number'], need: true },
  status: { cols: ['Status'], need: true },
  line: { cols: ['Line Number'] },
  lineStatus: { cols: ['Line Status'] },
  brand: { cols: ['Brand'] },
  vessel: { cols: ['Vessel', 'Vessel Code'] },
  amos: { cols: ['Boundary Order Number'] },
  title: { cols: ['Order Title'] },
  desc: { cols: ['Requisition Description', 'Order Desc'] },
  item: { cols: ['Item Description', 'Line Item Description'] },
  supplier: { cols: ['Supplier Name', 'Supplier'] },
  buyer: { cols: ['Buyer Name', 'Buyer'] },
  requester: { cols: ['Requisitioner', 'Requester'] },
  priority: { cols: ['Order Priority'] },
  date: { cols: ['Creation Date', 'Submit Date'] },
  approval: { cols: ['Approved Date', 'Approval Date'] },
  needBy: { cols: ['Need By Date'] },
  eta: { cols: ['ETA Onboard Date'] },
  account: { cols: ['Chart of Account', 'Account Number', 'Account'] },
  project: { cols: ['Project Number'] },
  itemNo: { cols: ['Item Number'] },
  makerRef: { cols: ['Maker Ref'] },
  cat: { cols: ['Item Category Code'] },
  qty: { cols: ['Quantity', 'Ordered Quantity'] },
  uom: { cols: ['UOM'] },
  unitPrice: { cols: ['Unit Price'] },
  usd: { cols: ['Total Amount USD'] },
  amount: { cols: ['Total Amount'] },
  currency: { cols: ['Currency Code', 'Currency'] },
  poNo: { cols: ['PO Number'] },
  emergency: { cols: ['Emergency PO Number'] },
  neg: { cols: ['Negotiation Number'] },
};

export interface Hub19ParseOutput {
  reqLines: RawReqLine[];
  reqStatuses: Record<string, string>;
  otherBrands: Record<string, number>;
  warnings: string[];
  truncated: boolean;
}

export function parseHub19Rows(
  rows: unknown[][],
  headerIdx: number,
  fileName: string
): Hub19ParseOutput {
  const { idx, missing, warnings } = mapColumns(rows[headerIdx] || [], HUB19_COLS);
  if (missing.length) {
    throw new Error(`${fileName}: missing column ${missing.join(', ')}`);
  }

  const truncated = hasPowerBiTruncation(rows);
  if (truncated) {
    warnings.push(
      `${fileName}: reached Power BI's 150,000-row export limit — split exports by fewer ships and import together.`
    );
  }

  const dateColIdxs = ['date', 'eta', 'needBy', 'approval']
    .map((k) => idx[k])
    .filter((i): i is number => i !== undefined);
  const dateOrder = detectDateOrder(rows, headerIdx, dateColIdxs);
  const preferDmy = dateOrder.dmy && !dateOrder.mdy;

  const get = (row: unknown[], k: string) => (idx[k] === undefined ? undefined : row[idx[k]]);
  const reqLines: RawReqLine[] = [];
  const reqStatuses: Record<string, string> = {};
  const otherBrands: Record<string, number> = {};

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!isNonEmptyDataRow(row)) continue;

    if (idx.brand !== undefined) {
      const brand = strVal(get(row, 'brand'));
      if (!isCelebrityBrand(brand)) {
        const bKey = brand.toUpperCase();
        otherBrands[bKey] = (otherBrands[bKey] || 0) + 1;
        continue;
      }
    }

    const req = strVal(get(row, 'req'));
    if (!req) continue;
    const status = strVal(get(row, 'status'));
    reqStatuses[req] = status;

    if (idx.line === undefined) continue;
    const amos = strVal(get(row, 'amos'));
    const vessel = normalizeVessel(strVal(get(row, 'vessel'))) || shipFromAmos(amos);
    const projectRaw = get(row, 'project');

    reqLines.push({
      po: req,
      req,
      line: numVal(get(row, 'line')),
      status,
      lineStatus: strVal(get(row, 'lineStatus')),
      usd: numVal(get(row, 'usd')),
      account: strVal(get(row, 'account')),
      vessel,
      amos,
      title: strVal(get(row, 'title')) || strVal(get(row, 'desc')),
      desc: strVal(get(row, 'desc')),
      item: strVal(get(row, 'item')) || strVal(get(row, 'desc')),
      supplier: strVal(get(row, 'supplier')),
      buyer: normalizePersonName(strVal(get(row, 'buyer'))),
      requester: normalizePersonName(strVal(get(row, 'requester'))),
      priority: strVal(get(row, 'priority')),
      date: parseExcelDate(get(row, 'date'), preferDmy),
      eta: parseExcelDate(get(row, 'eta'), preferDmy),
      approval: parseExcelDate(get(row, 'approval'), preferDmy),
      project: projectRaw === undefined ? undefined : strVal(projectRaw),
      needBy: parseExcelDate(get(row, 'needBy'), preferDmy),
      itemNo: strVal(get(row, 'itemNo')),
      makerRef: strVal(get(row, 'makerRef')),
      cat: strVal(get(row, 'cat')),
      qty: optNumVal(get(row, 'qty')),
      uom: strVal(get(row, 'uom')),
      unitPrice: optNumVal(get(row, 'unitPrice')),
      amount: optNumVal(get(row, 'amount')),
      currency: strVal(get(row, 'currency')).toUpperCase(),
      poNo: strVal(get(row, 'poNo')) || strVal(get(row, 'emergency')),
      neg: strVal(get(row, 'neg')),
    });
  }

  return { reqLines, reqStatuses, otherBrands, warnings, truncated };
}
