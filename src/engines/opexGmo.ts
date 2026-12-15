import type { AccountStructure } from '../types/account';
import type { DateRange, PoRecord } from '../types/po';
import {
  isRefurbNatural,
  MARINE_FIVE_ORGS,
  MARINE_OPS_ORGS,
  naturalOfAccount,
  orgOfAccount,
  round2,
  shipName,
  statusGroup,
  todayIso,
  VOID_STATUSES,
} from '../parsers/helpers';
import { isInGlobalScope } from './searchFilter';

const PEND_RE = /INCOMPLETE|PENDING|REQUIRES|IN PROCESS|REQUISITION|NEGOTIATION/i;
const CLOSED_RE = /^(CLOSED|FINALLY CLOSED)/i;

export type GmoSectionKey = 'ht' | 'mar' | 'rf';

export interface GmoRollup {
  gmoUsd: number;
  gmoPos: Set<string>;
  htUsd: number;
  htPos: Set<string>;
  marUsd: number;
  marPos: Set<string>;
  rfUsd: number;
  rfPos: Set<string>;
  totalUsd: number;
  totalPos: Set<string>;
  drydockUsd: number;
  drydockPos: Set<string>;
  byMonth: Array<{ month: string; gmo: number; ht: number; mar: number; rf: number; total: number; poKeys: string[] }>;
  trend3m: { last3: number; prev3: number; deltaPct: number | null };
  byShip: Array<{ vessel: string; name: string; gmo: number; ht: number; mar: number; rf: number; total: number; pos: number; poKeys: string[] }>;
  topSuppliers: Array<{ name: string; usd: number; pos: number; poKeys: string[] }>;
  topRequesters: Array<{ name: string; usd: number; pos: number; poKeys: string[] }>;
  byOrg: Array<{ org: string; name: string; usd: number; pos: number; poKeys: string[] }>;
}

export interface StageBucket {
  key: string;
  label: string;
  rec: number;
  eta: number;
  late: number;
  need: number;
  total: number;
  keys: {
    rec: string[];
    eta: string[];
    late: string[];
    need: string[];
  };
}

export interface OpexStageResult {
  buckets: StageBucket[];
  totals: { rec: number; eta: number; late: number; need: number; nodate: number };
  nodateKeys: string[];
  approxSharePct: number;
}

function isCapLine(org: string, nat: string, pj: string): boolean {
  return (MARINE_OPS_ORGS as readonly string[]).includes(org) && (/^16/.test(nat) || Boolean(pj));
}

function secOf(org: string, nat: string, structure: AccountStructure): GmoSectionKey | '' {
  if (org === '3033') {
    return isRefurbNatural(nat) ? 'rf' : 'ht';
  }
  if ((MARINE_FIVE_ORGS as readonly string[]).includes(org)) {
    return 'mar';
  }
  if (structure.accounts[nat] && isRefurbNatural(nat)) return 'rf';
  return '';
}

