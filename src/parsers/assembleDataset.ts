import type {
  AmosDiffItem,
  AmosRecord,
  AreaSummary,
  LineItem,
  OrgMixWarning,
  PoLogistics,
  PoRecord,
} from '../types/po';
import {
  amosKey,
  areaOfLine,
  bucketOfNatural,
  CLOSED_LINE_STATUSES,
  formatStatus,
  isFoodAccount,
  MARINE_FIVE_ORGS,
  MARINE_OPS_ORGS,
  naturalOfAccount,
  oraclePoKey,
  ORDER_AREA_KEYS,
  orgOfAccount,
  round2,
  shipFromAmos,
  statusGroup,
  strVal,
  todayIso,
} from './helpers';
import type { RawPoLine } from './hub18Parser';
import type { RawReqLine } from './hub19Parser';
import { amosStage, formatAmosStatus, oracleStage, STAGE_LABELS } from './amosParser';

const REQ_VOID_RE = /^(CANCELL?ED|WITHDRAWN|REJECTED|RETURNED|SPLIT)$/i;
const AMOS_CODE_RE = /(?<!\d)(\d{2})\s*(DD|[PUSDJCX])(?:\d{4}|\d{2})?(?=[=\-\s:@]|$)/i;

const DEPT_OWNERS: Record<string, string> = {
  '10': 'Deck / Safety',
  '11': 'Deck / Safety',
  '12': 'Deck / Navigation',
  '20': 'Staff Chief Engineer',
  '21': 'HVAC / Refrigeration',
  '22': 'Hotel Technical (AMM)',
  '30': 'Electrical',
  '31': 'Electrical',
  '40': 'Hotel Technical (AMM)',
  '50': 'Medical',
  '70': 'Electrical / ETO',
  '80': 'Casino / Slots',
  '90': 'Environmental Officer',
};

const SERVICE_PATTERNS: Array<[string, RegExp, boolean?]> = [
  [
    'Labour and attendance',
    /\b(LABOU?RS?|MAN ?HOURS?|MANHRS?|MAN ?DAYS?|MANPOWER|TECHNICIANS?|ATTENDANCE|SERVICE ENGINEERS?|FIELD SERVICE|SERVICE (?:VISIT|CALL)|SITE VISIT|RIDING (?:TEAM|CREW|SQUAD|TECHNICIANS?)|SUBCONTRACT(?:OR|ING)?|CONTRACTORS?|TEAMS?|SVC|UPON COMPLETION)\b/i,
  ],
  [
    'Repair, installation and service work',
    /\b(REPAIRS?|REPAIR(?:ING)? OF|WORKS?HOP REPAIR|OVERHAUL(?:ING)?|INSTALLATION|INSTALLING|UNINSTALL(?:ATION)?|COMMISSIONING|MODIFICATIONS?|SUPERVISION|VISIT|SERVIC(?:E|ES|ING))\b/i,
    true,
  ],
  [
    'Inspection and certification',
    /\b(INSPECTIONS?|INSPECT|SURVEYS?|CALIBRATIONS?|CALIBRATE|CERTIFICATION|RE ?CERTIFICATION|CERTIFY|LOAD TEST(?:ING)?|PRESSURE TEST(?:ING)?|TESTING SERVICE|THICKNESS GAUGING|AUDIT)\b/i,
    true,
  ],
  ['Training', /\b(TRAINING|COURSE)\b/i],
  ['Travel', /\b(TRAVEL(?:LING)?|AIR ?FARES?|FLIGHTS?|PER DIEMS?|LODGING|HOTEL STAY|VISA FEES?)\b/i],
  [
    'Freight and charges',
    /\b(FREIGHT|COURIER|DELIVERY (?:CHARGES?|COSTS?|FEES?)|SHIPPING|TRANSPORT(?:ATION)? (?:CHARGES?|COSTS?)|CUSTOMS (?:CLEARANCE|DUTY|DUTIES)|FORWARDING|PICK UP|PALLETS?)\b/i,
  ],
  ['Rental and hire', /\b(RENTAL|RENT|HIRE|LEASE|LEASING)\b/i],
  [
    'Service contract',
    /\b((?:SERVICE|MAINTENANCE|SUPPORT) (?:CONTRACT|AGREEMENT)|ANNUAL MAINTENANCE|SUBSCRIPTION|LICEN[CS]E FEE)\b/i,
  ],
  [
    'Cleaning and disposal',
    /\b(CLEANING SERVICES?|HULL CLEANING|DESCALING SERVICE|DISPOSAL|WASTE (?:LANDING|REMOVAL)|DEGASSING|FUMIGATION|PEST CONTROL)\b/i,
  ],
];

