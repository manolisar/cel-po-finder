import type { DateRange, PoRecord } from '../types/po';
import { MARINE_OPS_ORGS, naturalOfAccount, orgOfAccount, round2, statusGroup } from '../parsers/helpers';
import { isInGlobalScope } from './searchFilter';

const HT_RULES: Array<[string, RegExp]> = [
  ['galley', /GALLEY/i],
  ['oven', /\bOVENS?\b|COMBI/i],
  ['dishwasher', /DISH ?WASH|WARE ?WASH|GLASS ?WASH/i],
  ['cooking equipment', /BROILER|FRYER|GRIDDLE|KETTLE|STEAMER|BOILING PAN|BAIN ?MARIE|HOT ?PLATE|SLICER|MIXER|DOUGH|SHEETER|PROOFING|PASTA|CONVOTHERM|\bMIWE\b/i],
  ['refrigeration', /FRIDGE|REFRIGERAT|FREEZER|BLAST CHILL|COLD ROOM|WALK[- ]?IN|ICE (MACHINE|MAKER)|ICE CREAM|ICE BAR/i],
  ['laundry', /LAUNDRY|WASHER|DRYER|IRONER|FLATWORK|EXTRACTOR/i],
  ['pools and spas', /POOL|JACUZZI|WHIRLPOOL|HOT TUB|SAUNA|WATER SLIDE|WATER (MANAGEMENT|TREATMENT)/i],
  ['bar and coffee', /BAR EQUIP|COFFEE|ESPRESSO|BEVERAGE|DISPENSER|MINI ?BAR/i],
  ['locks and safes', /DOOR LOCK|\bLOCKS?\b|\bSAFES?\b/i],
  ['gym', /\bGYM\b|TREADMILL|FITNESS/i],
  ['conveyor', /CONVEYOR/i],
  ['galley makers', /MEIKO|HOBART|RATIONAL|WINTERHALTER|ELECTROLUX/i],
  ['equipment lifecycle', /EQUIP(MENT)? LIFE ?CYCLE/i],
];

const RF_RULES: Array<[string, RegExp]> = [
  ['carpet', /CARPET/i],
  ['flooring', /FLOORING|FLOOR COVERING|VINYL|LAMINATE/i],
  ['wall coverings', /WALL ?PAPER|WALL COVER|WALL PANEL/i],
  ['furniture', /UPHOLSTER|FURNITURE|SOFA|CHAIR|STOOL|BANQUETTE|\bBEDS?\b|MATTRESS|HEADBOARD|BEDDING/i],
  ['soft furnishings', /CURTAIN|DRAPE|BLINDS?\b|SOFT FURNISH|\bRUGS?\b|FELT ?BACK|WOOL \d/i],
  ['staterooms and bathrooms', /STATEROOM|\bCABINS?\b|SHOWER DOOR|TOILET SEAT|BATHROOM|VANITY|\bTILES?\b|MIRROR/i],
  ['ceilings and decor', /CEILING|DECOR|ARTWORK/i],
  ['signage', /SIGNAGE/i],
  ['refit words', /REFURB|REFIT|RENOVAT|REDECOR/i],
];

const CAR_RE = /\bCAR\b|\bCAR\d/i;
const NOT_CAR_RE = /GOLF ?CAR|CAR ?WASH|CABLE ?CAR|SIDE ?CAR|CAR PARK/i;

export type CapexSplit = 'ht' | 'rf' | 'marine' | 'unclear';

export interface CapexProjectRow {
  project: string;
  titleHint: string;
  orgCodes: string[];
  ships: string[];
  poCount: number;
  lineCount: number;
  usd: number;
  htUsd: number;
  rfUsd: number;
  marineUsd: number;
  unclearUsd: number;
  split: CapexSplit;
  why: string;
  hasAmosCount: number;
  poKeys: string[];
}

export interface CapexAnalysis {
  projects: CapexProjectRow[];
  totalUsd: number;
  totalPos: number;
  htUsd: number;
  rfUsd: number;
  marineUsd: number;
  unclearUsd: number;
  carWithoutProject: PoRecord[];
  capexWithAmos: PoRecord[];
}

function classify3033(title: string, text: string): { k: 'ht' | 'rf' | 'unclear'; why: string } {
  const tagR = /\bRFBC\b|\bREVT|\bRVT\b/i.test(title);
  const tagH = /\bTGSC|\bTSGC/i.test(title);
  if (tagR && !tagH) return { k: 'rf', why: 'RFBC / REVT / RVT tag in title' };
  if (tagH && !tagR) return { k: 'ht', why: 'TGSC tag in title' };

  const hHits = HT_RULES.filter(([, re]) => re.test(text)).map(([n]) => n);
  const rHits = RF_RULES.filter(([, re]) => re.test(text)).map(([n]) => n);

  if (hHits.length > rHits.length) return { k: 'ht', why: `Keywords: ${hHits.slice(0, 3).join(', ')}` };
  if (rHits.length > hHits.length) return { k: 'rf', why: `Keywords: ${rHits.slice(0, 3).join(', ')}` };
  return { k: 'unclear', why: 'No clear Hotel Tech vs Refurb cue' };
}

