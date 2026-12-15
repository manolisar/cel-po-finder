import type * as XLSXType from 'xlsx';
import type { AccountStructure } from '../types/account';

export interface ParsedAccountStructureResult {
  structure: AccountStructure;
  warnings: string[];
  sheets: string[];
  counts: {
    accounts: number;
    orgs: number;
    amosOrgs: number;
    companies: number;
    ships: number;
    stockClasses: number;
  };
}

export function parseAccountStructureWorkbook(
  wb: XLSXType.WorkBook,
  XLSX: typeof XLSXType
): ParsedAccountStructureResult {
  const out: AccountStructure = {
    company: {},
    ships: {},
    brands: {},
    orgs: {},
    accounts: {},
    stockClass: [],
  };
  const warn: string[] = [];
  const used: string[] = [];

  const str = (v: unknown) => (v == null ? '' : String(v).replace(/\s+/g, ' ').trim());
  const code6 = (v: unknown) => {
    const s = str(v);
    return /^6\d{5}$/.test(s) ? s : '';
  };
  const TYPES = /^(expense|revenue|asset|liability|equity)$/i;
  const rowsOf = (ws: XLSXType.WorkSheet) =>
    XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null, blankrows: true });

  const familyOf = (name: string) => {
    const f = str(name).replace(/\s+accounts?$/i, '');
    if (/^hotel tech$/i.test(f)) return 'Hotel Technical';
    if (/^dry ?dock$/i.test(f)) return 'Dry Dock';
    return f;
  };

  const headerRow = (rows: unknown[][], re: RegExp) => {
    for (let i = 0; i < rows.length; i++) {
      if ((rows[i] || []).some((v) => re.test(str(v)))) return i;
    }
    return -1;
  };

  const colOf = (row: unknown[], re: RegExp) => {
    for (let c = 0; c < row.length; c++) {
      if (re.test(str(row[c]))) return c;
    }
    return -1;
  };

  const parseOrgs = (rows: unknown[][]) => {
    const h = headerRow(rows, /^new org$/i);
    if (h < 0) {
      warn.push('Orgs: no "New Org" header');
      return;
    }
    const H = rows[h] || [];
    const cN = colOf(H, /^new org$/i);
    const cD = colOf(H, /description/i);
    const cP = colOf(H, /current\s+org\s*#/i);
    const cPN = colOf(H, /current\s+org\s+name/i);
    let amosAt = -1;
    for (let i = h + 1; i < rows.length; i++) {
      const r = rows[i] || [];
      if (r.some((v) => /^amos orgs/i.test(str(v)))) {
        amosAt = i;
        break;
      }
      const k = str(r[cN]);
      if (!/^\d{4}$/.test(k)) continue;
      out.orgs[k] = {
        name: str(r[cD]),
        priorOrg: cP >= 0 ? str(r[cP]) : '',
        priorName: cPN >= 0 ? str(r[cPN]) : '',
      };
    }
    if (amosAt < 0) return;
    const rest = rows.slice(amosAt);
    const ah = headerRow(rest, /^amos org$/i);
    if (ah < 0) return;
    const AH = rest[ah] || [];
    const aN = colOf(AH, /^amos org$/i);
    const aD = colOf(AH, /description/i);
    for (let j = ah + 1; j < rest.length; j++) {
      const q = rest[j] || [];
      const ak = str(q[aN]);
      const an = str(q[aD]);
      if (!/^\d{4}$/.test(ak)) continue;
      if (!out.orgs[ak]) {
        out.orgs[ak] = { name: an, priorOrg: '', priorName: '', amos: true };
      }
    }
  };

  const parseStock = (rows: unknown[][]) => {
    const h = headerRow(rows, /^stock class code$/i);
    if (h < 0) return;
    const H = rows[h] || [];
    const c = (re: RegExp) => colOf(H, re);
    const cO = c(/^old jde account$/i);
    const cOD = c(/^old description$/i);
    const cC = c(/^stock class code$/i);
    const cS = c(/^stock class$/i);
    const cG = c(/^default org$/i);
    const cGN = c(/^default org name/i);
    const cA = c(/^default account$/i);
    const cAD = c(/^default account description/i);
    const seen = new Set<string>();
    for (let i = h + 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const code = str(r[cC]);
      if (!code) continue;
      const x = {
        old: str(r[cO]),
        oldDesc: str(r[cOD]),
        code,
        cls: str(r[cS]),
        org: str(r[cG]),
        orgName: str(r[cGN]),
        acct: str(r[cA]),
        acctDesc: str(r[cAD]),
      };
      const key = `${x.old}|${x.code}|${x.org}|${x.acct}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.stockClass.push(x);
    }
  };

  const parseCompany = (rows: unknown[][]) => {
    const h = headerRow(rows, /^entity name$/i);
    if (h < 0) return;
    const H = rows[h] || [];
    let cChild = colOf(H, /child/i);
    const cN = colOf(H, /^entity name$/i);
    const cC = colOf(H, /^currency$/i);
    const cJ = colOf(H, /^jde$/i);
    const cK = colOf(H, /^component$/i);
    if (cChild < 0) cChild = cN - 1;
    for (let i = h + 1; i < rows.length; i++) {
      const r = rows[i] || [];
      const k = str(r[cChild]);
      if (!/^\d{4}$/.test(k)) continue;
      out.company[k] = {
        name: str(r[cN]),
        currency: str(r[cC]),
        jde: str(r[cJ]),
        component: str(r[cK]),
      };
    }
  };

  const parseShips = (rows: unknown[][]) => {
    rows.forEach((r) => {
      const row = r || [];
      for (let c = 0; c < row.length; c++) {
        const k = str(row[c]);
        if (!/^1\d{3}$/.test(k)) continue;
        let nm = '';
        for (let j = c + 1; j < row.length; j++) {
          const s = str(row[j]);
          if (s) {
            if (!/^\d+$/.test(s)) nm = s;
            break;
          }
        }
        if (!nm) continue;
        if (/00$/.test(k)) out.brands[k] = nm;
        else out.ships[k] = nm;
      }
    });
  };

  wb.SheetNames.forEach((name) => {
    const rows = rowsOf(wb.Sheets[name]);
    const n = name.trim().toLowerCase();
    if (n === 'orgs') {
      parseOrgs(rows);
      used.push(name);
      return;
    }
    if (/stock class/.test(n)) {
      parseStock(rows);
      used.push(name);
      return;
    }
    if (n === 'company segment') {
      parseCompany(rows);
      used.push(name);
      return;
    }
    if (/ships|lob/.test(n)) {
      parseShips(rows);
      used.push(name);
      return;
    }
    if (n === 'example' || /log/.test(n)) return;

    const firsts: Array<[number, number]> = [];
    rows.forEach((r, i) => {
      for (let c = 0; c < (r || []).length; c++) {
        if (code6(r[c])) {
          firsts.push([i, c]);
          break;
        }
      }
    });
    const cols = Array.from(new Set(firsts.map((x) => x[1]))).sort((a, b) => a - b);
    if (cols.length < 2) return;
    const leaf = cols[cols.length - 1];
    const cur: Record<number, { code: string; desc: string }> = {};
    let nAcc = 0;
    const fam = familyOf(name);

    firsts.forEach(([rowIdx, colIdx]) => {
      const r = rows[rowIdx] || [];
      const code = code6(r[colIdx]);
      let desc = '';
      let type = '';
      for (let k = colIdx + 1; k < r.length; k++) {
        const s = str(r[k]);
        if (!s) continue;
        if (TYPES.test(s)) {
          if (!type) type = s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
          continue;
        }
        if (!desc && !code6(s) && !/^\d+$/.test(s)) desc = s;
      }
      if (colIdx < leaf) {
        cur[colIdx] = { code, desc };
        Object.keys(cur).forEach((k2) => {
          if (+k2 > colIdx) delete cur[+k2];
        });
        return;
      }
      const parents = Object.keys(cur)
        .map(Number)
        .sort((a, b) => a - b)
        .map((k2) => cur[k2].desc);
      const top = parents[0] || '';
      const sub = parents[parents.length - 1] || '';
      const group = parents.length >= 3 ? parents[parents.length - 2] : top;
      out.accounts[code] = {
        desc,
        type: type || 'Expense',
        family: fam,
        group,
        sub,
        top,
      };
      nAcc++;
    });
    if (nAcc) used.push(name);
  });

  const nA = Object.keys(out.accounts).length;
  if (!nA) warn.push('No accounts found in workbook');

  return {
    structure: out,
    warnings: warn,
    sheets: used,
    counts: {
      accounts: nA,
      orgs: Object.keys(out.orgs).filter((k) => !out.orgs[k].amos).length,
      amosOrgs: Object.keys(out.orgs).filter((k) => out.orgs[k].amos).length,
      companies: Object.keys(out.company).length,
      ships: Object.keys(out.ships).length,
      stockClasses: out.stockClass.length,
    },
  };
}