const SERVICE_KIT_RE =
  /\b(?:SERVICE|REPAIR|MAINTENANCE|INSTALLATION|OVERHAUL|MOUNTING|FITTING|INSPECTION) (?:KITS?|SETS?|PARTS?|TOOLS?|MANUALS?)\b/i;

function detectServices(title: string, items: LineItem[]): string[] {
  const tags = new Set<string>();
  const texts = [
    title,
    ...items.map((it) => `${it.d} ${it.lt}`),
  ];
  for (const raw of texts) {
    const t = raw.replace(SERVICE_KIT_RE, ' ');
    for (const [label, re, weak] of SERVICE_PATTERNS) {
      if (re.test(t)) {
        if (weak && !/services?/i.test(items.map((i) => i.lt).join(' ')) && !re.test(title)) {
          // still include when matched in description
        }
        tags.add(label);
      }
    }
  }
  if (items.some((it) => /services?/i.test(it.lt || ''))) {
    if (!tags.size) tags.add('Service line');
  }
  return [...tags];
}

function buildLogistics(lines: RawPoLine[]): PoLogistics | null {
  const lg: PoLogistics = {};
  const uniq = (k: keyof RawPoLine) =>
    [...new Set(lines.map((l) => strVal(l[k])).filter(Boolean))].join(', ');

  const shipTo = uniq('shipTo');
  if (shipTo) lg.shipTo = shipTo;
  const port = uniq('port');
  if (port) lg.port = port;
  const voyage = uniq('voyage');
  if (voyage) lg.voyage = voyage;
  const consol = uniq('consol');
  if (consol) lg.consol = consol;
  const invoice = uniq('invoice');
  if (invoice) lg.invoice = invoice;
  const approver = uniq('approver');
  if (approver) lg.approver = approver;
  const project = uniq('project');
  if (project) lg.project = project;
  const task = uniq('task');
  if (task) lg.task = task;

  const minDate = (k: keyof RawPoLine) =>
    lines
      .map((l) => strVal(l[k]))
      .filter(Boolean)
      .sort()[0] || '';
  const maxDate = (k: keyof RawPoLine) =>
    lines
      .map((l) => strVal(l[k]))
      .filter(Boolean)
      .sort()
      .pop() || '';

  const needBy = minDate('needBy');
  if (needBy) lg.needBy = needBy;
  const promised = minDate('promised');
  if (promised) lg.promised = promised;
  const latestDel = maxDate('latestDel');
  if (latestDel) lg.latestDel = latestDel;
  const received = maxDate('recDate');
  if (received) lg.received = received;
  const approval = minDate('approval');
  if (approval) lg.approval = approval;
  const ack = minDate('ack');
  if (ack) lg.ack = ack;

  const comments = [...new Set(lines.map((l) => strVal(l.comment)).filter(Boolean))];
  if (comments.length) lg.comments = comments;

  return Object.keys(lg).length ? lg : null;
}

