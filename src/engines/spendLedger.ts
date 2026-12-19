import type { AccountStructure } from '../types/account';
import type { DateRange, OrderAreaKey, PoRecord } from '../types/po';
import {
  accountDescription,
  formatStatus,
  naturalOfAccount,
  round2,
  shipName,
  statusGroup,
} from '../parsers/helpers';
import { scopeRows } from './searchFilter';

export interface RankedItem {
  key: string;
  label: string;
  sublabel?: string;
  usd: number;
  pos: number;
  poKeys: string[];
}

export interface DashboardMetrics {
  totalLiveUsd: number;
  livePoCount: number;
  openPoCount: number;
  openUsd: number;
  openPoKeys: string[];
  closedPoCount: number;
  closedUsd: number;
  closedPoKeys: string[];
  reqCount: number;
  reqUsd: number;
  reqPoKeys: string[];
  pastDueCount: number;
  pastDueUsd: number;
  pastDuePoKeys: string[];
  cancelledCount: number;
  cancelledUsd: number;
  cancelledPoKeys: string[];
  serviceCount: number;
  serviceUsd: number;
  amosMismatchCount: number;
  amosOnlyCount: number;
  avgPoUsd: number;
  top6Pos: PoRecord[];
  narrative: string[];
  byMonth: Array<{ month: string; usd: number; pos: number; poKeys: string[] }>;
  topSuppliers: RankedItem[];
  topAccounts: RankedItem[];
  topProjects: RankedItem[];
  topBuyers: RankedItem[];
  topRequesters: RankedItem[];
  topApprovers: RankedItem[];
  byStatus: RankedItem[];
  byOwner: RankedItem[];
  byPriority: RankedItem[];
}

