import { describe, expect, it } from 'vitest';
import builtinRaw from '../../data/oracleAccounts.json';
import type { BuiltinAccountPayload } from '../../types/account';
import {
  isCelebrityBrand,
  isFoodAccount,
  normalizePersonName,
  normalizeVessel,
  shipFromAmos,
} from '../../parsers/helpers';
import { assembleDataset } from '../../parsers/assembleDataset';
import type { RawPoLine } from '../../parsers/hub18Parser';
import { runAccountCheck } from '../marineCheck';
import { computeCancelledAnalysis } from '../cancelledEngine';
import { computeOpexGmo } from '../opexGmo';
import { computeCapexByProject } from '../capexEngine';
import { decodeOracleAccount } from '../accountDecoder';

const structure = (builtinRaw as unknown as BuiltinAccountPayload).structure;

function makeRawLine(overrides: Partial<RawPoLine> = {}): RawPoLine {
  return {
    po: 'PO100001RCL',
    line: 1,
    status: 'OPEN',
    lineStatus: 'OPEN',
    usd: 2500,
    account: '1005.1213.00000.3033.631201',
    vessel: 'CEG',
    amos: '2026001EG1',
    req: 'REQ-1001',
    title: 'TGSC 40P26= GALLEY OVEN ELEMENT',
    desc: '',
    item: 'HEATING ELEMENT FOR COMBI OVEN',
    supplier: 'RATIONAL MARINE',
    buyer: 'Doe, Jane',
    requester: 'Smith, John',
    priority: 'Normal',
    date: '2026-06-15',
    eta: '2026-07-01',
    needBy: '2026-07-01',
    recDate: '',
    promised: '',
    latestDel: '',
    approval: '2026-06-16',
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
    itemNo: 'ITEM-55102',
    makerRef: 'RAT-87.01.200',
    cat: '',
    lineType: 'Goods',
    qty: 2,
    recQty: 0,
    recUsd: 0,
    uom: 'EA',
    unitPrice: 1250,
    amount: 2500,
    currency: 'USD',
    ...overrides,
  };
}

describe('Core normalization rules', () => {
  it('normalizes Celebrity Flora CFLLR -> CFL and person names', () => {
    expect(normalizeVessel('CFLLR')).toBe('CFL');
    expect(normalizeVessel('CEG: Celebrity Edge')).toBe('CEG');
    expect(normalizePersonName('Smith, John')).toBe('John Smith');
    expect(shipFromAmos('2026001EG1')).toBe('CEG');
  });

  it('filters brands and excludes food account 121101', () => {
    expect(isCelebrityBrand('Celebrity')).toBe(true);
    expect(isCelebrityBrand('')).toBe(true);
    expect(isCelebrityBrand('Royal Caribbean')).toBe(false);
    expect(isFoodAccount('1005.1213.00000.3033.121101')).toBe(true);
    expect(isFoodAccount('1005.1213.00000.3033.631201')).toBe(false);
  });
});

