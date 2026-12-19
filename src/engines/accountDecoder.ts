import type { AccountStructure, DecodedAccount } from '../types/account';
import type { DateRange, PoRecord } from '../types/po';
import {
  areaOfLine,
  bucketOfNatural,
  MARINE_OPS_ORGS,
  naturalOfAccount,
  orgOfAccount,
  round2,
  statusGroup,
} from '../parsers/helpers';
import { isInGlobalScope } from './searchFilter';

export function decodeOracleAccount(
  raw: string,
  structure: AccountStructure
): DecodedAccount {
  const trimmed = raw.trim();
  const parts = trimmed.split('.').map((p) => p.trim());
  const valid = parts.length >= 5;

  const companyCode = parts[0] || '';
  const shipCode = parts[1] || '';
  const locationCode = parts[2] || '';
  const orgCode = parts[3] || '';
  const naturalAccount = parts[4] || (/^\d{6}$/.test(trimmed) ? trimmed : '');

  const companyName = structure.company[companyCode]?.name || '';
  const shipName = structure.ships[shipCode] || structure.brands[shipCode] || '';
  const orgName = structure.orgs[orgCode]?.name || '';
  const acctInfo = structure.accounts[naturalAccount];

  let locationWarning = '';
  if (
    (MARINE_OPS_ORGS as readonly string[]).includes(orgCode) &&
    locationCode &&
    locationCode !== '00000'
  ) {
    locationWarning = 'Marine Operations lines are normally coded to location 00000';
  }

  let bucket: DecodedAccount['bucket'] = 'Other';
  if (/^16/.test(naturalAccount)) {
    bucket = 'CapEx';
  } else {
    const b = bucketOfNatural(naturalAccount);
    if (b === 'hotel') bucket = 'Hotel Technical';
    else if (b === 'marine') bucket = 'Marine';
    else if (b === 'refurb') bucket = 'Refurbishment';
  }

  const viewKey = areaOfLine(trimmed, false);
  const finderView =
    viewKey === 'o90'
      ? '90 Environmental Offloads'
      : viewKey === 'capital'
      ? 'CapEx'
      : viewKey === 'others'
      ? 'Others'
      : viewKey
      ? `${viewKey.slice(1)} ${structure.orgs[viewKey.slice(1)]?.name || ''}`.trim()
      : 'Unmapped';

  return {
    raw: trimmed,
    valid: valid || /^\d{6}$/.test(trimmed),
    companyCode,
    companyName,
    shipCode,
    shipName,
    locationCode,
    locationWarning,
    orgCode,
    orgName,
    naturalAccount,
    accountDesc: acctInfo?.desc || '',
    accountTop: acctInfo?.top || '',
    accountGroup: acctInfo?.group || '',
    accountSub: acctInfo?.sub || '',
    bucket,
    finderView,
  };
}

export interface StructureSpendSummary {
  byBucket: Array<{ label: string; usd: number; pos: number }>;
  byTopGroup: Array<{ label: string; usd: number; pos: number }>;
  byFinderView: Array<{ label: string; usd: number; pos: number }>;
  byRefurbType: Array<{ label: string; usd: number; pos: number }>;
  byAccountUsd: Record<string, { usd: number; pos: number }>;
}

export function computeStructureRollups(
  allRows: PoRecord[],
  ships: string[],
  range: DateRange,
  structure: AccountStructure
): StructureSpendSummary {
  const bucketMap = new Map<string, { usd: number; pos: Set<string> }>();
  const topMap = new Map<string, { usd: number; pos: Set<string> }>();
  const viewMap = new Map<string, { usd: number; pos: Set<string> }>();
  const rfMap = new Map<string, { usd: number; pos: Set<string> }>();
  const acctMap = new Map<string, { usd: number; pos: Set<string> }>();

  const bump = (m: Map<string, { usd: number; pos: Set<string> }>, key: string, v: number, po: string) => {
    let e = m.get(key);
    if (!e) {
      e = { usd: 0, pos: new Set() };
      m.set(key, e);
    }
    e.usd += v;
    e.pos.add(po);
  };

  for (const r of allRows) {
    if (r.amosOnly || r.isVoid) continue;
    if (!isInGlobalScope(r, ships, range)) continue;

    for (const it of r.items) {
      if (statusGroup(it.st) === 'void') continue;
      const nat = naturalOfAccount(it.a);
      const org = orgOfAccount(it.a);
      if (!nat) continue;
      const v = it.usd || 0;

      bump(acctMap, nat, v, r.key);

      const isCap = (MARINE_OPS_ORGS as readonly string[]).includes(org) && (/^16/.test(nat) || Boolean(it.pj));
      const b = isCap
        ? 'CapEx'
        : bucketOfNatural(nat) === 'hotel'
        ? 'Hotel Technical'
        : bucketOfNatural(nat) === 'marine'
        ? 'Marine'
        : bucketOfNatural(nat) === 'refurb'
        ? 'Refurbishment'
        : 'Other';
      bump(bucketMap, b, v, r.key);

      const info = structure.accounts[nat];
      bump(topMap, info?.top || info?.family || 'Unmapped / Capital', v, r.key);

      const vw = areaOfLine(it.a, Boolean(it.pj));
      const viewLabel =
        vw === 'capital'
          ? 'CapEx'
          : vw === 'others'
          ? 'Others'
          : vw
          ? `${vw.slice(1)} ${structure.orgs[vw.slice(1)]?.name || ''}`.trim()
          : 'Unmapped';
      bump(viewMap, viewLabel, v, r.key);

      if (bucketOfNatural(nat) === 'refurb') {
        const rfType = (info?.desc || nat).split(' - ')[0];
        bump(rfMap, rfType, v, r.key);
      }
    }
  }

  const toList = (m: Map<string, { usd: number; pos: Set<string> }>) =>
    [...m.entries()]
      .map(([label, e]) => ({ label, usd: round2(e.usd), pos: e.pos.size }))
      .sort((a, b) => b.usd - a.usd);

  const byAccountUsd: Record<string, { usd: number; pos: number }> = {};
  for (const [k, v] of acctMap) {
    byAccountUsd[k] = { usd: round2(v.usd), pos: v.pos.size };
  }

  return {
    byBucket: toList(bucketMap),
    byTopGroup: toList(topMap),
    byFinderView: toList(viewMap),
    byRefurbType: toList(rfMap),
    byAccountUsd,
  };
}