export function computeOrgDashboard(
  allRows: PoRecord[],
  area: OrderAreaKey,
  ships: string[],
  range: DateRange,
  structure: AccountStructure
): DashboardMetrics {
  const scoped = scopeRows(allRows, ships, range);
  const amosOnlyCount = scoped.filter((r) => r.amosOnly).length;

  const areaRows = scoped.filter(
    (r) => !r.amosOnly && (r.area[area]?.codes.length || 0) > 0
  );
  const liveRows = areaRows.filter((r) => !r.isVoid);
  const voidRows = areaRows.filter((r) => r.isVoid || (r.area[area]?.void || 0) !== 0);

  let totalLiveUsd = 0;
  let openPoCount = 0;
  let openUsd = 0;
  const openPoKeys: string[] = [];
  let closedPoCount = 0;
  let closedUsd = 0;
  const closedPoKeys: string[] = [];
  let reqCount = 0;
  let reqUsd = 0;
  const reqPoKeys: string[] = [];
  let pastDueCount = 0;
  let pastDueUsd = 0;
  const pastDuePoKeys: string[] = [];
  let serviceCount = 0;
  let serviceUsd = 0;
  let amosMismatchCount = 0;

  const monthMap = new Map<string, { usd: number; keys: Set<string> }>();
  const supMap = new Map<string, { usd: number; keys: Set<string> }>();
  const acctMap = new Map<string, { usd: number; keys: Set<string> }>();
  const projMap = new Map<string, { usd: number; keys: Set<string> }>();
  const buyerMap = new Map<string, { usd: number; keys: Set<string> }>();
  const reqMap = new Map<string, { usd: number; keys: Set<string> }>();
  const apprMap = new Map<string, { usd: number; keys: Set<string> }>();
  const statusMap = new Map<string, { usd: number; keys: Set<string> }>();
  const ownerMap = new Map<string, { usd: number; keys: Set<string> }>();
  const prioMap = new Map<string, { usd: number; keys: Set<string> }>();

  const bump = (map: Map<string, { usd: number; keys: Set<string> }>, key: string, usd: number, poKey: string) => {
    if (!key) return;
    let e = map.get(key);
    if (!e) {
      e = { usd: 0, keys: new Set() };
      map.set(key, e);
    }
    e.usd += usd;
    e.keys.add(poKey);
  };

  for (const r of liveRows) {
    const v = r.area[area]?.live || 0;
    totalLiveUsd += v;

    if (r.isReq) {
      reqCount++;
      reqUsd += v;
      reqPoKeys.push(r.key);
    } else if (r.group === 'closed') {
      closedPoCount++;
      closedUsd += v;
      closedPoKeys.push(r.key);
    } else {
      openPoCount++;
      openUsd += v;
      openPoKeys.push(r.key);
    }

    if (r.late[area]) {
      pastDueCount++;
      pastDueUsd += v;
      pastDuePoKeys.push(r.key);
    }
    if (r.service.length) {
      serviceCount++;
      serviceUsd += v;
    }
    if (r.amosDiff.length) amosMismatchCount++;

    if (r.month && r.month !== 'none') bump(monthMap, r.month, v, r.key);
    bump(supMap, r.supplier || '(No supplier)', v, r.key);
    bump(buyerMap, r.buyer || '(Unassigned)', v, r.key);
    bump(reqMap, r.requester || '(Unknown)', v, r.key);
    if (r.lg?.approver) bump(apprMap, r.lg.approver, v, r.key);
    if (r.lg?.project) bump(projMap, r.lg.project, v, r.key);
    bump(statusMap, formatStatus(r.status), v, r.key);
    bump(ownerMap, r.owner || 'No AMOS title code', v, r.key);
    bump(prioMap, r.priority || 'Normal / blank', v, r.key);

    for (const code of r.area[area]?.codes || []) {
      const nat = naturalOfAccount(code);
      const lineUsd = r.accts[code]?.[0] || 0;
      if (nat && lineUsd) bump(acctMap, nat, lineUsd, r.key);
    }
  }

  const cancelledUsd = round2(
    voidRows.reduce((s, r) => s + Math.abs(r.area[area]?.void || 0), 0)
  );

  const toRanked = (
    map: Map<string, { usd: number; keys: Set<string> }>,
    limit = 10,
    subFn?: (k: string) => string
  ): RankedItem[] =>
    [...map.entries()]
      .map(([key, e]) => ({
        key,
        label: key,
        sublabel: subFn ? subFn(key) : undefined,
        usd: round2(e.usd),
        pos: e.keys.size,
        poKeys: [...e.keys],
      }))
      .sort((a, b) => b.usd - a.usd)
      .slice(0, limit);

  const topSuppliers = toRanked(supMap, 10);
  const topAccounts = toRanked(acctMap, 12, (k) => accountDescription(k, structure));
  const topProjects = toRanked(projMap, 10);
  const topBuyers = toRanked(buyerMap, 8);
  const topRequesters = toRanked(reqMap, 8);
  const topApprovers = toRanked(apprMap, 8);
  const byStatus = toRanked(statusMap, 10);
  const byOwner = toRanked(ownerMap, 10);
  const byPriority = toRanked(prioMap, 8);

  const byMonth = [...monthMap.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([month, e]) => ({
      month,
      usd: round2(e.usd),
      pos: e.keys.size,
      poKeys: [...e.keys],
    }));

  const top6Pos = [...liveRows]
    .sort((a, b) => (b.area[area]?.live || 0) - (a.area[area]?.live || 0))
    .slice(0, 6);

  const narrative: string[] = [];
  if (totalLiveUsd > 0) {
    const top6Sum = top6Pos.reduce((s, r) => s + (r.area[area]?.live || 0), 0);
    const top6Pct = Math.round((top6Sum / totalLiveUsd) * 100);
    narrative.push(
      `Top ${top6Pos.length} purchase orders account for ${top6Pct}% of spend in this view (${liveRows.length} active orders total).`
    );
    if (topAccounts[0]) {
      const pct = Math.round((topAccounts[0].usd / totalLiveUsd) * 100);
      narrative.push(
        `Largest account: ${topAccounts[0].key} ${topAccounts[0].sublabel || ''} (${pct}% of spend).`.trim()
      );
    }
    if (topSuppliers[0]) {
      const pct = Math.round((topSuppliers[0].usd / totalLiveUsd) * 100);
      narrative.push(
        `Top supplier: ${topSuppliers[0].label} (${topSuppliers[0].pos} POs, ${pct}% of spend).`
      );
    }
    if (pastDueCount > 0) {
      narrative.push(
        `${pastDueCount} open orders are past ETA/Need-By date and require expediting or receipt confirmation.`
      );
    }
  }

  return {
    totalLiveUsd: round2(totalLiveUsd),
    livePoCount: liveRows.length,
    openPoCount,
    openUsd: round2(openUsd),
    openPoKeys,
    closedPoCount,
    closedUsd: round2(closedUsd),
    closedPoKeys,
    reqCount,
    reqUsd: round2(reqUsd),
    reqPoKeys,
    pastDueCount,
    pastDueUsd: round2(pastDueUsd),
    pastDuePoKeys,
    cancelledCount: voidRows.length,
    cancelledUsd,
    cancelledPoKeys: voidRows.map((r) => r.key),
    serviceCount,
    serviceUsd: round2(serviceUsd),
    amosMismatchCount,
    amosOnlyCount,
    avgPoUsd: liveRows.length ? round2(totalLiveUsd / liveRows.length) : 0,
    top6Pos,
    narrative,
    byMonth,
    topSuppliers,
    topAccounts,
    topProjects,
    topBuyers,
    topRequesters,
    topApprovers,
    byStatus,
    byOwner,
    byPriority,
  };
}

