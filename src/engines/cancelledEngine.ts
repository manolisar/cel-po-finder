import type { AccountStructure } from '../types/account';
import type { DateRange, PoRecord } from '../types/po';
import {
  accountDescription,
  ENV_OFFLOAD_ACCOUNT,
  MARINE_OPS_ORGS,
  naturalOfAccount,
  orgOfAccount,
  round2,
} from '../parsers/helpers';
import { isInGlobalScope } from './searchFilter';

export type CertaintyLevel = 'hi' | 'med' | 'lo' | 'none';

export interface ReplacementMatch {
  score: number;
  level: 'hi' | 'med' | 'lo';
  levelLabel: 'High' | 'Medium' | 'Low';
  rep: PoRecord;
  tPct: number;
  lPct: number;
  by: string;
}

export interface CancelledRecord {
  po: PoRecord;
  org: string;
  acct: string;
  acctDesc: string;
  val: number;
  match: ReplacementMatch | null;
  certainty: CertaintyLevel;
  certaintyLabel: 'High' | 'Medium' | 'Low' | 'Not recreated';
  isRedone: boolean;
  hay: string;
}

export interface CancelledAccountGroup {
  acct: string;
  desc: string;
  count: number;
  usd: number;
  items: CancelledRecord[];
}

export interface CancelledOrgGroup {
  org: string;
  code: string;
  name: string;
  count: number;
  usd: number;
  accounts: CancelledAccountGroup[];
}

export interface CancelledAnalysisResult {
  notRedone: CancelledRecord[];
  redone: CancelledRecord[];
  all: CancelledRecord[];
  counts: {
    total: number;
    notRedone: number;
    redone: number;
    high: number;
    medium: number;
    low: number;
    notRedoneUsd: number;
    redoneUsd: number;
  };
}

const STOP_WORDS = new Set([
  'THE', 'AND', 'FOR', 'WITH', 'FROM', 'THIS', 'THAT', 'OF', 'TO', 'IN', 'ON', 'AT', 'BY', 'OR',
  'AS', 'BE', 'IS', 'ARE', 'WAS', 'NOT', 'ALL', 'ANY', 'PER', 'VIA', 'NEW', 'OLD', 'VARIOUS',
  'MISC', 'MISCELLANEOUS', 'SPARE', 'SPARES', 'PARTS', 'PART', 'SUPPLY', 'SUPPLIES', 'ORDER',
  'REQUISITION', 'PURCHASE', 'SERVICE', 'SERVICES', 'REPAIR', 'REPAIRS', 'MAINTENANCE', 'WORK',
  'WORKS', 'SHIP', 'VESSEL', 'CELEBRITY', 'MARINE', 'HOTEL', 'TECHNICAL', 'DECK', 'ENGINE',
  'ELECTRICAL', 'GENERAL', 'URGENT', 'CRITICAL', 'NORMAL', 'ROUTINE', 'ANNUAL', 'MONTHLY',
  'WEEKLY', 'DAILY', 'DRYDOCK', 'DRY', 'DOCK', 'DD', 'PO', 'REQ', 'AMOS', 'QTY', 'PCS', 'SET',
  'KIT', 'EA', 'UNIT', 'UNITS', 'NO', 'REF', 'ITEM', 'ITEMS', 'LINE', 'ASSY', 'TYPE', 'SIZE',
  'MODEL', 'FOR', 'USE', 'NEED', 'NEEDED', 'REPLACEMENT', 'REPLACE', 'STOCK', 'STORE', 'STORES',
  'CONSUMABLES', 'TOOLS', 'EQUIPMENT', 'SYSTEM', 'SYSTEMS', 'MATERIAL', 'MATERIALS',
]);