export function computeOpexGmo(
  allRows: PoRecord[],
  ships: string[],
  range: DateRange,
  structure: AccountStructure
): GmoRollup {
  const gmoPos = new Set<string>();
  const htPos = new Set<string>();
  const marPos = new Set<string>();
  const rfPos = new Set<string>();
  const totalPos = new Set<string>();
  const drydockPos = new Set<string>();

  let htUsd = 0;
  let marUsd = 0;
  let rfUsd = 0;
  let drydockUsd = 0;

  const monthMap = new Map<string, { ht: number; mar: number; rf: number; keys: Set<string> }>();
  const shipMap = new Map<string, { ht: number; mar: number; rf: number; pos: Set<string>; keys: Set<string> }>();
  const supMap = new Map<string, { usd: number; pos: Set<string>; keys: Set<string> }>();
  const reqMap = new Map<string, { usd: number; pos: Set<string>; keys: Set<string> }>();
  const orgMap = new Map<string, { usd: number; pos: Set<string>; keys: Set<string> }>();

  for (const r of allRows) {
    if (r.amosOnly || r.isVoid) continue;
    if (!isInGlobalScope(r, ships, range)) continue;

    for (const it of r.items) {
      if (statusGroup(it.st) === 'void') continue;
      const org = orgOfAccount(it.a);
      const nat = naturalOfAccount(it.a);
      const pj = typeof it.pj === 'string' ? it.pj.trim() : '';
      if (!org || !nat || isCapLine(org, nat, pj)) continue;

      const sec = secOf(org, nat, structure);
      if (!sec) continue;

      const v = it.usd || 0;
      if (Math.abs(v) < 0.005) continue;

      totalPos.add(r.key);
      if (sec === 'ht') {
        htUsd += v;
        htPos.add(r.key);
        gmoPos.add(r.key);
      } else if (sec === 'mar') {
        marUsd += v;
        marPos.add(r.key);
        gmoPos.add(r.key);
      } else {
        rfUsd += v;
        rfPos.add(r.key);
      }

      if (nat.startsWith('625')) {
        drydockUsd += v;
        drydockPos.add(r.key);
      }

      if (r.month && r.month !== 'none') {
        let m = monthMap.get(r.month);
        if (!m) {
          m = { ht: 0, mar: 0, rf: 0, keys: new Set() };
          monthMap.set(r.month, m);
        }
        m[sec] += v;
        m.keys.add(r.key);
      }

      const shKey = r.vessel || 'Unknown';
      let sh = shipMap.get(shKey);
      if (!sh) {
        sh = { ht: 0, mar: 0, rf: 0, pos: new Set(), keys: new Set() };
        shipMap.set(shKey, sh);
      }
      sh[sec] += v;
      sh.pos.add(r.po);
      sh.keys.add(r.key);

      if (r.supplier) {
        let su = supMap.get(r.supplier);
        if (!su) {
          su = { usd: 0, pos: new Set(), keys: new Set() };
          supMap.set(r.supplier, su);
        }
        su.usd += v;
        su.pos.add(r.po);
        su.keys.add(r.key);
      }

      if (r.requester) {
        let rq = reqMap.get(r.requester);
        if (!rq) {
          rq = { usd: 0, pos: new Set(), keys: new Set() };
          reqMap.set(r.requester, rq);
        }
        rq.usd += v;
        rq.pos.add(r.po);
        rq.keys.add(r.key);
      }

      let og = orgMap.get(org);
      if (!og) {
        og = { usd: 0, pos: new Set(), keys: new Set() };
        orgMap.set(org, og);
      }
      og.usd += v;
      og.pos.add(r.po);
      og.keys.add(r.key);
    }
  }

  const byMonth = [...monthMap.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, m]) => ({
      month,
      gmo: round2(m.ht + m.mar),
      ht: round2(m.ht),
      mar: round2(m.mar),
      rf: round2(m.rf),
      total: round2(m.ht + m.mar + m.rf),
      poKeys: [...m.keys],
    }));

  const fullMonths = byMonth.slice(0, byMonth.length > 1 ? -1 : byMonth.length);
  const last3 = fullMonths.slice(-3).reduce((s, m) => s + m.total, 0);
  const prev3 = fullMonths.slice(-6, -3).reduce((s, m) => s + m.total, 0);
  const deltaPct = prev3 > 0 ? Math.round(((last3 - prev3) / prev3) * 1000) / 10 : null;

  const byShip = [...shipMap.entries()]
    .map(([vessel, s]) => ({
      vessel,
      name: shipName(vessel),
      gmo: round2(s.ht + s.mar),
      ht: round2(s.ht),
      mar: round2(s.mar),
      rf: round2(s.rf),
      total: round2(s.ht + s.mar + s.rf),
      pos: s.pos.size,
      poKeys: [...s.keys],
    }))
    .sort((a, b) => b.total - a.total);

  const topSuppliers = [...supMap.entries()]
    .map(([name, s]) => ({ name, usd: round2(s.usd), pos: s.pos.size, poKeys: [...s.keys] }))
    .sort((a, b) => b.usd - a.usd)
    .slice(0, 12);

  const topRequesters = [...reqMap.entries()]
    .map(([name, s]) => ({ name, usd: round2(s.usd), pos: s.pos.size, poKeys: [...s.keys] }))
    .sort((a, b) => b.usd - a.usd)
    .slice(0, 12);

  const byOrg = [...orgMap.entries()]
    .map(([org, s]) => ({
      org,
      name: structure.orgs[org]?.name || org,
      usd: round2(s.usd),
      pos: s.pos.size,
      poKeys: [...s.keys],
    }))
    .sort((a, b) => b.usd - a.usd);

  return {
    gmoUsd: round2(htUsd + marUsd),
    gmoPos,
    htUsd: round2(htUsd),
    htPos,
    marUsd: round2(marUsd),
    marPos,
    rfUsd: round2(rfUsd),
    rfPos,
    totalUsd: round2(htUsd + marUsd + rfUsd),
    totalPos,
    drydockUsd: round2(drydockUsd),
    drydockPos,
    byMonth,
    trend3m: { last3: round2(last3), prev3: round2(prev3), deltaPct },
    byShip,
    topSuppliers,
    topRequesters,
    byOrg,
  };
}

