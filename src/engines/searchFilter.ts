import type {
  DateRange,
  DrillFilter,
  OrderAreaKey,
  PoRecord,
  PoSubFilter,
  SortSpec,
} from '../types/po';
import {
  STATUS_PENDING_GROUP,
  formatStatus,
  isPendingStatus,
  naturalOfAccount,
  shipName,
  todayIso,
} from '../parsers/helpers';

export interface SearchFilterState {
  area: OrderAreaKey;
  subFilter: PoSubFilter;
  ships: string[];
  range: DateRange;
  query: string;
  searchScope: 'all' | 'items';
  selectedAccounts: string[]; // empty = all
  selectedStatuses: string[]; // empty = all
  owner: string;
  amosStatus: string;
  drill: DrillFilter | null;
  sort: SortSpec;
}

export function resolveDateBounds(range: DateRange): { from: string; to: string } {
  const today = todayIso();
  if (range.preset === 'all') return { from: '', to: '' };
  if (range.preset === 'ytd') return { from: `${today.slice(0, 4)}-01-01`, to: today };
  if (range.preset === '6m' || range.preset === '3m') {
    const monthsBack = range.preset === '6m' ? 6 : 3;
    const d = new Date();
    d.setMonth(d.getMonth() - monthsBack);
    const from = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { from, to: today };
  }
  return { from: range.from || '', to: range.to || '' };
}

export function isInGlobalScope(
  po: PoRecord,
  ships: string[],
  range: DateRange
): boolean {
  if (ships.length > 0 && !ships.includes(po.vessel)) return false;
  const { from, to } = resolveDateBounds(range);
  if (!from && !to) return true;
  if (!po.date) return false;
  if (from && po.date < from) return false;
  if (to && po.date > to) return false;
  return true;
}

export function scopeRows(rows: PoRecord[], ships: string[], range: DateRange): PoRecord[] {
  if (!ships.length && range.preset === 'all') return rows;
  return rows.filter((r) => isInGlobalScope(r, ships, range));
}

export function filterByAreaAndSubFilter(
  rows: PoRecord[],
  area: OrderAreaKey,
  subFilter: PoSubFilter
): PoRecord[] {
  if (subFilter === 'amosmissing') {
    return rows.filter((r) => r.amosOnly);
  }
  const nonAmosOnly = rows.filter((r) => !r.amosOnly);
  switch (subFilter) {
    case 'main':
      return nonAmosOnly.filter((r) => (r.area[area]?.codes.length || 0) > 0 && !r.isVoid);
    case 'late':
      return nonAmosOnly.filter((r) => Boolean(r.late[area]));
    case 'services':
      return nonAmosOnly.filter(
        (r) => r.service.length > 0 && (r.area[area]?.codes.length || 0) > 0 && !r.isVoid
      );
    case 'amoscheck':
      return nonAmosOnly.filter(
        (r) => r.amosDiff.length > 0 && (r.area[area]?.codes.length || 0) > 0
      );
    case 'void':
      return nonAmosOnly.filter(
        (r) =>
          (r.area[area]?.codes.length || 0) > 0 &&
          (r.isVoid || (r.area[area]?.void || 0) !== 0)
      );
    default:
      return nonAmosOnly;
  }
}

export interface FilteredPoRow {
  po: PoRecord;
  primaryNat: string;
  nats: string[];
  amount: number;
  struck: boolean;
}

const COLLATOR = new Intl.Collator(undefined, { numeric: true });