function buildPoFromLines(poNo: string, lines: RawPoLine[]): PoRecord {
  lines.sort((a, b) => a.line - b.line);
  const first = lines[0];
  const pick = (k: keyof RawPoLine): string => {
    for (const l of lines) {
      const v = strVal(l[k]);
      if (v) return v;
    }
    return '';
  };

  const poVoid = statusGroup(first.status) === 'void';
  const accts: Record<string, [number, number]> = {};
  const items: LineItem[] = [];
  let voidLines = 0;

  for (const l of lines) {
    if (isFoodAccount(l.account)) continue;
    const isLineVoid = poVoid || statusGroup(l.lineStatus) === 'void';
    if (!accts[l.account]) accts[l.account] = [0, 0];
    accts[l.account][isLineVoid ? 1 : 0] += l.usd;
    if (isLineVoid) voidLines++;
    items.push({
      n: l.line,
      st: l.lineStatus || l.status,
      d: l.item,
      no: l.itemNo,
      mk: l.makerRef,
      q: l.qty,
      rq: l.recQty,
      ru: l.recUsd,
      pj: l.project === undefined ? undefined : l.project || 0,
      u: l.uom,
      up: l.unitPrice,
      cur: l.currency,
      amt: l.amount,
      usd: round2(l.usd),
      a: l.account,
      du: l.eta || l.needBy || '',
      rd: l.recDate || '',
      nb: l.needBy || '',
      et: l.eta || '',
      c: l.cat || '',
      lt: l.lineType || '',
      pr: l.promised || '',
      ld: l.latestDel || '',
      cm: l.comment || '',
    });
  }

  for (const k of Object.keys(accts)) {
    accts[k] = [round2(accts[k][0]), round2(accts[k][1])];
  }

  const dates = lines.map((l) => l.date).filter(Boolean).sort();
  const etas = lines.map((l) => l.eta || l.needBy).filter(Boolean).sort();
  const seen =
    lines
      .flatMap((l) => [l.date, l.recDate])
      .filter(Boolean)
      .sort()
      .pop() || '';
  const vessel = pick('vessel') || shipFromAmos(pick('amos'));
  const date = dates[0] || '';

  return {
    key: `${vessel}|${poNo}`,
    vessel,
    po: poNo,
    amos: pick('amos'),
    amk: '',
    am: null,
    amosStatus: '',
    amosCost: '',
    amosCurrency: '',
    amosOnly: false,
    amosOld: false,
    isReq: false,
    neg: '',
    req: [...new Set(lines.map((l) => l.req).filter(Boolean))].join(', '),
    reqStatus: '',
    title: pick('title') || pick('desc') || first.item,
    desc: pick('desc') || first.item,
    supplier: pick('supplier'),
    buyer: pick('buyer'),
    requester: pick('requester'),
    priority: pick('priority'),
    status: first.status,
    date,
    month: date ? date.slice(0, 7) : 'none',
    eta: etas[0] || '',
    lines: items.length,
    voidLines,
    accts,
    items,
    seen: seen || date,
    lg: buildLogistics(lines),
    live: 0,
    void: 0,
    isVoid: false,
    group: 'open',
    area: {},
    orgMix: [],
    hotelCodes: [],
    hotelLive: 0,
    hotelVoid: 0,
    inHotel: false,
    coding: 'none',
    late: {},
    lateAny: null,
    service: [],
    owner: 'No AMOS title code',
    dept: '',
    pms: '',
    xCoded: false,
    amosDiff: [],
    replacedByKeys: [],
    replacesKeys: [],
    search: '',
    itemText: '',
  };
}

