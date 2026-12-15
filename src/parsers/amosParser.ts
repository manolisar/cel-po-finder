import type { AmosRecord, PoRecord } from '../types/po';
import {
  amosKey,
  detectDateOrder,
  isNonEmptyDataRow,
  optNumVal,
  parseExcelDate,
  statusGroup,
  strVal,
  VOID_STATUSES,
} from './helpers';

const AMOS_COLS: Record<string, string[]> = {
  number: ['Number', 'Form Number', 'Order Number', 'Order No', 'Order No.', 'AMOS Number', 'AMOS #'],
  oracle: ['Oracle #:', 'Oracle #', 'Oracle PO', 'Oracle Number', 'PO Number', 'ERP Order No'],
  title: ['Title', 'Order Title', 'Description'],
  vendor: ['Vendor', 'Supplier', 'Supplier Name'],
  formType: ['Form Type', 'Type'],
  status: ['Form Status', 'Status'],
  latestDel: ['Latest Delivery', 'Latest Delivery Date', 'Need By Date'],
  created: ['Created', 'Created Date', 'Date Created', 'Order Date'],
  approved: ['Approved', 'Approved Date'],
  ordered: ['Ordered', 'Ordered Date'],
  confirmed: ['Confirmed', 'Confirmed Date'],
  received: ['Received', 'Received Date'],
  eta: ['ETA', 'ETA Date', 'ETA Onboard'],
  priority: ['Priority'],
  stockClass: ['Stock Class Description', 'Stock Class'],
  project: ['Project No', 'Project No.'],
  projectTitle: ['Project Title'],
  serviceOrder: ['Service Order'],
  origin: ['Form Origin'],
  estAdd: ['Estimated Additional Costs'],
  attachments: ['Attachments'],
  delAddress: ['Del. Address', 'Delivery Address'],
  cost: [
    'Estimate Total [USD]',
    'Estimated Total [USD]',
    'Estimate Total (USD)',
    'Estimate Total USD',
    'USD Estimate',
    'USD Estimated',
    'Estimate USD',
    'Estimated USD',
    'USD Est.',
    'Estimate Total',
    'Total Cost',
    'Total Amount',
    'Total Value',
    'Order Total',
    'Order Value',
    'PO Value',
    'Total Price',
    'Net Amount',
    'Net Total',
    'Total (Base)',
    'Total Base',
    'Total Cost (Base)',
    'Estimated Total Cost',
    'Est. Total Cost',
    'Estimated Cost',
    'Total',
    'Amount',
    'Value',
    'Cost',
  ],
  currency: ['Currency', 'Currency Code', 'Curr.', 'Curr'],
  acct: ['Account Code', 'Budget Code', 'Account No', 'Account No.', 'Account'],
  dept: ['Department', 'Dept'],
};

export interface AmosParseOutput {
  records: Record<string, AmosRecord>;
  count: number;
  warnings: string[];
}