function normKey(s: string): string {
  return String(s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function normTitle(s: string): string {
  return String(s || '')
    .toUpperCase()
    .replace(/^[A-Z]{2,5}\s*[:/\-]\s*/g, '')
    .replace(/\b(TGSC|TSGC|RFBC|REVT|RVT|TGS)\b/g, ' ')
    .replace(/\b\d{2}(DD|[PUSDJCX])(\d{2,4})?\b/g, ' ')
    .replace(/\bQ[1-4]\s*20\d{2}\b|\b20\d{2}\s*Q[1-4]\b/g, ' ')
    .replace(/\b6\d{5}\b/g, ' ')
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokensOf(s: string): Set<string> {
  const clean = normTitle(s);
  const out = new Set<string>();
  if (!clean) return out;
  for (const w of clean.split(' ')) {
    if (w.length < 2 || STOP_WORDS.has(w)) continue;
    if (/^\d{1,3}$/.test(w)) continue;
    out.add(w);
  }
  return out;
}

function dice(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let hit = 0;
  for (const x of a) {
    if (b.has(x)) hit++;
  }
  return (2 * hit) / (a.size + b.size);
}

function daysApart(d1: string, d2: string): number {
  if (!d1 || !d2) return 0;
  const t1 = Date.parse(d1);
  const t2 = Date.parse(d2);
  if (Number.isNaN(t1) || Number.isNaN(t2)) return 0;
  return Math.round((t2 - t1) / 864e5);
}

function partCodeSet(r: PoRecord): Set<string> {
  const s = new Set<string>();
  for (const it of r.items) {
    for (const raw of [it.no, it.mk]) {
      const k = normKey(raw);
      if (k.length >= 5 && /\d/.test(k) && !/^(.)\1+$/.test(k) && !/^AMOS/.test(k)) {
        s.add(k);
      }
    }
  }
  return s;
}

function lineTokenSet(r: PoRecord): Set<string> {
  const s = new Set<string>();
  for (const it of r.items) {
    for (const w of tokensOf(it.d)) s.add(w);
  }
  return s;
}

function acctSetOf(r: PoRecord): Set<string> {
  const s = new Set<string>();
  for (const it of r.items) {
    const nat = naturalOfAccount(it.a);
    if (nat) s.add(nat);
  }
  return s;
}

function cancelledValueOf(r: PoRecord): number {
  if (r.void) return Math.abs(r.void);
  const sum = r.items.reduce((acc, it) => acc + Math.abs(it.usd || 0), 0);
  if (sum) return round2(sum);
  return typeof r.amosCost === 'number' ? Math.abs(r.amosCost) : 0;
}

function primaryOrgOf(r: PoRecord): string {
  const counts = new Map<string, number>();
  let hasCap = false;
  let hasEnvOffload = false;
  for (const it of r.items) {
    const org = orgOfAccount(it.a);
    const nat = naturalOfAccount(it.a);
    if (nat === ENV_OFFLOAD_ACCOUNT) {
      hasEnvOffload = true;
      counts.set('90', (counts.get('90') || 0) + Math.abs(it.usd || 1));
      continue;
    }
    if ((MARINE_OPS_ORGS as readonly string[]).includes(org) && (/^16/.test(nat) || Boolean(it.pj))) {
      hasCap = true;
    }
    if (org) counts.set(org, (counts.get(org) || 0) + Math.abs(it.usd || 1));
  }
  if (hasEnvOffload && counts.size === 1) return '90';
  if (hasCap) return 'capital';
  let best = '';
  let bestW = -1;
  for (const [k, w] of counts) {
    if (w > bestW) {
      bestW = w;
      best = k;
    }
  }
  if (best === '90' || (MARINE_OPS_ORGS as readonly string[]).includes(best)) return best;
  return best || 'others';
}

function primaryAcctOf(r: PoRecord): string {
  const counts = new Map<string, number>();
  for (const it of r.items) {
    const nat = naturalOfAccount(it.a);
    if (nat) counts.set(nat, (counts.get(nat) || 0) + Math.abs(it.usd || 1));
  }
  let best = '';
  let bestW = -1;
  for (const [k, w] of counts) {
    if (w > bestW) {
      bestW = w;
      best = k;
    }
  }
  return best || 'Unassigned';
}

interface Profile {
  r: PoRecord;
  sh: string;
  am: string;
  reqs: string[];
  nt: string;
  tToks: Set<string>;
  pCodes: Set<string>;
  lToks: Set<string>;
  accts: Set<string>;
  sup: string;
  val: number;
}

function profileOf(r: PoRecord): Profile {
  return {
    r,
    sh: r.vessel || '',
    am: normKey(r.amos),
    reqs: r.req
      ? r.req
          .split(/,\s*/)
          .map(normKey)
          .filter((x) => x.length >= 4)
      : [],
    nt: normTitle(r.title || r.desc),
    tToks: tokensOf(`${r.title || ''} ${r.desc && r.desc !== r.title ? r.desc : ''}`),
    pCodes: partCodeSet(r),
    lToks: lineTokenSet(r),
    accts: acctSetOf(r),
    sup: normKey(r.supplier),
    val: r.isVoid ? cancelledValueOf(r) : r.live || 0,
  };
}

export function computeCancelledAnalysis(
  allRows: PoRecord[],
  ships: string[],
  range: DateRange,
  structure: AccountStructure
): CancelledAnalysisResult {
  const liveProfiles: Profile[] = [];
  const idxByShip = new Map<
    string,
    {
      amos: Map<string, number[]>;
      req: Map<string, number[]>;
      tok: Map<string, number[]>;
      part: Map<string, number[]>;
      sup: Map<string, number[]>;
    }
  >();

  const addIdx = (map: Map<string, number[]>, key: string, idx: number) => {
    let arr = map.get(key);
    if (!arr) {
      arr = [];
      map.set(key, arr);
    }
    arr.push(idx);
  };

  // Index ALL loaded live POs/reqs across all dates so period filters never miss a later re-order
  for (const r of allRows) {
    if (r.isVoid || r.amosOnly) continue;
    const p = profileOf(r);
    const li = liveProfiles.length;
    liveProfiles.push(p);

    let si = idxByShip.get(p.sh);
    if (!si) {
      si = {
        amos: new Map(),
        req: new Map(),
        tok: new Map(),
        part: new Map(),
        sup: new Map(),
      };
      idxByShip.set(p.sh, si);
    }
    if (p.am.length >= 5) addIdx(si.amos, p.am, li);
    p.reqs.forEach((rk) => addIdx(si!.req, rk, li));
    p.pCodes.forEach((pk) => addIdx(si!.part, pk, li));
    p.tToks.forEach((tk) => addIdx(si!.tok, tk, li));
    p.lToks.forEach((lk) => addIdx(si!.tok, lk, li));
    if (p.sup.length >= 4) addIdx(si.sup, p.sup, li);
  }

  const notRedone: CancelledRecord[] = [];
  const redone: CancelledRecord[] = [];

  for (const c of allRows) {
    if (!c.isVoid || c.amosOnly) continue;
    if (!isInGlobalScope(c, ships, range)) continue;

    const cp = profileOf(c);
    const si = idxByShip.get(cp.sh);
    let best: ReplacementMatch | null = null;

    if (si) {
      const cands = new Set<number>();
      const collect = (map: Map<string, number[]>, key: string, cap: number) => {
        const arr = map.get(key);
        if (!arr || (cap && arr.length > cap)) return;
        for (const idx of arr) cands.add(idx);
      };

      if (cp.am.length >= 5) collect(si.amos, cp.am, 0);
      cp.reqs.forEach((rk) => collect(si.req, rk, 0));
      cp.pCodes.forEach((pk) => collect(si.part, pk, 25));
      cp.tToks.forEach((tk) => collect(si.tok, tk, 45));
      cp.lToks.forEach((lk) => collect(si.tok, lk, 35));
      if (cp.sup.length >= 4) collect(si.sup, cp.sup, 60);

      for (const li of cands) {
        const lp = liveProfiles[li];
        const sameAmos = cp.am.length >= 5 && cp.am === lp.am;
        const sameReq = cp.reqs.length > 0 && cp.reqs.some((rk) => lp.reqs.includes(rk));
        if (sameAmos || sameReq) {
          const exact: ReplacementMatch = {
            score: 99,
            level: 'hi',
            levelLabel: 'High',
            rep: lp.r,
            tPct: 100,
            lPct: 100,
            by: sameAmos ? 'Same AMOS #' : 'Same Requisition #',
          };
          if (!best || exact.score > best.score) best = exact;
          continue;
        }

        const d = daysApart(c.date, lp.r.date);
        if (c.date && lp.r.date && (d < -15 || d > 240)) continue;

        const tSim = cp.nt.length >= 10 && cp.nt === lp.nt ? 1 : dice(cp.tToks, lp.tToks);

        let pHit = 0;
        if (cp.pCodes.size && lp.pCodes.size) {
          for (const pk of cp.pCodes) {
            if (lp.pCodes.has(pk)) pHit++;
          }
        }
        const pSim = cp.pCodes.size ? pHit / cp.pCodes.size : 0;
        const lDescSim = dice(cp.lToks, lp.lToks);
        const lSim = Math.max(pSim, lDescSim);

        if (tSim < 0.25 && lSim < 0.25 && pHit === 0) continue;

        const sameSup = cp.sup.length >= 4 && cp.sup === lp.sup;
        let sameAcct = false;
        for (const ac of cp.accts) {
          if (lp.accts.has(ac)) {
            sameAcct = true;
            break;
          }
        }
        const sameVal =
          cp.val > 100 &&
          lp.val > 100 &&
          Math.abs(cp.val - lp.val) / Math.max(cp.val, lp.val) <= 0.25;

        let score = Math.round(
          tSim * 40 +
            lSim * 45 +
            (pHit > 0 ? 10 : 0) +
            (sameSup ? 10 : 0) +
            (sameAcct ? 8 : 0) +
            (sameVal ? 7 : 0)
        );
        if (score > 96) score = 96;
        if (score < 35) continue;

        const parts: string[] = [];
        if (tSim >= 0.25) parts.push(`Title ${Math.round(tSim * 100)}%`);
        if (pHit > 0) parts.push(`${pHit} ${pHit === 1 ? 'part #' : 'part #s'}`);
        if (lDescSim >= 0.25) parts.push(`Items ${Math.round(lDescSim * 100)}%`);
        if (sameSup) parts.push('Same supplier');
        if (sameAcct) parts.push('Same account');
        if (sameVal) parts.push('Similar value');

        const level: 'hi' | 'med' | 'lo' = score >= 75 ? 'hi' : score >= 50 ? 'med' : 'lo';
        const levelLabel: 'High' | 'Medium' | 'Low' =
          score >= 75 ? 'High' : score >= 50 ? 'Medium' : 'Low';
        if (!best || score > best.score) {
          best = {
            score,
            level,
            levelLabel,
            rep: lp.r,
            tPct: Math.round(tSim * 100),
            lPct: Math.round(lSim * 100),
            by: parts.join(' · '),
          };
        }
      }
    }

    const acct = primaryAcctOf(c);
    const desc = accountDescription(acct, structure);
    const isRedone = Boolean(best && best.score >= 50);
    const certainty: CertaintyLevel = best ? best.level : 'none';
    const certaintyLabel = best ? best.levelLabel : 'Not recreated';

    const rec: CancelledRecord = {
      po: c,
      org: primaryOrgOf(c),
      acct,
      acctDesc: desc,
      val: cp.val,
      match: best,
      certainty,
      certaintyLabel,
      isRedone,
      hay: [
        c.po,
        c.amos,
        c.req,
        c.title,
        c.desc,
        c.supplier,
        c.requester,
        c.vessel,
        acct,
        desc,
        certaintyLabel,
      ]
        .join(' ')
        .toLowerCase(),
    };

    if (isRedone) redone.push(rec);
    else notRedone.push(rec);
  }

  const all = [...notRedone, ...redone];
  const counts = {
    total: all.length,
    notRedone: notRedone.length,
    redone: redone.length,
    high: all.filter((x) => x.certainty === 'hi').length,
    medium: all.filter((x) => x.certainty === 'med').length,
    low: all.filter((x) => x.certainty === 'lo').length,
    notRedoneUsd: round2(notRedone.reduce((s, x) => s + x.val, 0)),
    redoneUsd: round2(redone.reduce((s, x) => s + x.val, 0)),
  };

  return { notRedone, redone, all, counts };
}

export function buildCancelledTree(
  list: CancelledRecord[],
  structure: AccountStructure
): CancelledOrgGroup[] {
  const orgMap = new Map<string, CancelledOrgGroup>();

  const labelFor = (orgKey: string): { code: string; name: string } => {
    if (orgKey === '90') return { code: '90', name: 'Environmental Offloads' };
    if (orgKey === 'capital') return { code: 'CapEx', name: 'Capital / Projects' };
    if (orgKey === 'others') return { code: 'Others', name: 'Other orgs' };
    const info = structure.orgs[orgKey];
    return { code: orgKey, name: info?.name || 'Other org' };
  };

  for (const item of list) {
    let og = orgMap.get(item.org);
    if (!og) {
      const lb = labelFor(item.org);
      og = { org: item.org, code: lb.code, name: lb.name, count: 0, usd: 0, accounts: [] };
      orgMap.set(item.org, og);
    }
    og.count++;
    og.usd = round2(og.usd + item.val);

    let ag = og.accounts.find((a) => a.acct === item.acct);
    if (!ag) {
      ag = { acct: item.acct, desc: item.acctDesc, count: 0, usd: 0, items: [] };
      og.accounts.push(ag);
    }
    ag.count++;
    ag.usd = round2(ag.usd + item.val);
    ag.items.push(item);
  }

  const orgs = [...orgMap.values()];
  orgs.sort((a, b) => b.usd - a.usd || b.count - a.count);
  for (const o of orgs) {
    o.accounts.sort((a, b) => b.usd - a.usd || b.count - a.count);
    for (const a of o.accounts) {
      a.items.sort((x, y) => y.val - x.val || (y.po.date > x.po.date ? 1 : -1));
    }
  }
  return orgs;
}
