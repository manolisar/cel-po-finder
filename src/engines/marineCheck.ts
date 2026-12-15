import type { AccountStructure } from '../types/account';
import type { DateRange, PoRecord } from '../types/po';
import {
  accountDescription,
  isHotelNatural,
  isMarineNatural,
  naturalOfAccount,
  statusGroup,
} from '../parsers/helpers';
import { isInGlobalScope } from './searchFilter';
// @ts-expect-error Verbatim JS module extracted from CEL_PO_Finder v3.11
import { MarineCheck } from './marineCheckCore.js';

export type AccountCheckLevel =
  | 'high'
  | 'medium'
  | 'hotelops'
  | 'nontgs'
  | 'other'
  | 'refurb'
  | 'orgmix';

export interface MarineCheckResult {
  level: string;
  rule: string;
  to: string;
  toName: string;
  toText?: string;
  why: string[];
  used: string[];
  tags: string[];
  tgs: boolean;
}

export interface AccountCheckItem {
  po: PoRecord;
  level: AccountCheckLevel;
  levelLabel: string;
  rule: string;
  suggestedAccount: string;
  suggestedName: string;
  reasons: string[];
  chargedNats: string[];
  usd: number;
}

export interface AccountCheckSummary {
  items: AccountCheckItem[];
  counts: {
    total: number;
    high: number;
    medium: number;
    hotelops: number;
    nontgs: number;
    other: number;
    orgmix: number;
    totalUsd: number;
  };
}

const LEVEL_LABELS: Record<AccountCheckLevel, string> = {
  high: 'Likely Marine (High)',
  medium: 'Likely Marine (Medium)',
  hotelops: 'Hotel Ops (X-coded)',
  nontgs: 'Non-TGSC',
  refurb: 'Refurbishment',
  other: 'Wrong Hotel Account',
  orgmix: 'Org / Location Mismatch',
};

const LEVEL_ORDER: Record<AccountCheckLevel, number> = {
  high: 1,
  medium: 2,
  hotelops: 3,
  orgmix: 4,
  refurb: 5,
  other: 6,
  nontgs: 7,
};

function toMcPo(po: PoRecord) {
  return {
    key: po.key,
    title: po.title,
    desc: po.desc,
    supplier: po.supplier,
    requester: po.requester,
    lines: po.items.map((it) => ({
      n: it.n,
      d: it.d,
      mk: it.mk,
      no: it.no,
      cat: it.c,
      nat: naturalOfAccount(it.a),
      usd: it.usd,
      void: statusGroup(it.st) === 'void',
    })),
  };
}

export function runAccountCheck(
  allRows: PoRecord[],
  ships: string[],
  range: DateRange,
  structure: AccountStructure
): AccountCheckSummary {
  // Build cross-PO part-number index across ALL loaded POs
  const mcPos = allRows.filter((r) => !r.amosOnly && !r.isVoid).map(toMcPo);
  const parts = MarineCheck.buildPartIndex(mcPos, isMarineNatural, isHotelNatural);
  const opts = {
    style: 'cel',
    isHotelNat: isHotelNatural,
    isMarineNat: isMarineNatural,
    acctName: (a: string) => accountDescription(a, structure),
    parts,
  };

  const items: AccountCheckItem[] = [];
  const seenKeys = new Set<string>();

  for (const r of allRows) {
    if (r.amosOnly || r.isVoid) continue;
    if (!isInGlobalScope(r, ships, range)) continue;

    // 1. Run MarineCheck on Hotel Technical POs (631xxx, 625108)
    if (r.inHotel) {
      const res: MarineCheckResult | null = MarineCheck.check(toMcPo(r), opts);
      if (res && res.level) {
        const lvl = (
          ['high', 'medium', 'hotelops', 'nontgs', 'refurb', 'other'].includes(res.level)
            ? res.level
            : 'other'
        ) as AccountCheckLevel;
        items.push({
          po: r,
          level: lvl,
          levelLabel: LEVEL_LABELS[lvl],
          rule: res.rule || '',
          suggestedAccount: res.to || '',
          suggestedName: res.toName || res.toText || '',
          reasons: res.why || [],
          chargedNats: res.used || r.hotelCodes.map(naturalOfAccount).filter(Boolean),
          usd: r.hotelLive || r.live,
        });
        seenKeys.add(r.key);
        continue;
      }
    }

    // 2. Also surface Account vs Org / Location mismatches
    if (r.orgMix.length > 0 && !seenKeys.has(r.key)) {
      items.push({
        po: r,
        level: 'orgmix',
        levelLabel: LEVEL_LABELS.orgmix,
        rule: 'org-mix',
        suggestedAccount: '',
        suggestedName: '',
        reasons: r.orgMix.map((m) => `${m.acct}: ${m.why}`),
        chargedNats: [...new Set(r.orgMix.map((m) => m.nat).filter(Boolean))],
        usd: r.orgMix.reduce((s, m) => s + m.usd, 0) || r.live,
      });
      seenKeys.add(r.key);
    }
  }

  items.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || b.usd - a.usd);

  const counts = {
    total: items.length,
    high: items.filter((i) => i.level === 'high').length,
    medium: items.filter((i) => i.level === 'medium').length,
    hotelops: items.filter((i) => i.level === 'hotelops').length,
    nontgs: items.filter((i) => i.level === 'nontgs').length,
    other: items.filter((i) => i.level === 'other' || i.level === 'refurb').length,
    orgmix: items.filter((i) => i.level === 'orgmix').length,
    totalUsd: Math.round(items.reduce((s, i) => s + i.usd, 0) * 100) / 100,
  };

  return { items, counts };
}
