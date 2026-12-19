import type { AccountStructure } from '../types/account';
import type { OrderAreaKey, OrgCode, PoRecord } from '../types/po';

export const MARINE_OPS_ORGS: readonly OrgCode[] = [
  '3017',
  '3021',
  '3031',
  '3033',
  '3036',
  '3213',
] as const;

export const MARINE_FIVE_ORGS: readonly OrgCode[] = [
  '3017',
  '3021',
  '3031',
  '3036',
  '3213',
] as const;

export const ENV_OFFLOAD_ACCOUNT = '641101';

export const ORDER_AREA_KEYS: readonly OrderAreaKey[] = [
  'o3017',
  'o3021',
  'o3031',
  'o3033',
  'o3036',
  'o3213',
  'o90',
  'capital',
  'others',
] as const;

export const CELEBRITY_SHIPS: Record<string, string> = {
  CAT: 'Ascent',
  CAX: 'Apex',
  CBY: 'Beyond',
  CCS: 'Constellation',
  CEC: 'Eclipse',
  CEG: 'Edge',
  CEQ: 'Equinox',
  CIN: 'Infinity',
  CML: 'Millennium',
  CRF: 'Reflection',
  CSI: 'Silhouette',
  CSL: 'Solstice',
  CSM: 'Summit',
  CXC: 'Xcel',
  CFLLR: 'Flora',
  CFL: 'Flora',
};

export const FOOD_ACCOUNT = '121101';

export const VOID_STATUSES = new Set([
  'CANCELED',
  'CANCELLED',
  'WITHDRAWN',
  'REJECTED',
]);

export const CLOSED_LINE_STATUSES = new Set([
  'CLOSED',
  'CLOSED FOR RECEIVING',
  'FINALLY CLOSED',
]);

export function strVal(v: unknown): string {
  return v == null ? '' : String(v).trim();
}

