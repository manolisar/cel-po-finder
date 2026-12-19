import { describe, expect, it } from 'vitest';
import builtinRaw from '../../data/oracleAccounts.json';
import type { BuiltinAccountPayload } from '../../types/account';
import type { DateRange, OrderAreaKey } from '../../types/po';
import { assembleDataset } from '../../parsers/assembleDataset';
import type { RawPoLine } from '../../parsers/hub18Parser';
import type { RawReqLine } from '../../parsers/hub19Parser';
import {
  STATUS_PENDING_GROUP,
  areaOfLine,
  isPendingStatus,
  primaryOrgBadge,
  round2,
  statusTone,
} from '../../parsers/helpers';
import { decodeOracleAccount } from '../accountDecoder';
import { computeOrgDashboard, computeSpendLedger } from '../spendLedger';
import { computeOpexGmo, computeOpexStage } from '../opexGmo';
import { computeCapexByProject } from '../capexEngine';
import { filterAndSortPos } from '../searchFilter';
import { resolveExportRows } from '../excelExport';
import { coerceTabForArea, usePoStore } from '../../store/usePoStore';
import { parseViewFromHash, serializeViewToHash } from '../../utils/urlHashState';

const structure = (builtinRaw as unknown as BuiltinAccountPayload).structure;
const ALL_DATES: DateRange = { preset: 'all', from: '', to: '' };

function makePoLine(overrides: Partial<RawPoLine> = {}): RawPoLine {
  return {
    po: 'PO-DEFAULT',
    line: 1,
    status: 'OPEN',
    lineStatus: 'OPEN',
    usd: 1000,
    account: '1005.1213.00000.3033.631201',
    vessel: 'CEG',
    amos: '2026001EG1',
    req: 'REQ-001',
    title: 'TGSC 40P26= GALLEY EQUIPMENT',
    desc: '',
    item: 'STANDARD SPARE PART',
    supplier: 'ACME MARINE',
    buyer: 'Doe, Jane',
    requester: 'Smith, John',
    priority: 'Normal',
    date: '2026-03-10',
    eta: '2099-12-31',
    needBy: '2099-12-31',
    recDate: '',
    promised: '',
    latestDel: '',
    approval: '2026-03-11',
    approver: '',
    project: '',
    task: '',
    ack: '',
    shipTo: '',
    port: '',
    voyage: '',
    consol: '',
    invoice: '',
    comment: '',
    itemNo: 'ITEM-1',
    makerRef: 'MK-1',
    cat: '',
    lineType: 'Goods',
    qty: 1,
    recQty: 0,
    recUsd: 0,
    uom: 'EA',
    unitPrice: 1000,
    amount: 1000,
    currency: 'USD',
    ...overrides,
  };
}

function makeReqLine(overrides: Partial<RawReqLine> = {}): RawReqLine {
  return {
    po: '',
    req: 'REQ-OPEN-900',
    line: 1,
    status: 'IN PROCESS',
    lineStatus: 'IN PROCESS',
    usd: 4200,
    account: '1005.1213.00000.3033.631201',
    vessel: 'CEG',
    amos: '2026900EG1',
    title: 'TGSC 40P26= PENDING CHILLER REQUISITION',
    desc: '',
    item: 'COMPRESSOR SEAL KIT',
    supplier: 'CARRIER MARINE',
    buyer: 'Doe, Jane',
    requester: 'Smith, John',
    priority: 'Normal',
    date: '2026-05-12',
    eta: '2099-12-31',
    approval: '',
    project: '',
    needBy: '2099-12-31',
    itemNo: 'ITEM-REQ-1',
    makerRef: 'CAR-900',
    cat: '',
    qty: 1,
    uom: 'EA',
    unitPrice: 4200,
    amount: 4200,
    currency: 'USD',
    poNo: '',
    neg: '',
    ...overrides,
  };
}