export function parseAmosRows(rows: unknown[][], headerIdx: number): AmosParseOutput {
  const header = rows[headerIdx] || [];
  const lookup = new Map<string, number>();
  header.forEach((cell, i) => {
    const key = strVal(cell).toLowerCase();
    if (key && !lookup.has(key)) lookup.set(key, i);
  });

  const colIdx: Record<string, number> = {};
  let costColName = '';
  for (const [field, candidates] of Object.entries(AMOS_COLS)) {
    const match = candidates.find((c) => lookup.has(c.toLowerCase()));
    if (match) {
      colIdx[field] = lookup.get(match.toLowerCase())!;
      if (field === 'cost') costColName = match;
    }
  }

  if (colIdx.number === undefined) {
    return { records: {}, count: 0, warnings: ['AMOS sheet missing Number column'] };
  }

  const dateColIdxs = ['created', 'latestDel', 'approved', 'ordered', 'confirmed', 'received', 'eta']
    .map((k) => colIdx[k])
    .filter((i): i is number => i !== undefined);
  const dateOrder = detectDateOrder(rows, headerIdx, dateColIdxs);
  const preferDmy = dateOrder.dmy && !dateOrder.mdy;

  const get = (row: unknown[], k: string) => (colIdx[k] === undefined ? '' : row[colIdx[k]]);
  const records: Record<string, AmosRecord> = {};
  let count = 0;

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!isNonEmptyDataRow(row)) continue;
    const number = strVal(get(row, 'number'));
    if (!number) continue;

    const cost = optNumVal(get(row, 'cost'));
    const currencyRaw = strVal(get(row, 'currency')).toUpperCase();
    const currency = currencyRaw || (/USD/i.test(costColName) ? 'USD' : '');

    records[amosKey(number)] = {
      number,
      oracle: strVal(get(row, 'oracle')),
      title: strVal(get(row, 'title')),
      vendor: strVal(get(row, 'vendor')),
      formType: strVal(get(row, 'formType')),
      status: strVal(get(row, 'status')),
      latestDel: parseExcelDate(get(row, 'latestDel'), preferDmy),
      created: parseExcelDate(get(row, 'created'), preferDmy),
      approved: parseExcelDate(get(row, 'approved'), preferDmy),
      ordered: parseExcelDate(get(row, 'ordered'), preferDmy),
      confirmed: parseExcelDate(get(row, 'confirmed'), preferDmy),
      received: parseExcelDate(get(row, 'received'), preferDmy),
      eta: parseExcelDate(get(row, 'eta'), preferDmy),
      priority: strVal(get(row, 'priority')),
      stockClass: strVal(get(row, 'stockClass')),
      project: strVal(get(row, 'project')),
      projectTitle: strVal(get(row, 'projectTitle')),
      serviceOrder: strVal(get(row, 'serviceOrder')),
      origin: strVal(get(row, 'origin')),
      estAdd: optNumVal(get(row, 'estAdd')),
      attachments: strVal(get(row, 'attachments')),
      delAddress: strVal(get(row, 'delAddress')),
      cost,
      currency,
      acct: strVal(get(row, 'acct')),
      dept: strVal(get(row, 'dept')),
    };
    count++;
  }

  return { records, count, warnings: [] };
}

export const STAGE_LABELS: Record<string | number, string> = {
  1: 'requested',
  2: 'PO being approved',
  3: 'ordered',
  4: 'partly received',
  5: 'received / closed',
  x: 'cancelled',
};

export function amosStage(status: string): number | 'x' | '?' | '' {
  const t = strVal(status).replace(/^z(?=[A-Z])/, '').trim();
  if (!t) return '';
  if (/cancel|reject|delet|void/i.test(t)) return 'x';
  if (/part(ly|ially)?\s*rec/i.test(t)) return 4;
  if (/^rec(eived|eipt)|complet|closed|finish|invoic/i.test(t)) return 5;
  if (/order|sent|confirm|acknowledg|expedit|shipp|transit/i.test(t)) return 3;
  if (/(unapproved|approved|authori[sz]ed)\s*po\b|^po\b|po (created|approved)/i.test(t)) return 2;
  if (/quer|requisi|unapproved|approv|waiting|quot|rfq|draft|new|request|pending|sent for/i.test(t)) return 1;
  return '?';
}

export function oracleStage(po: PoRecord): number | 'x' {
  if (po.amosOnly) return 0;
  if (po.isReq) return 1;
  const st = strVal(po.status).toUpperCase();
  if (VOID_STATUSES.has(st)) return 'x';
  const liveItems = (po.items || []).filter((it) => statusGroup(it.st) !== 'void');
  const recItems = liveItems.filter((it) => (it.rq || 0) > 0 || (it.ru || 0) > 0);
  const allRec =
    liveItems.length > 0 &&
    liveItems.every(
      (it) =>
        ((it.q || 0) > 0 && (it.rq || 0) >= (it.q || 0)) ||
        ((!((it.q || 0) > 0) || /Services/i.test(it.lt || '')) &&
          (it.usd || 0) > 0 &&
          (it.ru || 0) >= (it.usd || 0) - 0.01)
    );
  if (
    st === 'INCOMPLETE' ||
    st === 'PENDING APPROVAL' ||
    st.startsWith('REQUIRES') ||
    st === 'IN PROCESS'
  ) {
    return 2;
  }
  if (st === 'CLOSED FOR RECEIVING' || st === 'CLOSED' || st === 'FINALLY CLOSED' || allRec) {
    return 5;
  }
  return recItems.length ? 4 : 3;
}

export function formatAmosStatus(am: AmosRecord | null): string {
  if (!am) return '';
  const clean = am.status.replace(/^z(?=[A-Z])/, '').trim();
  return am.formType && am.formType !== 'Purchase Order' ? `${clean} (${am.formType})` : clean;
}