export function numVal(v: unknown): number {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = parseFloat(String(v == null ? '' : v).replace(/[,$\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export function optNumVal(v: unknown): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[,$\s]/g, '');
  if (!s) return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function normalizeVessel(code: string): string {
  const c = strVal(code).split(':')[0].trim().toUpperCase();
  return c === 'CFLLR' ? 'CFL' : c;
}

export function shipName(code: string): string {
  const c = normalizeVessel(code);
  return CELEBRITY_SHIPS[c] || c || 'Unknown';
}

export function isCelebrityBrand(brand: string): boolean {
  const b = strVal(brand).toUpperCase();
  return b === '' || b === 'CELEBRITY';
}

/** Normalize "Last, First" -> "First Last" */
export function normalizePersonName(raw: string): string {
  const s = strVal(raw).replace(/\s+/g, ' ');
  if (!s) return '';
  if (s.includes(',')) {
    const parts = s.split(',').map((p) => p.trim()).filter(Boolean);
    if (parts.length === 2) {
      return `${parts[1]} ${parts[0]}`.trim();
    }
  }
  return s;
}

const AMOS_SHIP_RE = /^\d{6,}([A-Z]{2,5})\d*[A-Z]?$/;

export function shipFromAmos(amos: string): string {
  const m = AMOS_SHIP_RE.exec(strVal(amos).toUpperCase());
  if (!m) return '';
  const code = m[1];
  if (CELEBRITY_SHIPS[code]) return normalizeVessel(code);
  if (CELEBRITY_SHIPS['C' + code]) return normalizeVessel('C' + code);
  return '';
}

export function amosKey(s: string): string {
  const t = strVal(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = /^(\d{5,})([A-Z]{1,5})(\d*)$/.exec(t);
  return m ? `${m[1]}|${m[2].replace(/^C(?=[A-Z]{2})/, '')}${m[3]}` : t;
}

export function oraclePoKey(s: string): string {
  return strVal(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

const TEXT_DATE_RE = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})\b/;

export function detectDateOrder(
  rows: unknown[][],
  headerIdx: number,
  dateColIdxs: number[]
): { dmy: boolean; mdy: boolean; either: number } {
  let dmy = false;
  let mdy = false;
  let either = 0;
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;
    for (const c of dateColIdxs) {
      const val = row[c];
      if (typeof val !== 'string') continue;
      const m = TEXT_DATE_RE.exec(val.trim());
      if (!m) continue;
      if (+m[1] > 12) dmy = true;
      else if (+m[2] > 12) mdy = true;
      else either++;
    }
  }
  return { dmy, mdy, either };
}

export function parseExcelDate(v: unknown, preferDmy = false): string {
  if (v == null || v === '') return '';
  if (typeof v === 'number' && Number.isFinite(v) && v > 20000 && v < 80000) {
    return new Date(Math.round(864e5 * (v - 25569))).toISOString().slice(0, 10);
  }
  if (v instanceof Date && !Number.isNaN(v.getTime())) {
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, '0');
    const d = String(v.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const s = String(v).trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return iso[0];
  const m = TEXT_DATE_RE.exec(s);
  if (m) {
    const [d, mo] = preferDmy ? [+m[1], +m[2]] : [+m[2], +m[1]];
    const yr = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${yr}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return '';
}

export function isNonEmptyDataRow(row: unknown[] | undefined): boolean {
  if (!row || !row.length) return false;
  const hasAny = row.some((x) => x != null && String(x).trim() !== '');
  if (!hasAny) return false;
  const first = strVal(row[0]);
  if (/^Applied filters/i.test(first)) return false;
  if (/exceeded the allowed volume/i.test(first)) return false;
  return true;
}

export function hasPowerBiTruncation(rows: unknown[][]): boolean {
  for (let i = Math.max(0, rows.length - 20); i < rows.length; i++) {
    const row = rows[i];
    if (row && row.some((x) => /exceeded the allowed volume/i.test(String(x ?? '')))) {
      return true;
    }
  }
  return rows.length >= 150000;
}

export function accountSegments(acct: string): string[] {
  return strVal(acct)
    .split('.')
    .map((p) => p.trim());
}

export function orgOfAccount(acct: string): string {
  const parts = accountSegments(acct);
  return parts.length >= 5 ? parts[3] : '';
}

export function naturalOfAccount(acct: string): string {
  const parts = accountSegments(acct);
  if (parts.length >= 5) return parts[4];
  const s = strVal(acct);
  return /^\d{6}$/.test(s) ? s : '';
}

export function isFoodAccount(acct: string): boolean {
  return naturalOfAccount(acct) === FOOD_ACCOUNT;
}

export function isHotelNatural(nat: string): boolean {
  return nat.startsWith('631') || nat === '625108';
}

export function isMarineNatural(nat: string): boolean {
  return (
    /^62[1-4]/.test(nat) ||
    (nat.startsWith('625') && nat !== '625108' && nat !== '625113')
  );
}

export function isRefurbNatural(nat: string): boolean {
  return nat.startsWith('632') || nat === '625113';
}

export function bucketOfNatural(nat: string): 'hotel' | 'marine' | 'refurb' | '' {
  if (isHotelNatural(nat)) return 'hotel';
  if (isMarineNatural(nat)) return 'marine';
  if (isRefurbNatural(nat)) return 'refurb';
  return '';
}

export function areaOfLine(acct: string, hasProject: boolean): OrderAreaKey | '' {
  if (!acct) return '';
  const org = orgOfAccount(acct);
  const nat = naturalOfAccount(acct);
  if (nat === ENV_OFFLOAD_ACCOUNT) return 'o90';
  if ((MARINE_OPS_ORGS as readonly string[]).includes(org)) {
    if (/^16/.test(nat) || hasProject) return 'capital';
    return (`o${org}` as OrderAreaKey);
  }
  return 'others';
}

export const STATUS_PENDING_GROUP = '__pending__';

export function statusGroup(status: string): 'open' | 'closed' | 'void' | 'other' {
  const t = strVal(status).toUpperCase();
  if (!t) return 'other';
  if (VOID_STATUSES.has(t)) return 'void';
  if (t.startsWith('CLOSED') || t === 'FINALLY CLOSED' || t === 'RECEIVED') return 'closed';
  if (
    t === 'OPEN' ||
    t === 'INCOMPLETE' ||
    t.startsWith('PENDING') ||
    t.startsWith('AWAITING') ||
    t.startsWith('REQUIRES') ||
    t.startsWith('REQUISITION') ||
    t === 'IN NEGOTIATION' ||
    t === 'IN PROCESS' ||
    t === 'APPROVED' ||
    t === 'ORDERED' ||
    t === 'NOT IN ORACLE' ||
    /PENDING|AWAITING|ACKNOWLED|APPROVAL|NEGOTIAT|REQUISITION|INCOMPLETE|REQUIRES|IN PROCESS/.test(t)
  ) {
    return 'open';
  }
  return 'other';
}

export function isPendingStatus(status: string): boolean {
  return statusGroup(status) === 'open';
}

export function formatStatus(status: string): string {
  const t = strVal(status);
  if (!t) return 'No status';
  if (/^CANCELL?ED$/i.test(t)) return 'Cancelled';
  if (t.toUpperCase() === 'NOT IN ORACLE') return 'Not in Oracle';
  return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
}

export type StatusTone = 'green' | 'blue' | 'amber' | 'violet' | 'red' | 'neutral';

export function statusTone(raw: string): StatusTone {
  const s = strVal(raw).toUpperCase();
  if (!s) return 'neutral';
  if (/CANCEL|WITHDRAWN|REJECT|VOID|DELETED/.test(s)) return 'red';
  if (/REQUISITION|NEGOTIAT|DRAFT|RFQ|NOT IN ORACLE/.test(s)) return 'violet';
  if (/PENDING|AWAITING|ACKNOWLED|INCOMPLETE|REQUIRES|IN PROCESS|PAST DUE|LATE|HOLD/.test(s)) return 'amber';
  if (/CLOSED|FINALLY CLOSED|RECEIVED|COMPLET/.test(s)) return 'neutral';
  if (/OPEN|APPROVED|ORDERED/.test(s)) return 'blue';
  return 'neutral';
}

const USD_FMT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const USD_CENTS_FMT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatUsd(n: number, cents = false): string {
  if (!Number.isFinite(n)) return '$0';
  const neg = n < -0.005;
  const abs = Math.abs(n);
  return `${neg ? '-$' : '$'}${cents ? USD_CENTS_FMT.format(abs) : USD_FMT.format(Math.round(abs))}`;
}

export function formatShortUsd(v: number): string {
  const a = Math.abs(v);
  const s = v < 0 ? '-$' : '$';
  if (a >= 9.995e5) return `${s}${(a / 1e6).toFixed(a >= 1e8 ? 0 : 1)}M`;
  if (a >= 999.5) return `${s}${Math.round(a / 1e3)}k`;
  return `${s}${Math.round(a)}`;
}

export function formatPct(a: number, b: number): string {
  if (!b) return '—';
  return `${(Math.round((a / b) * 1000) / 10).toFixed(1)}%`;
}

export function formatDateShort(iso: string): string {
  if (!iso || iso.length < 10) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mo = months[Number(m) - 1] || m;
  return `${Number(d)} ${mo} ${y.slice(2)}`;
}

export function monthLabel(ym: string): string {
  if (!ym || ym.length < 7) return ym;
  const [y, m] = ym.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[Number(m) - 1] || m} ${y.slice(2)}`;
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function accountDescription(nat: string, structure: AccountStructure): string {
  return structure.accounts[nat]?.desc || '';
}

export function orgLabel(orgCode: string, structure: AccountStructure): string {
  const name = structure.orgs[orgCode]?.name;
  return name ? `${orgCode} ${name}` : orgCode;
}

export function primaryOrgBadge(r: PoRecord): { code: string; label: string; tone: string } {
  if (r.amosOnly) return { code: 'AMOS', label: 'AMOS only', tone: 'violet' };
  if (r.area.o90?.codes.length) return { code: '90', label: '90 Environmental Offloads', tone: 'green' };
  if (r.area.capital?.codes.length) return { code: 'CapEx', label: 'CapEx', tone: 'amber' };
  for (const org of MARINE_OPS_ORGS) {
    if (r.area[`o${org}`]?.codes.length) {
      return { code: org, label: org, tone: org === '3033' ? 'blue' : 'green' };
    }
  }
  if (r.area.others?.codes.length) return { code: 'Other', label: 'Others', tone: 'neutral' };
  return { code: r.isReq ? 'Req' : 'PO', label: r.isReq ? 'Requisition' : 'PO', tone: 'neutral' };
}