function buildSyntheticFixture() {
  const poLines: RawPoLine[] = [
    // 1. Open, not past due (3033, Jan)
    makePoLine({
      po: 'PO-OPEN-1',
      amos: '2026010EG1',
      status: 'OPEN',
      lineStatus: 'OPEN',
      usd: 1500,
      date: '2026-01-15',
      eta: '2099-12-31',
      needBy: '2099-12-31',
      title: 'TGSC GALLEY STEAMER VALVE',
    }),
    // 2. Open, past due (3033, Feb)
    makePoLine({
      po: 'PO-LATE-1',
      amos: '2026020EG1',
      status: 'OPEN',
      lineStatus: 'OPEN',
      usd: 3100,
      date: '2026-02-05',
      eta: '2020-01-10',
      needBy: '2020-01-10',
      title: 'TGSC REFRIGERATION FAN MOTOR',
    }),
    // 3. Closed / Received (3033, Mar)
    makePoLine({
      po: 'PO-CLOSED-1',
      amos: '2026030EG1',
      status: 'CLOSED',
      lineStatus: 'CLOSED',
      usd: 7800,
      date: '2026-03-20',
      recDate: '2026-04-02',
      recQty: 1,
      recUsd: 7800,
      title: 'TGSC POOL PUMP ASSEMBLY',
    }),
    // 4. Partially cancelled PO: 1 live line ($900) + 1 cancelled line ($400) (3033, Apr)
    makePoLine({
      po: 'PO-PARTIAL-VOID',
      amos: '2026040EG1',
      line: 1,
      status: 'OPEN',
      lineStatus: 'OPEN',
      usd: 900,
      date: '2026-04-11',
      title: 'TGSC LAUNDRY DRYER BELT',
    }),
    makePoLine({
      po: 'PO-PARTIAL-VOID',
      amos: '2026040EG1',
      line: 2,
      status: 'OPEN',
      lineStatus: 'CANCELLED',
      usd: 400,
      date: '2026-04-11',
      title: 'TGSC LAUNDRY DRYER BELT',
    }),
    // 5. Fully cancelled PO with non-zero USD (3033, Apr)
    makePoLine({
      po: 'PO-VOID-USD',
      amos: '2026050EG1',
      status: 'CANCELLED',
      lineStatus: 'CANCELLED',
      usd: 2250,
      date: '2026-04-14',
      title: 'TGSC CANCELLED OVEN',
    }),
    // 6. Fully cancelled PO with $0 USD (tests Item 1b parity)
    makePoLine({
      po: 'PO-VOID-ZERO',
      amos: '2026060EG1',
      status: 'CANCELLED',
      lineStatus: 'CANCELLED',
      usd: 0,
      unitPrice: 0,
      amount: 0,
      date: '2026-04-18',
      title: 'TGSC ZERO DOLLAR CANCELLED ORDER',
    }),
    // 7. Marine Technical (3021) PO sharing keyword "VALVE" (tests Item 6 org scoping)
    makePoLine({
      po: 'PO-MARINE-3021',
      amos: '2026070EG1',
      account: '1005.1213.00000.3021.622101',
      status: 'OPEN',
      lineStatus: 'OPEN',
      usd: 5400,
      date: '2026-03-22',
      title: 'MAIN ENGINE EXHAUST VALVE',
    }),
    // 8. CapEx project PO (3033 on 16xxxx with project)
    makePoLine({
      po: 'PO-CAPEX-1',
      amos: '2026080EG1',
      account: '1005.1213.00000.3033.160101',
      project: 'PRJ-2026-01',
      status: 'OPEN',
      lineStatus: 'OPEN',
      usd: 18500,
      date: '2026-03-25',
      title: 'RFBC STATEROOM SUITE REFIT',
    }),
  ];

  const reqLines: RawReqLine[] = [makeReqLine()];

  return assembleDataset({
    hub18Batches: [poLines],
    hub19Batches: [{ reqLines, reqStatuses: {} }],
    amosRecords: {},
  });
}

function sumAmount(items: Array<{ amount: number }>): number {
  return round2(items.reduce((s, x) => s + x.amount, 0));
}