export function computeOpexStage(
  allRows: PoRecord[],
  ships: string[],
  range: DateRange,
  structure: AccountStructure,
  by: 'month' | 'quarter'
): OpexStageResult {
  const today = todayIso();
  const curYear = today.slice(0, 4);

  const stageKey = (d: string): string => {
    if (!d || d.length < 7) return '';
    const yr = +d.slice(0, 4);
    if (yr < 2000 || yr > 2040) return '';
    if (by === 'quarter') {
      const q = Math.floor((+d.slice(5, 7) - 1) / 3) + 1;
      return `${d.slice(0, 4)}-Q${q}`;
    }
    return d.slice(0, 7);
  };

  const stageLabel = (k: string): string => {
    if (k === 'PRE') return `Before ${curYear}`;
    if (k.includes('Q')) return `${k.slice(5)} ${k.slice(0, 4)}`;
    const [y, m] = k.split('-');
    const ms = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${ms[Number(m) - 1] || m} ${y.slice(2)}`;
  };

  const map = new Map<
    string,
    {
      rec: number;
      eta: number;
      late: number;
      need: number;
      keys: { rec: Set<string>; eta: Set<string>; late: Set<string>; need: Set<string> };
    }
  >();
  let nodate = 0;
  const nodateKeys = new Set<string>();
  let approx = 0;
  let recTot = 0;

  const getBucket = (k: string) => {
    let b = map.get(k);
    if (!b) {
      b = {
        rec: 0,
        eta: 0,
        late: 0,
        need: 0,
        keys: { rec: new Set(), eta: new Set(), late: new Set(), need: new Set() },
      };
      map.set(k, b);
    }
    return b;
  };

  const add = (st: 'rec' | 'eta' | 'late' | 'need', d: string, v: number, r: PoRecord) => {
    if (Math.abs(v) < 0.005) return;
    let k = stageKey(d);
    if (!k) {
      nodate += v;
      nodateKeys.add(r.key);
      return;
    }
    let stage = st;
    if (d.slice(0, 4) < curYear) {
      if (stage === 'rec') return;
      k = 'PRE';
      if (stage === 'eta') stage = 'late';
    }
    const b = getBucket(k);
    b[stage] += v;
    b.keys[stage].add(r.key);
  };

  for (const r of allRows) {
    if (r.amosOnly || r.isVoid) continue;
    if (!isInGlobalScope(r, ships, range)) continue;

    const pst = (r.status || '').toUpperCase();
    const isPending = r.isReq || PEND_RE.test(pst);
    const amRec = r.am?.received || '';

    for (const it of r.items) {
      const st = (it.st || '').trim().toUpperCase();
      if (VOID_STATUSES.has(st)) continue;
      const org = orgOfAccount(it.a);
      const nat = naturalOfAccount(it.a);
      const pj = typeof it.pj === 'string' ? it.pj.trim() : '';
      if (!org || !nat || isCapLine(org, nat, pj) || !secOf(org, nat, structure)) continue;

      const v = it.usd || 0;
      const eta = it.et || it.du || '';
      const nb = it.nb || it.du || '';

      if (isPending || PEND_RE.test(st)) {
        add('need', nb || eta, v, r);
        continue;
      }

      let recV = 0;
      if (CLOSED_RE.test(st)) recV = v;
      else if (it.ru != null && it.ru > 0) recV = Math.min(v, it.ru);
      else if ((it.q || 0) > 0 && (it.rq || 0) > 0) recV = v * Math.min(1, (it.rq || 0) / (it.q || 1));

      if (recV) {
        const rd = it.rd || amRec || eta;
        if (stageKey(rd) && rd.slice(0, 4) >= curYear) {
          if (!it.rd && !amRec) approx += recV;
          recTot += recV;
        }
        add('rec', rd, recV, r);
      }

      const rest = v - recV;
      if (rest > 0.005) {
        add(eta && eta < today ? 'late' : 'eta', eta, rest, r);
      }
    }
  }

  const keysSorted = [...map.keys()].sort((a, b) => {
    if (a === 'PRE') return -1;
    if (b === 'PRE') return 1;
    return a < b ? -1 : 1;
  });

  const totals = { rec: 0, eta: 0, late: 0, need: 0, nodate: round2(nodate) };
  const buckets: StageBucket[] = keysSorted.map((k) => {
    const b = map.get(k)!;
    const rec = round2(b.rec);
    const eta = round2(b.eta);
    const late = round2(b.late);
    const need = round2(b.need);
    totals.rec = round2(totals.rec + rec);
    totals.eta = round2(totals.eta + eta);
    totals.late = round2(totals.late + late);
    totals.need = round2(totals.need + need);
    return {
      key: k,
      label: stageLabel(k),
      rec,
      eta,
      late,
      need,
      total: round2(rec + eta + late + need),
      keys: {
        rec: [...b.keys.rec],
        eta: [...b.keys.eta],
        late: [...b.keys.late],
        need: [...b.keys.need],
      },
    };
  });

  return {
    buckets,
    totals,
    nodateKeys: [...nodateKeys],
    approxSharePct: recTot > 0 ? Math.round((approx / recTot) * 100) : 0,
  };
}
