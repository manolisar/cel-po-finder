export interface CompanyInfo {
  name: string;
  currency: string;
  jde: string;
  component: string;
}

export interface OrgInfo {
  name: string;
  priorOrg: string;
  priorName: string;
  amos?: boolean;
}

export interface AccountInfo {
  desc: string;
  type: string;
  family: string;
  group: string;
  sub: string;
  top: string;
}

export interface StockClassInfo {
  old: string;
  oldDesc: string;
  code: string;
  cls: string;
  org: string;
  orgName: string;
  acct: string;
  acctDesc: string;
}

export interface AccountStructure {
  company: Record<string, CompanyInfo>;
  ships: Record<string, string>;
  brands: Record<string, string>;
  orgs: Record<string, OrgInfo>;
  accounts: Record<string, AccountInfo>;
  stockClass: StockClassInfo[];
}

export interface AccountStructureSource {
  kind: 'builtin' | 'file';
  name: string;
  modified: number;
  note?: string;
  counts: {
    accounts: number;
    orgs: number;
    amosOrgs?: number;
    companies: number;
    ships: number;
    stockClasses: number;
  };
}

export interface BuiltinAccountPayload {
  meta: {
    source: string;
    saved: number;
    note?: string;
  };
  counts: {
    accounts: number;
    orgs: number;
    amosOrgs: number;
    companies: number;
    ships: number;
    stockClasses: number;
  };
  structure: AccountStructure;
}

export interface DecodedAccount {
  raw: string;
  valid: boolean;
  companyCode: string;
  companyName: string;
  shipCode: string;
  shipName: string;
  locationCode: string;
  locationWarning: string;
  orgCode: string;
  orgName: string;
  naturalAccount: string;
  accountDesc: string;
  accountTop: string;
  accountGroup: string;
  accountSub: string;
  bucket: 'Hotel Technical' | 'Marine' | 'Refurbishment' | 'CapEx' | 'Other';
  finderView: string;
}