function enrichPo(
  po: PoRecord,
  amosMap: Map<string, AmosRecord>,
  oracleAmosIdx: Map<string, AmosRecord>,
  today: string
): void {
  po.amk = amosKey(po.amos);
  po.am =
    amosMap.get(po.amk) ||
    (po.isReq || po.amosOnly ? null : oracleAmosIdx.get(oraclePoKey(po.po))) ||
    null;
  po.amosStatus = formatAmosStatus(po.am);
  po.amosCost = po.am && po.am.cost != null ? po.am.cost : '';
  po.amosCurrency = po.am?.currency || '';

  const acctKeys = Object.keys(po.accts);
  const nonEmptyAccts = acctKeys.filter(Boolean);
  po.key = `${po.vessel}|${po.po}`;
  po.live = 0;
  po.void = 0;

  const area: Record<string, AreaSummary> = {};
  for (const k of [...ORDER_AREA_KEYS, 'hotel', 'marine', 'refurb', 'omar']) {
    area[k] = { codes: [], live: 0, void: 0 };
  }

  const capProjectAccts = new Set(
    po.items.filter((it) => Boolean(it.pj)).map((it) => String(it.a || ''))
  );

  for (const acct of acctKeys) {
    const [liveAmt, voidAmt] = po.accts[acct];
    po.live += liveAmt;
    po.void += voidAmt;
    if (!acct) continue;

    const nat = naturalOfAccount(acct);
    const hasPj = capProjectAccts.has(acct);
    const bucket = bucketOfNatural(nat);
    const primary = areaOfLine(acct, hasPj);
    const targets: string[] = [];
    if (bucket) targets.push(bucket);
    if (primary) targets.push(primary);
    if (
      primary &&
      ['o3017', 'o3021', 'o3031', 'o3036', 'o3213'].includes(primary)
    ) {
      targets.push('omar');
    }
    for (const t of targets) {
      area[t].codes.push(acct);
      area[t].live += liveAmt;
      area[t].void += voidAmt;
    }
  }

  po.live = round2(po.live);
  po.void = round2(po.void);
  for (const k of Object.keys(area)) {
    area[k].live = round2(area[k].live);
    area[k].void = round2(area[k].void);
  }
  po.area = area;

  // Org mix warnings
  const orgMix: OrgMixWarning[] = [];
  for (const acct of nonEmptyAccts) {
    const usd = po.accts[acct][0];
    if (!usd || area.capital.codes.includes(acct)) continue;
    const parts = acct.split('.');
    const org = orgOfAccount(acct);
    const nat = naturalOfAccount(acct);
    const loc = (parts[2] || '').trim();
    const b = bucketOfNatural(nat);
    if ((MARINE_FIVE_ORGS as readonly string[]).includes(org) && (b === 'hotel' || b === 'refurb')) {
      orgMix.push({
        acct,
        org,
        nat,
        loc,
        usd,
        why: `${b === 'refurb' ? 'Refurbishment' : 'Hotel Technical'} account booked to a Marine org`,
      });
    }
    if (org === '3033' && b === 'marine') {
      orgMix.push({
        acct,
        org,
        nat,
        loc,
        usd,
        why: 'Marine account booked to 3033 Hotel Technical',
      });
    }
    if (!(MARINE_OPS_ORGS as readonly string[]).includes(org) && /^62[1-5]|^63[12]/.test(nat)) {
      orgMix.push({
        acct,
        org,
        nat,
        loc,
        usd,
        why: 'Technical account on an org outside Marine Operations (likely input error)',
      });
    }
    if ((MARINE_OPS_ORGS as readonly string[]).includes(org) && loc && loc !== '00000') {
      orgMix.push({
        acct,
        org,
        nat,
        loc,
        usd,
        why: 'Location not 00000 (likely input error)',
      });
    }
  }
  po.orgMix = orgMix;

  po.hotelCodes = area.hotel.codes;
  po.hotelLive = area.hotel.live;
  po.hotelVoid = area.hotel.void;
  po.inHotel = po.hotelCodes.length > 0;
  po.isVoid = statusGroup(po.status) === 'void' || (po.live === 0 && po.void !== 0);
  const stGrp = statusGroup(po.status);
  po.group = po.isVoid ? 'void' : stGrp === 'closed' ? 'closed' : 'open';

  if (!nonEmptyAccts.length) po.coding = 'none';
  else if (nonEmptyAccts.some((a) => !naturalOfAccount(a))) po.coding = 'unknown';
  else if (po.hotelCodes.length === nonEmptyAccts.length) po.coding = 'in';
  else if (po.hotelCodes.length === 0) po.coding = 'out';
  else po.coding = 'mixed';

  // Owner / AMOS title code
  const titleCode = AMOS_CODE_RE.exec(po.title || '') || AMOS_CODE_RE.exec(po.desc || '');
  if (titleCode) {
    po.dept = titleCode[1];
    po.pms = titleCode[2].toUpperCase();
    po.owner = DEPT_OWNERS[po.dept] || `Dept ${po.dept}`;
    po.xCoded = po.pms === 'X';
  } else {
    po.dept = '';
    po.pms = '';
    po.owner = 'No AMOS title code';
    po.xCoded = false;
  }

  // Services detection
  po.service = detectServices(po.title, po.items);

  // Past-due calculation
  po.late = {};
  po.lateAny = null;
  if (!po.isVoid && statusGroup(po.status) === 'open') {
    const lateBuckets: Record<string, { due: string; nats: Set<string> }> = {};
    let anyDue = '';
    const anyNats = new Set<string>();
    const todayMs = Date.parse(today);

    for (const it of po.items) {
      const due = it.du || po.eta;
      if (!due || due >= today) continue;
      const stUpper = strVal(it.st).toUpperCase();
      if (statusGroup(stUpper) === 'void' || CLOSED_LINE_STATUSES.has(stUpper)) continue;

      const qtyRem =
        it.q == null || it.q <= 0
          ? (it.rq || 0) > 0
            ? 0
            : 1
          : Math.max(0, (it.q - (it.rq || 0)) / it.q);
      const usdRem =
        (it.q == null || it.q <= 0 || /Services/i.test(it.lt || '')) &&
        it.usd > 0 &&
        it.ru != null
          ? Math.max(0, (it.usd - it.ru) / it.usd)
          : 1;
      if (Math.min(qtyRem, usdRem) <= 0.01) continue;

      const nat = naturalOfAccount(it.a);
      const primary = areaOfLine(it.a, Boolean(it.pj));
      const targets = new Set<string>();
      if (primary) targets.add(primary);
      const b = bucketOfNatural(nat);
      if (b) targets.add(b);
      if (primary && ['o3017', 'o3021', 'o3031', 'o3036', 'o3213'].includes(primary)) {
        targets.add('omar');
      }

      if (!anyDue || due < anyDue) anyDue = due;
      if (nat) anyNats.add(nat);

      for (const t of targets) {
        if (!lateBuckets[t]) lateBuckets[t] = { due, nats: new Set() };
        if (due < lateBuckets[t].due) lateBuckets[t].due = due;
        if (nat) lateBuckets[t].nats.add(nat);
      }
    }

    const daysSince = (iso: string) =>
      Math.max(1, Math.round((todayMs - Date.parse(iso)) / 864e5));

    if (anyDue) {
      po.lateAny = { due: anyDue, days: daysSince(anyDue), nats: [...anyNats] };
    }
    for (const [k, v] of Object.entries(lateBuckets)) {
      po.late[k] = { due: v.due, days: daysSince(v.due), nats: [...v.nats] };
    }
  }

  // Search blobs
  po.itemText = po.items
    .map((it) => `${it.d} ${it.no} ${it.mk} ${it.c} ${it.a}`.toLowerCase())
    .join(' | ');
  po.search = [
    po.po,
    po.amos,
    po.req,
    po.neg,
    po.vessel,
    po.title,
    po.desc,
    po.supplier,
    po.buyer,
    po.requester,
    po.status,
    po.amosStatus,
    po.lg?.project || '',
    po.lg?.approver || '',
    po.lg?.invoice || '',
    po.lg?.port || '',
    Object.keys(po.accts).join(' '),
  ]
    .join(' ')
    .toLowerCase();
}

