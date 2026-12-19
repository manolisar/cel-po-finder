export type OrgCode = '3017' | '3021' | '3031' | '3033' | '3036' | '3213';

export type OrderAreaKey =
  | 'o3017'
  | 'o3021'
  | 'o3031'
  | 'o3033'
  | 'o3036'
  | 'o3213'
  | 'o90'
  | 'capital'
  | 'others';

export type ToolAreaKey = 'gmo' | 'acheck' | 'cancelled' | 'structure';

export type NavAreaKey = OrderAreaKey | ToolAreaKey;

export type WorkspaceSubTab = 'orders' | 'dashboard' | 'ledger' | 'capex';

export type PoSubFilter =
  | 'main'
  | 'late'
  | 'services'
  | 'amoscheck'
  | 'amosmissing'
  | 'void';

export type RowDensity = 'comfortable' | 'compact';

export interface LineItem {
  n: number;
  st: string;
  d: string;
  no: string;
  mk: string;
  q: number | null;
  rq: number | null;
  ru: number | null;
  pj?: string | 0;
  u: string;
  up: number | null;
  cur: string;
  amt: number | null;
  usd: number;
  a: string;
  du: string;
  rd: string;
  nb: string;
  et: string;
  c: string;
  lt: string;
  pr: string;
  ld: string;
  cm: string;
}

export interface PoLogistics {
  shipTo?: string;
  port?: string;
  voyage?: string;
  consol?: string;
  invoice?: string;
  approver?: string;
  project?: string;
  task?: string;
  needBy?: string;
  promised?: string;
  latestDel?: string;
  received?: string;
  approval?: string;
  ack?: string;
  comments?: string[];
}

export interface AmosRecord {
  number: string;
  oracle: string;
  title: string;
  vendor: string;
  formType: string;
  status: string;
  latestDel: string;
  created: string;
  approved: string;
  ordered: string;
  confirmed: string;
  received: string;
  eta: string;
  priority: string;
  stockClass: string;
  project: string;
  projectTitle: string;
  serviceOrder: string;
  origin: string;
  estAdd: number | null;
  attachments: string;
  delAddress: string;
  cost: number | null;
  currency: string;
  acct: string;
  dept: string;
}

export interface AreaSummary {
  codes: string[];
  live: number;
  void: number;
}

export interface LateInfo {
  due: string;
  days: number;
  nats: string[];
}

export interface OrgMixWarning {
  acct: string;
  org: string;
  nat: string;
  loc: string;
  usd: number;
  why: string;
}

export interface AmosDiffItem {
  kind: 'cancel' | 'amos' | 'oracle' | 'cost';
  text: string;
}

export interface PoRecord {
  key: string;
  vessel: string;
  po: string;
  amos: string;
  amk: string;
  am: AmosRecord | null;
  amosStatus: string;
  amosCost: number | '';
  amosCurrency: string;
  amosOnly: boolean;
  amosOld: boolean;
  isReq: boolean;
  neg: string;
  req: string;
  reqStatus: string;
  title: string;
  desc: string;
  supplier: string;
  buyer: string;
  requester: string;
  priority: string;
  status: string;
  date: string;
  month: string;
  eta: string;
  lines: number;
  voidLines: number;
  accts: Record<string, [number, number]>;
  items: LineItem[];
  seen: string;
  lg: PoLogistics | null;
  live: number;
  void: number;
  isVoid: boolean;
  group: 'open' | 'closed' | 'void';
  area: Record<string, AreaSummary>;
  orgMix: OrgMixWarning[];
  hotelCodes: string[];
  hotelLive: number;
  hotelVoid: number;
  inHotel: boolean;
  coding: 'in' | 'out' | 'mixed' | 'unknown' | 'none';
  late: Record<string, LateInfo>;
  lateAny: LateInfo | null;
  service: string[];
  owner: string;
  dept: string;
  pms: string;
  xCoded: boolean;
  amosDiff: AmosDiffItem[];
  amosStageA?: number | 'x' | '?' | '';
  amosStageO?: number | 'x' | '';
  replacedByKeys: string[];
  replacesKeys: string[];
  search: string;
  itemText: string;
}

export interface DataSourceInfo {
  name: string;
  kind: 'hub18' | 'hub19' | 'amos' | 'accounts' | 'unknown';
  modified: number;
  rows: number;
  warnings: string[];
  truncated?: boolean;
}

export interface DateRange {
  preset: 'all' | 'ytd' | '6m' | '3m' | 'custom';
  from: string;
  to: string;
}

export interface ReviewVerdict {
  verdict: 'miscoded' | 'ok' | 'later' | '';
  targetAccount: string;
  note: string;
  updatedAt: number;
}

export interface SortSpec {
  key: 'date' | 'po' | 'amos' | 'ship' | 'title' | 'supplier' | 'account' | 'status' | 'amount' | 'eta' | 'promised' | 'due' | 'project' | 'approver';
  dir: 1 | -1;
}

export interface DrillFilter {
  label: string;
  crossOrg?: boolean;
  poKeys?: string[];
  month?: string;
  supplier?: string;
  buyer?: string;
  requester?: string;
  approver?: string;
  project?: string;
  account?: string;
  stage?: string;
}