describe('Pass 1 UI contracts', () => {
  it('every OrgWorkspaceView KPI card drills to the exact count and USD total shown on the card', () => {
    const ds = buildSyntheticFixture();
    const area: OrderAreaKey = 'o3033';
    const dash = computeOrgDashboard(ds.rows, area, [], ALL_DATES, structure);

    const run = (subFilter: 'main' | 'late' | 'void', poKeys?: string[]) =>
      filterAndSortPos(ds.rows, {
        area,
        subFilter,
        ships: [],
        range: ALL_DATES,
        query: '',
        searchScope: 'all',
        selectedAccounts: [],
        selectedStatuses: [],
        owner: '',
        amosStatus: '',
        drill: poKeys ? { label: 'KPI drill', poKeys } : null,
        sort: { key: 'date', dir: -1 },
      });

    // 1. Total Active Spend
    const totalActive = run('main');
    expect(totalActive.items.length).toBe(dash.livePoCount);
    expect(sumAmount(totalActive.items)).toBe(dash.totalLiveUsd);

    // 2. Open / Approved
    const open = run('main', dash.openPoKeys);
    expect(open.items.length).toBe(dash.openPoCount);
    expect(sumAmount(open.items)).toBe(dash.openUsd);

    // 3. Closed / Received
    const closed = run('main', dash.closedPoKeys);
    expect(closed.items.length).toBe(dash.closedPoCount);
    expect(sumAmount(closed.items)).toBe(dash.closedUsd);

    // 4. Open Requisitions
    const reqs = run('main', dash.reqPoKeys);
    expect(reqs.items.length).toBe(dash.reqCount);
    expect(sumAmount(reqs.items)).toBe(dash.reqUsd);

    // 5. Past Due
    const pastDue = run('late');
    expect(pastDue.items.length).toBe(dash.pastDueCount);
    expect(sumAmount(pastDue.items)).toBe(dash.pastDueUsd);

    // 6. Cancelled (including $0 cancelled PO and partially cancelled PO — Item 1b)
    const cancelled = run('void');
    expect(dash.cancelledCount).toBe(3); // PO-PARTIAL-VOID, PO-VOID-USD, PO-VOID-ZERO
    expect(cancelled.items.length).toBe(dash.cancelledCount);
    expect(cancelled.items.map((x) => x.po.po)).toContain('PO-VOID-ZERO');
    expect(sumAmount(cancelled.items)).toBe(dash.cancelledUsd);
  });

  it('every monthly chart bar and spend ledger cell drills to the exact PO count', () => {
    const ds = buildSyntheticFixture();
    const area: OrderAreaKey = 'o3033';
    const dash = computeOrgDashboard(ds.rows, area, [], ALL_DATES, structure);
    const ledger = computeSpendLedger(ds.rows, area, [], ALL_DATES, structure, 'months');

    for (const m of dash.byMonth) {
      const res = filterAndSortPos(ds.rows, {
        area,
        subFilter: 'main',
        ships: [],
        range: ALL_DATES,
        query: '',
        searchScope: 'all',
        selectedAccounts: [],
        selectedStatuses: [],
        owner: '',
        amosStatus: '',
        drill: { label: `Month ${m.month}`, month: m.month },
        sort: { key: 'date', dir: -1 },
      });
      expect(res.items.length).toBe(m.pos);
      expect(sumAmount(res.items)).toBe(m.usd);
    }

    for (const g of ledger.groups) {
      for (const row of g.rows) {
        for (const col of ledger.columns) {
          const cell = row.cells[col.key];
          if (!cell) continue;
          const res = filterAndSortPos(ds.rows, {
            area,
            subFilter: 'main',
            ships: [],
            range: ALL_DATES,
            query: '',
            searchScope: 'all',
            selectedAccounts: [],
            selectedStatuses: [],
            owner: '',
            amosStatus: '',
            drill: { label: `${row.nat} · ${col.label}`, poKeys: cell.poKeys },
            sort: { key: 'date', dir: -1 },
          });
          expect(res.items.length).toBe(cell.pos);
        }
      }
    }
  });

  it('table search stays scoped to the selected org while cross-org drill searches all orgs (Item 6)', () => {
    const ds = buildSyntheticFixture();

    const scoped3033 = filterAndSortPos(ds.rows, {
      area: 'o3033',
      subFilter: 'main',
      ships: [],
      range: ALL_DATES,
      query: 'valve',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      drill: null,
      sort: { key: 'date', dir: -1 },
    });
    expect(scoped3033.crossOrgActive).toBe(false);
    expect(scoped3033.items.map((x) => x.po.po)).toEqual(['PO-OPEN-1']);

    const scoped3021 = filterAndSortPos(ds.rows, {
      area: 'o3021',
      subFilter: 'main',
      ships: [],
      range: ALL_DATES,
      query: 'valve',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      drill: null,
      sort: { key: 'date', dir: -1 },
    });
    expect(scoped3021.items.map((x) => x.po.po)).toEqual(['PO-MARINE-3021']);

    // Header command palette "Show all matches in table" uses drill.crossOrg = true
    const matchedKeys = ds.rows
      .filter((r) => r.search.includes('valve'))
      .map((r) => r.key);
    const crossOrg = filterAndSortPos(ds.rows, {
      area: 'o3033',
      subFilter: 'main',
      ships: [],
      range: ALL_DATES,
      query: '',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      drill: { label: 'Search: “valve”', crossOrg: true, poKeys: matchedKeys },
      sort: { key: 'date', dir: -1 },
    });
    expect(crossOrg.crossOrgActive).toBe(true);
    expect(crossOrg.items.map((x) => x.po.po).sort()).toEqual([
      'PO-MARINE-3021',
      'PO-OPEN-1',
    ]);
  });

  it('resolveExportRows returns empty when a filter matches zero rows instead of exporting everything (Item 2)', () => {
    const ds = buildSyntheticFixture();
    expect(resolveExportRows(ds.rows, [])).toEqual([]);
    expect(resolveExportRows(ds.rows, [ds.rows[0].key]).map((r) => r.key)).toEqual([
      ds.rows[0].key,
    ]);
    expect(resolveExportRows(ds.rows, null).length).toBe(ds.rows.length);
  });

  it('oracleAccounts.json uses corrected org 3033 name (D4)', () => {
    expect(structure.orgs['3033']?.name).toBe('Hotel Technical & Refurb.');
  });

  it('coerces persisted workspace tab cleanly when switching between CapEx and standard orgs (Item 11)', () => {
    expect(coerceTabForArea('capital', 'ledger')).toBe('capex');
    expect(coerceTabForArea('o3033', 'capex')).toBe('orders');
    expect(coerceTabForArea('o3021', 'dashboard')).toBe('dashboard');
    expect(coerceTabForArea('capital', 'orders')).toBe('orders');
  });

  it('uses quiet neutral tone for Closed/Received statuses and preserves colour for active/error states (D16)', () => {
    expect(statusTone('CLOSED')).toBe('neutral');
    expect(statusTone('FINALLY CLOSED')).toBe('neutral');
    expect(statusTone('RECEIVED')).toBe('neutral');
    expect(statusTone('OPEN')).toBe('blue');
    expect(statusTone('PENDING APPROVAL')).toBe('amber');
    expect(statusTone('CANCELLED')).toBe('red');
    expect(statusTone('IN NEGOTIATION')).toBe('violet');
  });

  it('OpEx GMO and CapEx drilldowns match their reported counts exactly (4.2)', () => {
    const ds = buildSyntheticFixture();
    const gmo = computeOpexGmo(ds.rows, [], ALL_DATES, structure);
    const stage = computeOpexStage(ds.rows, [], ALL_DATES, structure, 'month');
    const capex = computeCapexByProject(ds.rows, [], ALL_DATES);

    const drillCross = (poKeys: string[]) =>
      filterAndSortPos(ds.rows, {
        area: 'o3033',
        subFilter: 'main',
        ships: [],
        range: ALL_DATES,
        query: '',
        searchScope: 'all',
        selectedAccounts: [],
        selectedStatuses: [],
        owner: '',
        amosStatus: '',
        drill: { label: 'GMO drill', crossOrg: true, poKeys },
        sort: { key: 'date', dir: -1 },
      });

    expect(drillCross([...gmo.gmoPos]).items.length).toBe(gmo.gmoPos.size);
    expect(drillCross([...gmo.htPos]).items.length).toBe(gmo.htPos.size);
    expect(drillCross([...gmo.marPos]).items.length).toBe(gmo.marPos.size);

    for (const s of gmo.byShip) {
      expect(drillCross(s.poKeys).items.length).toBe(s.poKeys.length);
    }
    for (const b of stage.buckets) {
      for (const bucketKeys of [b.keys.rec, b.keys.eta, b.keys.late, b.keys.need]) {
        expect(drillCross(bucketKeys).items.length).toBe(bucketKeys.length);
      }
    }

    expect(capex.projects.length).toBe(1);
    const capDrill = filterAndSortPos(ds.rows, {
      area: 'capital',
      subFilter: 'main',
      ships: [],
      range: ALL_DATES,
      query: '',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      drill: { label: 'CapEx project', poKeys: capex.projects[0].poKeys },
      sort: { key: 'date', dir: -1 },
    });
    expect(capDrill.items.length).toBe(capex.projects[0].poCount);
    expect(sumAmount(capDrill.items)).toBe(capex.projects[0].usd);
  });

  it('serializes and parses bookmarkable URL hash view state cleanly (4.3)', () => {
    const hash = serializeViewToHash({
      area: 'o3021',
      workspaceTab: 'dashboard',
      subFilter: 'late',
      selectedShips: ['CEC', 'CEG'],
      dateRange: { preset: 'custom', from: '2026-01-01', to: '2026-06-30' },
    });
    expect(hash).toBe('#area=o3021&tab=dashboard&sub=late&ships=CEC%2CCEG&preset=custom&from=2026-01-01&to=2026-06-30');

    const parsed = parseViewFromHash(hash);
    expect(parsed).toEqual({
      area: 'o3021',
      workspaceTab: 'dashboard',
      subFilter: 'late',
      selectedShips: ['CEC', 'CEG'],
      dateRange: { preset: 'custom', from: '2026-01-01', to: '2026-06-30' },
    });

    // Default state yields empty hash; invalid values are ignored safely
    expect(
      serializeViewToHash({
        area: 'o3033',
        workspaceTab: 'orders',
        subFilter: 'main',
        selectedShips: [],
        dateRange: ALL_DATES,
      })
    ).toBe('');
    expect(parseViewFromHash('#area=invalid&tab=nope&preset=bogus')).toEqual({});
  });

  it('defaults to All pending statuses (open, awaiting approval/acknowledgement, requisitions, negotiation) and excludes closed/cancelled', () => {
    expect(isPendingStatus('OPEN')).toBe(true);
    expect(isPendingStatus('PENDING APPROVAL')).toBe(true);
    expect(isPendingStatus('AWAITING APPROVAL')).toBe(true);
    expect(isPendingStatus('AWAITING ACKNOWLEDGMENT')).toBe(true);
    expect(isPendingStatus('AWAITING ACKNOWLEDGEMENT')).toBe(true);
    expect(isPendingStatus('IN NEGOTIATION')).toBe(true);
    expect(isPendingStatus('REQUISITION OPEN')).toBe(true);
    expect(isPendingStatus('REQUISITION IN PROCESS')).toBe(true);
    expect(isPendingStatus('INCOMPLETE')).toBe(true);
    expect(isPendingStatus('CLOSED')).toBe(false);
    expect(isPendingStatus('FINALLY CLOSED')).toBe(false);
    expect(isPendingStatus('CLOSED FOR RECEIVING')).toBe(false);
    expect(isPendingStatus('CANCELLED')).toBe(false);
    expect(isPendingStatus('WITHDRAWN')).toBe(false);

    // Store starts with All pending enabled by default
    expect(usePoStore.getState().selectedStatuses).toEqual([STATUS_PENDING_GROUP]);

    // Filtering with All pending returns only open/req POs and hides Closed & Cancelled
    const ds = buildSyntheticFixture();
    const res = filterAndSortPos(ds.rows, {
      area: 'o3033',
      subFilter: 'main',
      ships: [],
      range: ALL_DATES,
      query: '',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [STATUS_PENDING_GROUP],
      owner: '',
      amosStatus: '',
      drill: null,
      sort: { key: 'date', dir: -1 },
    });
    const pos = res.items.map((x) => x.po.po);
    expect(pos).toContain('PO-OPEN-1');
    expect(pos).toContain('PO-LATE-1');
    expect(pos).toContain('PO-PARTIAL-VOID');
    expect(pos).toContain('REQ-OPEN-900');
    expect(pos).not.toContain('PO-CLOSED-1');
    expect(pos).not.toContain('PO-VOID-USD');
    expect(pos).not.toContain('PO-VOID-ZERO');

    // Switching to Cancelled sub-filter clears All pending so void orders display
    usePoStore.getState().setSubFilter('void');
    expect(usePoStore.getState().selectedStatuses).toEqual([]);
  });

  it('routes account 641101 (Offloading - Baseline) to virtual org 90 Environmental Offloads', () => {
    const acct = '1005.1213.00000.3021.641101';
    expect(areaOfLine(acct, false)).toBe('o90');
    expect(decodeOracleAccount(acct, structure).finderView).toBe('90 Environmental Offloads');

    const offloadLine = makePoLine({
      po: 'PO-OFFLOAD-90',
      amos: '2026990EG1',
      account: acct,
      status: 'OPEN',
      lineStatus: 'OPEN',
      usd: 14500,
      date: '2026-05-04',
      title: 'SLUDGE AND GARBAGE OFFLOADING MIAMI',
    });

    const ds = assembleDataset({
      hub18Batches: [[offloadLine]],
      hub19Batches: [],
      amosRecords: {},
    });

    expect(ds.rows.length).toBe(1);
    expect(primaryOrgBadge(ds.rows[0]).code).toBe('90');

    const in90 = filterAndSortPos(ds.rows, {
      area: 'o90',
      subFilter: 'main',
      ships: [],
      range: ALL_DATES,
      query: '',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      drill: null,
      sort: { key: 'date', dir: -1 },
    });
    expect(in90.items.map((x) => x.po.po)).toEqual(['PO-OFFLOAD-90']);
    expect(sumAmount(in90.items)).toBe(14500);

    // Must not double-count in 3021
    const in3021 = filterAndSortPos(ds.rows, {
      area: 'o3021',
      subFilter: 'main',
      ships: [],
      range: ALL_DATES,
      query: '',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      drill: null,
      sort: { key: 'date', dir: -1 },
    });
    expect(in3021.items).toEqual([]);

    const dash90 = computeOrgDashboard(ds.rows, 'o90', [], ALL_DATES, structure);
    expect(dash90.livePoCount).toBe(1);
    expect(dash90.totalLiveUsd).toBe(14500);
  });
});