export interface AssembleInput {
  hub18Batches: RawPoLine[][];
  hub19Batches: Array<{ reqLines: RawReqLine[]; reqStatuses: Record<string, string> }>;
  amosRecords: Record<string, AmosRecord>;
}

export interface AssembledDataset {
  rows: PoRecord[];
  ships: string[];
  foodDropped: { pos: number; lines: number; usd: number };
  amosOnlyFrom: string;
}

export function assembleDataset(input: AssembleInput): AssembledDataset {
  const today = todayIso();
  const foodDropped = { pos: 0, lines: 0, usd: 0 };

  // 1. Merge HUB-1018 lines oldest-first (newer files supersede older lines on same PO+line)
  const lineMap = new Map<string, RawPoLine>();
  for (const batch of input.hub18Batches) {
    for (const line of batch) {
      if (isFoodAccount(line.account)) {
        foodDropped.lines++;
        foodDropped.usd += line.usd;
        continue;
      }
      const key = `${line.po}|${line.line}`;
      lineMap.set(key, line);
    }
  }

  // Group HUB-1018 lines by PO
  const poGroups = new Map<string, RawPoLine[]>();
  for (const line of lineMap.values()) {
    let arr = poGroups.get(line.po);
    if (!arr) {
      arr = [];
      poGroups.set(line.po, arr);
    }
    arr.push(line);
  }

  // Merge HUB-1019 req statuses & lines oldest-first
  const reqStatusMap = new Map<string, string>();
  const reqLineMap = new Map<string, RawReqLine>();
  for (const batch of input.hub19Batches) {
    for (const [k, v] of Object.entries(batch.reqStatuses)) {
      reqStatusMap.set(k, v);
    }
    for (const rl of batch.reqLines) {
      if (isFoodAccount(rl.account)) {
        foodDropped.lines++;
        foodDropped.usd += rl.usd;
        continue;
      }
      reqLineMap.set(`${rl.req}|${rl.line}`, rl);
    }
  }

  // AMOS lookup maps
  const amosMap = new Map<string, AmosRecord>(Object.entries(input.amosRecords));
  const oracleAmosIdx = new Map<string, AmosRecord>();
  for (const am of amosMap.values()) {
    if (am.oracle) {
      oracleAmosIdx.set(oraclePoKey(am.oracle), am);
    }
  }

  // 2. Build HUB-1018 POs
  const rows: PoRecord[] = [];
  for (const [poNo, lines] of poGroups) {
    const po = buildPoFromLines(poNo, lines);
    if (!Object.keys(po.accts).length && !po.items.length) {
      foodDropped.pos++;
      continue;
    }
    const reqSt = po.req
      .split(', ')
      .filter(Boolean)
      .map((r) => reqStatusMap.get(r))
      .find(Boolean);
    if (reqSt) po.reqStatus = reqSt;
    enrichPo(po, amosMap, oracleAmosIdx, today);
    rows.push(po);
  }

  // 3. Add open HUB-1019 Requisitions not yet converted to a loaded PO
  const seenReqs = new Set<string>();
  const seenPos = new Set<string>();
  const seenLiveAmos = new Set<string>();
  for (const r of rows) {
    r.req
      .split(/,\s*/)
      .filter(Boolean)
      .forEach((rq) => seenReqs.add(rq.toUpperCase()));
    seenPos.add(oraclePoKey(r.po));
    if (r.amos && !r.isVoid) seenLiveAmos.add(oraclePoKey(r.amos));
  }

  const reqGroups = new Map<string, RawReqLine[]>();
  for (const rl of reqLineMap.values()) {
    let arr = reqGroups.get(rl.req);
    if (!arr) {
      arr = [];
      reqGroups.set(rl.req, arr);
    }
    arr.push(rl);
  }

  for (const [reqNo, rlList] of reqGroups) {
    if (seenReqs.has(reqNo.toUpperCase())) continue;
    if (rlList.some((l) => l.poNo && seenPos.has(oraclePoKey(l.poNo)))) continue;
    if (rlList[0].amos && seenLiveAmos.has(oraclePoKey(rlList[0].amos))) continue;

    const st = (reqStatusMap.get(reqNo) || rlList[0].status || '').toUpperCase();
    if (REQ_VOID_RE.test(st) || rlList.every((l) => REQ_VOID_RE.test(l.lineStatus || ''))) continue;
    if (rlList.some((l) => Boolean(l.poNo))) continue;

    const activeLines = rlList.filter((l) => !REQ_VOID_RE.test(l.lineStatus || ''));
    const neg = [...new Set(rlList.map((l) => l.neg).filter(Boolean))].join(', ');
    const displayStatus = neg ? 'IN NEGOTIATION' : `REQUISITION ${st || 'OPEN'}`;

    const rawLines: RawPoLine[] = activeLines.map((l) => ({
      po: reqNo,
      line: l.line,
      status: displayStatus,
      lineStatus: neg ? 'IN NEGOTIATION' : l.lineStatus || st,
      usd: l.usd,
      account: l.account,
      vessel: l.vessel,
      amos: l.amos,
      req: reqNo,
      title: l.title,
      desc: l.desc,
      item: l.item,
      supplier: l.supplier,
      buyer: l.buyer,
      requester: l.requester,
      priority: l.priority,
      date: l.date,
      eta: l.eta,
      needBy: l.needBy,
      recDate: '',
      promised: '',
      latestDel: '',
      approval: l.approval,
      approver: '',
      project: l.project,
      task: '',
      ack: '',
      shipTo: '',
      port: '',
      voyage: '',
      consol: '',
      invoice: '',
      comment: '',
      itemNo: l.itemNo,
      makerRef: l.makerRef,
      cat: l.cat,
      lineType: '',
      qty: l.qty,
      recQty: null,
      recUsd: null,
      uom: l.uom,
      unitPrice: l.unitPrice,
      amount: l.amount,
      currency: l.currency,
    }));

    const po = buildPoFromLines(reqNo, rawLines);
    if (!Object.keys(po.accts).length && !po.items.length) {
      foodDropped.pos++;
      continue;
    }
    po.isReq = true;
    po.neg = neg;
    po.reqStatus = st;
    enrichPo(po, amosMap, oracleAmosIdx, today);
    rows.push(po);
  }

  // 4. Add AMOS-only orders missing from Oracle
  let amosOnlyFrom = '';
  if (amosMap.size && rows.length) {
    const matchedAmos = new Set<string>();
    const loadedPoKeys = new Set<string>();
    const loadedShips = new Set<string>();
    let earliestDate = '';

    for (const r of rows) {
      if (r.amos) matchedAmos.add(amosKey(r.amos));
      if (r.am) matchedAmos.add(amosKey(r.am.number));
      if (r.po) loadedPoKeys.add(oraclePoKey(r.po));
      if (r.vessel) loadedShips.add(r.vessel);
      if (r.date && (!earliestDate || r.date < earliestDate)) earliestDate = r.date;
    }
    for (const rl of reqLineMap.values()) {
      if (rl.amos) matchedAmos.add(amosKey(rl.amos));
    }
    amosOnlyFrom = earliestDate;

    for (const [k, am] of amosMap) {
      if (matchedAmos.has(k)) continue;
      if (amosStage(am.status) === 'x') continue;
      if (am.oracle && loadedPoKeys.has(oraclePoKey(am.oracle))) continue;

      const vessel = shipFromAmos(am.number);
      if (loadedShips.size && (!vessel || !loadedShips.has(vessel))) continue;

      const isOld = Boolean(earliestDate && (!am.created || am.created < earliestDate));
      if (isOld && amosStage(am.status) === 5) continue;

      const usdCost =
        am.cost != null && (!am.currency || am.currency.toUpperCase() === 'USD') ? am.cost : 0;

      const rawLine: RawPoLine = {
        po: am.number,
        line: 1,
        status: 'NOT IN ORACLE',
        lineStatus: 'NOT IN ORACLE',
        usd: usdCost,
        account: '',
        vessel,
        amos: am.number,
        req: '',
        title: am.title,
        desc: '',
        item: am.title,
        supplier: am.vendor,
        buyer: '',
        requester: '',
        priority: am.priority || '',
        date: am.created,
        eta: am.eta,
        needBy: am.latestDel || '',
        recDate: am.received,
        promised: '',
        latestDel: am.latestDel || '',
        approval: am.approved,
        approver: '',
        project: am.project || undefined,
        task: '',
        ack: '',
        shipTo: '',
        port: '',
        voyage: '',
        consol: '',
        invoice: '',
        comment: '',
        itemNo: '',
        makerRef: '',
        cat: '',
        lineType: '',
        qty: null,
        recQty: null,
        recUsd: null,
        uom: '',
        unitPrice: null,
        amount: am.cost,
        currency: am.currency || '',
      };

      const po = buildPoFromLines(am.number, [rawLine]);
      po.amosOnly = true;
      po.amosOld = isOld;
      enrichPo(po, amosMap, oracleAmosIdx, today);
      rows.push(po);
    }
  }

  // 5. Link same-AMOS replacement chains
  const byAmos = new Map<string, PoRecord[]>();
  for (const r of rows) {
    if (!r.amos || !/^\d{6,}[A-Z]{2,5}/i.test(r.amos)) continue;
    const k = `${r.vessel}|${r.amos.toUpperCase()}`;
    let arr = byAmos.get(k);
    if (!arr) {
      arr = [];
      byAmos.set(k, arr);
    }
    arr.push(r);
  }
  for (const list of byAmos.values()) {
    if (list.length < 2) continue;
    for (const r of list) {
      const others = list.filter((x) => x !== r);
      if (r.isVoid) {
        r.replacedByKeys = others.filter((x) => !x.isVoid).map((x) => x.key);
      } else {
        r.replacesKeys = others.filter((x) => x.isVoid).map((x) => x.key);
      }
    }
  }

  // 6. Compute AMOS vs Oracle status discrepancies
  if (amosMap.size) {
    for (const r of rows) {
      const diffs: AmosDiffItem[] = [];
      if (!r.am || r.amosOnly) {
        r.amosDiff = diffs;
        continue;
      }
      const stA = amosStage(r.am.status);
      const stO = oracleStage(r);
      r.amosStageA = stA;
      r.amosStageO = stO;

      const amClean = r.am.status.replace(/^z(?=[A-Z])/, '').trim();
      const orClean = formatStatus(r.status).toLowerCase();

      if (stA !== '?' && stA !== '' && stA !== stO) {
        if (stA === 'x') {
          diffs.push({
            kind: 'cancel',
            text: `Cancelled in AMOS (${amClean}), ${orClean} in Oracle`,
          });
        } else if (stO === 'x') {
          if (!r.replacedByKeys.length) {
            diffs.push({
              kind: 'cancel',
              text: `${formatStatus(r.status)} in Oracle, AMOS still ${amClean}`,
            });
          }
        } else if (typeof stA === 'number' && typeof stO === 'number') {
          if (stO > stA) {
            diffs.push({
              kind: 'amos',
              text: `AMOS behind: ${STAGE_LABELS[stO]} in Oracle, ${amClean} in AMOS`,
            });
          } else if (stA > stO) {
            diffs.push({
              kind: 'oracle',
              text: `Oracle behind: ${amClean} in AMOS, ${STAGE_LABELS[stO]} in Oracle`,
            });
          }
        }
      }
      r.amosDiff = diffs;
    }
  }

  const ships = [...new Set(rows.map((r) => r.vessel).filter(Boolean))].sort();
  return { rows, ships, foodDropped, amosOnlyFrom };
}