export function computeCapexByProject(
  allRows: PoRecord[],
  ships: string[],
  range: DateRange
): CapexAnalysis {
  const projMap = new Map<
    string,
    {
      orgs: Set<string>;
      ships: Set<string>;
      pos: Set<string>;
      keys: Set<string>;
      lines: number;
      usd: number;
      htUsd: number;
      rfUsd: number;
      marineUsd: number;
      unclearUsd: number;
      titles: string[];
      reasons: Map<string, number>;
      amosPos: Set<string>;
    }
  >();

  const carWithoutProject: PoRecord[] = [];
  const capexWithAmosMap = new Map<string, PoRecord>();
  const allCapPos = new Set<string>();

  for (const r of allRows) {
    if (r.amosOnly || r.isVoid) continue;
    if (!isInGlobalScope(r, ships, range)) continue;

    let hasCapLine = false;
    let hasProject = false;
    const text = `${r.title} ${r.desc} ${r.items.map((i) => i.d).join(' ')}`;

    for (const it of r.items) {
      if (statusGroup(it.st) === 'void') continue;
      const org = orgOfAccount(it.a);
      const nat = naturalOfAccount(it.a);
      const pj = typeof it.pj === 'string' ? it.pj.trim() : '';
      const isCap = (MARINE_OPS_ORGS as readonly string[]).includes(org) && (/^16/.test(nat) || Boolean(pj));
      if (!isCap) continue;

      hasCapLine = true;
      if (pj) hasProject = true;
      allCapPos.add(r.key);

      const pKey = pj || '(No Project #)';
      let g = projMap.get(pKey);
      if (!g) {
        g = {
          orgs: new Set(),
          ships: new Set(),
          pos: new Set(),
          keys: new Set(),
          lines: 0,
          usd: 0,
          htUsd: 0,
          rfUsd: 0,
          marineUsd: 0,
          unclearUsd: 0,
          titles: [],
          reasons: new Map(),
          amosPos: new Set(),
        };
        projMap.set(pKey, g);
      }

      const v = it.usd || 0;
      g.orgs.add(org);
      if (r.vessel) g.ships.add(r.vessel);
      g.pos.add(r.po);
      g.keys.add(r.key);
      g.lines++;
      g.usd += v;
      if (r.title && g.titles.length < 3 && !g.titles.includes(r.title)) g.titles.push(r.title);
      if (r.amos) {
        g.amosPos.add(r.po);
        capexWithAmosMap.set(r.key, r);
      }

      if (org === '3033') {
        const cls = classify3033(r.title, text);
        if (cls.k === 'ht') g.htUsd += v;
        else if (cls.k === 'rf') g.rfUsd += v;
        else g.unclearUsd += v;
        g.reasons.set(cls.why, (g.reasons.get(cls.why) || 0) + Math.abs(v || 1));
      } else {
        g.marineUsd += v;
        g.reasons.set(`Marine org ${org}`, (g.reasons.get(`Marine org ${org}`) || 0) + Math.abs(v || 1));
      }
    }

    if (
      !hasProject &&
      (hasCapLine || (CAR_RE.test(r.title) && !NOT_CAR_RE.test(r.title)))
    ) {
      carWithoutProject.push(r);
    }
  }

  let totalUsd = 0;
  let htUsd = 0;
  let rfUsd = 0;
  let marineUsd = 0;
  let unclearUsd = 0;

  const projects: CapexProjectRow[] = [...projMap.entries()]
    .map(([project, g]) => {
      totalUsd += g.usd;
      htUsd += g.htUsd;
      rfUsd += g.rfUsd;
      marineUsd += g.marineUsd;
      unclearUsd += g.unclearUsd;

      const bestSplit: CapexSplit =
        g.rfUsd >= g.htUsd && g.rfUsd >= g.marineUsd && g.rfUsd > 0
          ? 'rf'
          : g.htUsd >= g.marineUsd && g.htUsd > 0
          ? 'ht'
          : g.marineUsd > 0
          ? 'marine'
          : 'unclear';
      const topWhy =
        [...g.reasons.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';

      return {
        project,
        titleHint: g.titles[0] || '',
        orgCodes: [...g.orgs].sort(),
        ships: [...g.ships].sort(),
        poCount: g.pos.size,
        lineCount: g.lines,
        usd: round2(g.usd),
        htUsd: round2(g.htUsd),
        rfUsd: round2(g.rfUsd),
        marineUsd: round2(g.marineUsd),
        unclearUsd: round2(g.unclearUsd),
        split: bestSplit,
        why: topWhy,
        hasAmosCount: g.amosPos.size,
        poKeys: [...g.keys],
      };
    })
    .sort((a, b) => b.usd - a.usd);

  return {
    projects,
    totalUsd: round2(totalUsd),
    totalPos: allCapPos.size,
    htUsd: round2(htUsd),
    rfUsd: round2(rfUsd),
    marineUsd: round2(marineUsd),
    unclearUsd: round2(unclearUsd),
    carWithoutProject: carWithoutProject.sort((a, b) => b.live - a.live),
    capexWithAmos: [...capexWithAmosMap.values()].sort((a, b) => b.live - a.live),
  };
}