export type LedgerMode = 'months' | 'ships' | 'compare';

export interface LedgerCell {
  usd: number;
  pos: number;
  poKeys: string[];
}

export interface LedgerAccountRow {
  nat: string;
  desc: string;
  cells: Record<string, LedgerCell>;
  totalUsd: number;
  totalPos: number;
  totalPoKeys: string[];
}

export interface LedgerGroup {
  name: string;
  rows: LedgerAccountRow[];
  colTotals: Record<string, LedgerCell>;
  totalUsd: number;
  totalPos: number;
  totalPoKeys: string[];
}

export interface SpendLedgerData {
  columns: Array<{ key: string; label: string; monthsCount?: number }>;
  groups: LedgerGroup[];
  grandColTotals: Record<string, LedgerCell>;
  grandTotalUsd: number;
  grandTotalPos: number;
  maxCellUsd: number;
}

export function computeSpendLedger(
  allRows: PoRecord[],
  area: OrderAreaKey,
  ships: string[],
  range: DateRange,
  structure: AccountStructure,
  mode: LedgerMode
): SpendLedgerData {
  const scoped = scopeRows(allRows, ships, range).filter(
    (r) => !r.amosOnly && !r.isVoid && (r.area[area]?.codes.length || 0) > 0
  );

  const colSet = new Set<string>();
  const shipMonths = new Map<string, Set<string>>();
  const data = new Map<
    string,
    Map<string, { usd: number; keys: Set<string> }>
  >();

  for (const r of scoped) {
    if (r.vessel && r.month && r.month !== 'none') {
      let sm = shipMonths.get(r.vessel);
      if (!sm) {
        sm = new Set();
        shipMonths.set(r.vessel, sm);
      }
      sm.add(r.month);
    }

    const colKey = mode === 'months' ? r.month : r.vessel || 'Unknown';
    if (!colKey || colKey === 'none') continue;
    colSet.add(colKey);

    for (const code of r.area[area]?.codes || []) {
      const nat = naturalOfAccount(code);
      if (!nat) continue;
      const usd = r.accts[code]?.[0] || 0;
      if (Math.abs(usd) < 0.005) continue;

      let rowMap = data.get(nat);
      if (!rowMap) {
        rowMap = new Map();
        data.set(nat, rowMap);
      }
      let c = rowMap.get(colKey);
      if (!c) {
        c = { usd: 0, keys: new Set() };
        rowMap.set(colKey, c);
      }
      c.usd += usd;
      c.keys.add(r.key);
    }
  }

  const sortedCols = [...colSet].sort();
  const columns = sortedCols.map((key) => {
    if (mode === 'months') {
      const [y, m] = key.split('-');
      const ms = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return { key, label: `${ms[Number(m) - 1] || m} ${y.slice(2)}` };
    }
    const mc = Math.max(1, shipMonths.get(key)?.size || 1);
    return {
      key,
      label: mode === 'compare' ? `${shipName(key)} (/mo)` : shipName(key),
      monthsCount: mc,
    };
  });

  const groupMap = new Map<string, LedgerAccountRow[]>();
  let maxCellUsd = 0;

  for (const [nat, colMap] of data) {
    const info = structure.accounts[nat];
    const groupName = info?.group || info?.top || info?.family || 'Other accounts';
    const cells: Record<string, LedgerCell> = {};
    let totalUsd = 0;
    const totalKeySet = new Set<string>();

    for (const col of columns) {
      const raw = colMap.get(col.key);
      if (!raw) continue;
      const div = mode === 'compare' ? col.monthsCount || 1 : 1;
      const val = round2(raw.usd / div);
      cells[col.key] = { usd: val, pos: raw.keys.size, poKeys: [...raw.keys] };
      if (val > maxCellUsd) maxCellUsd = val;
      totalUsd += raw.usd;
      raw.keys.forEach((k) => totalKeySet.add(k));
    }

    const row: LedgerAccountRow = {
      nat,
      desc: info?.desc || '',
      cells,
      totalUsd: round2(totalUsd),
      totalPos: totalKeySet.size,
      totalPoKeys: [...totalKeySet],
    };

    let arr = groupMap.get(groupName);
    if (!arr) {
      arr = [];
      groupMap.set(groupName, arr);
    }
    arr.push(row);
  }

  const grandColTotals: Record<string, LedgerCell> = {};
  let grandTotalUsd = 0;
  const grandKeys = new Set<string>();

  const groups: LedgerGroup[] = [...groupMap.entries()]
    .map(([name, rows]) => {
      rows.sort((a, b) => b.totalUsd - a.totalUsd);
      const colTotals: Record<string, LedgerCell> = {};
      let gUsd = 0;
      const gKeys = new Set<string>();

      for (const col of columns) {
        let sum = 0;
        const cKeys = new Set<string>();
        for (const r of rows) {
          const cell = r.cells[col.key];
          if (!cell) continue;
          sum += cell.usd;
          cell.poKeys.forEach((k) => cKeys.add(k));
        }
        if (Math.abs(sum) > 0.005) {
          colTotals[col.key] = { usd: round2(sum), pos: cKeys.size, poKeys: [...cKeys] };
          if (!grandColTotals[col.key]) {
            grandColTotals[col.key] = { usd: 0, pos: 0, poKeys: [] };
          }
          grandColTotals[col.key].usd = round2(grandColTotals[col.key].usd + sum);
          const merged = new Set([...grandColTotals[col.key].poKeys, ...cKeys]);
          grandColTotals[col.key].poKeys = [...merged];
          grandColTotals[col.key].pos = merged.size;
        }
      }

      for (const r of rows) {
        gUsd += r.totalUsd;
        r.totalPoKeys.forEach((k) => {
          gKeys.add(k);
          grandKeys.add(k);
        });
      }
      grandTotalUsd += gUsd;

      return {
        name,
        rows,
        colTotals,
        totalUsd: round2(gUsd),
        totalPos: gKeys.size,
        totalPoKeys: [...gKeys],
      };
    })
    .sort((a, b) => b.totalUsd - a.totalUsd);

  return {
    columns,
    groups,
    grandColTotals,
    grandTotalUsd: round2(grandTotalUsd),
    grandTotalPos: grandKeys.size,
    maxCellUsd,
  };
}

// Re-export statusGroup to keep unused imports clean
export { statusGroup };