export function filterAndSortPos(
  allRows: PoRecord[],
  state: SearchFilterState
): { items: FilteredPoRow[]; baseCount: number; crossOrgActive: boolean } {
  const scoped = scopeRows(allRows, state.ships, state.range);
  const crossOrgActive = Boolean(state.drill?.crossOrg);

  let base: PoRecord[];
  if (crossOrgActive) {
    base = scoped;
  } else {
    base = filterByAreaAndSubFilter(scoped, state.area, state.subFilter);
  }

  const drillKeySet = state.drill?.poKeys ? new Set(state.drill.poKeys) : null;
  const acctSet = state.selectedAccounts.length ? new Set(state.selectedAccounts) : null;
  const hasPendingGroup = state.selectedStatuses.includes(STATUS_PENDING_GROUP);
  const explicitStatuses = state.selectedStatuses.filter((s) => s !== STATUS_PENDING_GROUP);
  const statusSet = explicitStatuses.length ? new Set(explicitStatuses) : null;
  const tokens = state.query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const out: FilteredPoRow[] = [];

  for (const r of base) {
    if (drillKeySet && !drillKeySet.has(r.key)) continue;
    if (state.drill?.month && r.month !== state.drill.month) continue;
    if (state.drill?.supplier && r.supplier !== state.drill.supplier) continue;
    if (state.drill?.buyer && r.buyer !== state.drill.buyer) continue;
    if (state.drill?.requester && r.requester !== state.drill.requester) continue;
    if (state.drill?.approver && (r.lg?.approver || '') !== state.drill.approver) continue;
    if (state.drill?.project && (r.lg?.project || '') !== state.drill.project) continue;
    if (state.drill?.account) {
      const hasAcct = Object.keys(r.accts).some((a) => naturalOfAccount(a) === state.drill?.account);
      if (!hasAcct) continue;
    }

    if (state.owner && r.owner !== state.owner) continue;
    if (state.amosStatus) {
      if (state.amosStatus === '__none') {
        if (r.am) continue;
      } else if (!r.am || r.amosStatus !== state.amosStatus) {
        continue;
      }
    }
    if (state.selectedStatuses.length) {
      const matchPending = hasPendingGroup && isPendingStatus(r.status);
      const matchExplicit = statusSet ? statusSet.has(r.status) : false;
      if (!matchPending && !matchExplicit) continue;
    }

    if (tokens.length) {
      if (state.searchScope === 'items') {
        if (!tokens.every((t) => r.itemText.includes(t))) continue;
      } else {
        if (!tokens.every((t) => r.search.includes(t) || r.itemText.includes(t))) continue;
      }
    }

    // Natural accounts for this PO in current context
    let codes: string[];
    if (crossOrgActive || state.subFilter === 'amosmissing') {
      codes = Object.keys(r.accts).filter(Boolean);
    } else if (state.subFilter === 'late') {
      codes = [];
    } else if (state.subFilter === 'void') {
      const voidCodes = (r.area[state.area]?.codes || []).filter((c) => (r.accts[c]?.[1] || 0) !== 0);
      codes = voidCodes.length ? voidCodes : r.area[state.area]?.codes || [];
    } else {
      codes = r.area[state.area]?.codes || [];
    }

    const nats =
      state.subFilter === 'late' && !crossOrgActive
        ? [...(r.late[state.area]?.nats || [])].sort()
        : [...new Set(codes.map(naturalOfAccount).filter(Boolean))].sort();

    if (acctSet && !nats.some((n) => acctSet.has(n))) continue;

    const areaSummary = !crossOrgActive ? r.area[state.area] : undefined;
    const amount =
      state.subFilter === 'void' && !crossOrgActive
        ? Math.abs(areaSummary?.void ?? r.void)
        : r.isVoid
        ? Math.abs(areaSummary?.void ?? r.void)
        : areaSummary?.live ?? r.live;
    out.push({
      po: r,
      primaryNat: nats[0] || '',
      nats,
      amount,
      struck: r.isVoid,
    });
  }

  // Sort
  const { key, dir } = state.sort;
  const valOf = (item: FilteredPoRow): string | number => {
    const r = item.po;
    switch (key) {
      case 'amount':
        return item.amount;
      case 'account':
        return item.primaryNat;
      case 'ship':
        return shipName(r.vessel);
      case 'status':
        return formatStatus(r.status);
      case 'project':
        return r.lg?.project || '';
      case 'approver':
        return r.lg?.approver || '';
      case 'eta':
        return r.eta || (dir > 0 ? '9999' : '');
      case 'promised':
        return r.lg?.promised || (dir > 0 ? '9999' : '');
      case 'due':
        return (r.late[state.area] || r.lateAny)?.due || '';
      case 'date':
        return r.date || '';
      case 'po':
        return r.po;
      case 'amos':
        return r.amos;
      case 'title':
        return r.title;
      case 'supplier':
        return r.supplier;
      default:
        return r.date || '';
    }
  };

  out.sort((a, b) => {
    const va = valOf(a);
    const vb = valOf(b);
    let cmp = 0;
    if (typeof va === 'number' && typeof vb === 'number') {
      cmp = va - vb;
    } else if (key === 'date' || key === 'due' || key === 'eta' || key === 'promised') {
      cmp = va < vb ? -1 : va > vb ? 1 : 0;
    } else {
      cmp = COLLATOR.compare(String(va), String(vb));
    }
    return cmp * dir || COLLATOR.compare(a.po.po, b.po.po);
  });

  return { items: out, baseCount: base.length, crossOrgActive };
}