describe('Dataset assembly & business engines', () => {
  it('drops food-only POs, separates CapEx from OpEx GMO, and flags MarineCheck', () => {
    const foodOnly = makeRawLine({
      po: 'PO-FOOD',
      account: '1005.1213.00000.3033.121101',
      usd: 5000,
    });
    const capexLine = makeRawLine({
      po: 'PO-CAPEX',
      account: '1005.1213.00000.3033.160101',
      project: 'PRJ-9901',
      title: 'RFBC STATEROOM CARPET REFIT',
      usd: 42000,
    });
    const marineInHotel = makeRawLine({
      po: 'PO-MISCODED',
      account: '1005.1213.00000.3033.631201',
      title: '20P26= FUEL OIL PURIFIER SPARES',
      item: 'WESTFALIA OIL SEPARATOR BOWL GASKET',
      supplier: 'ALFA LAVAL MARINE',
      usd: 8400,
    });

    const ds = assembleDataset({
      hub18Batches: [[foodOnly, capexLine, marineInHotel]],
      hub19Batches: [],
      amosRecords: {},
    });

    expect(ds.rows.map((r) => r.po)).not.toContain('PO-FOOD');
    expect(ds.foodDropped.lines).toBe(1);

    const gmo = computeOpexGmo(ds.rows, [], { preset: 'all', from: '', to: '' }, structure);
    // CapEx line is excluded from OpEx GMO
    expect(gmo.htUsd).toBe(8400);
    expect(gmo.totalUsd).toBe(8400);

    const cap = computeCapexByProject(ds.rows, [], { preset: 'all', from: '', to: '' });
    expect(cap.totalUsd).toBe(42000);
    expect(cap.projects[0]?.project).toBe('PRJ-9901');
    expect(cap.projects[0]?.split).toBe('rf');

    const audit = runAccountCheck(ds.rows, [], { preset: 'all', from: '', to: '' }, structure);
    expect(audit.items.some((i) => i.po.po === 'PO-MISCODED' && i.level === 'high')).toBe(true);
  });

  it('detects recreated cancelled POs even when both PO # and AMOS # change', () => {
    const cancelled = makeRawLine({
      po: 'PO-OLD-1',
      amos: '2026111EG1',
      req: 'REQ-OLD-1',
      status: 'CANCELLED',
      lineStatus: 'CANCELLED',
      date: '2026-04-01',
      title: 'TGSC 40P26= MEIKO DISHWASHER BOOSTER PUMP',
      item: 'MEIKO RINSE BOOSTER PUMP ASSEMBLY 230V',
      makerRef: 'MK-954012',
      usd: 3200,
    });
    const replacement = makeRawLine({
      po: 'PO-NEW-2',
      amos: '2026222EG1',
      req: 'REQ-NEW-2',
      status: 'OPEN',
      lineStatus: 'OPEN',
      date: '2026-04-18',
      title: 'TGSC 40P26= MEIKO DISHWASHER BOOSTER PUMP',
      item: 'MEIKO RINSE BOOSTER PUMP ASSEMBLY 230V',
      makerRef: 'MK-954012',
      usd: 3300,
    });
    const notRedone = makeRawLine({
      po: 'PO-OLD-3',
      amos: '2026333EG1',
      req: 'REQ-OLD-3',
      status: 'CANCELLED',
      lineStatus: 'CANCELLED',
      date: '2026-04-02',
      title: 'TGSC 40P26= POOL DECK UMBRELLA STANDS',
      item: 'STAINLESS UMBRELLA BASE WEIGHT',
      itemNo: 'ITEM-99901',
      makerRef: 'UMB-88123',
      supplier: 'DECK FURNISHINGS CO',
      usd: 1500,
    });

    const ds = assembleDataset({
      hub18Batches: [[cancelled, replacement, notRedone]],
      hub19Batches: [],
      amosRecords: {},
    });

    const res = computeCancelledAnalysis(
      ds.rows,
      [],
      { preset: 'all', from: '', to: '' },
      structure
    );
    expect(res.redone.length).toBe(1);
    expect(res.redone[0].po.po).toBe('PO-OLD-1');
    expect(res.redone[0].match?.rep.po).toBe('PO-NEW-2');
    expect(res.redone[0].certainty).toBe('hi');

    expect(res.notRedone.length).toBe(1);
    expect(res.notRedone[0].po.po).toBe('PO-OLD-3');
  });

  it('decodes 5-segment Oracle accounts and flags non-00000 Marine Ops locations', () => {
    const ok = decodeOracleAccount('1005.1213.00000.3033.631201', structure);
    expect(ok.orgCode).toBe('3033');
    expect(ok.naturalAccount).toBe('631201');
    expect(ok.bucket).toBe('Hotel Technical');
    expect(ok.locationWarning).toBe('');

    const badLoc = decodeOracleAccount('1005.1213.12345.3021.622101', structure);
    expect(badLoc.bucket).toBe('Marine');
    expect(badLoc.locationWarning).not.toBe('');
  });
});
