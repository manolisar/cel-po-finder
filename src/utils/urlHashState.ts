import type { DateRange, NavAreaKey, PoSubFilter, WorkspaceSubTab } from '../types/po';

export interface HashViewState {
  area: NavAreaKey;
  workspaceTab: WorkspaceSubTab;
  subFilter: PoSubFilter;
  selectedShips: string[];
  dateRange: DateRange;
}

const VALID_AREAS = new Set<string>([
  'o3017',
  'o3021',
  'o3031',
  'o3033',
  'o3036',
  'o3213',
  'o90',
  'capital',
  'others',
  'gmo',
  'acheck',
  'cancelled',
  'structure',
]);

const VALID_TABS = new Set<string>(['orders', 'dashboard', 'ledger', 'capex']);
const VALID_SUBS = new Set<string>([
  'main',
  'late',
  'services',
  'amoscheck',
  'amosmissing',
  'void',
]);
const VALID_PRESETS = new Set<string>(['all', 'ytd', '6m', '3m', 'custom']);

export function serializeViewToHash(state: HashViewState): string {
  const params = new URLSearchParams();
  if (state.area && state.area !== 'o3033') params.set('area', state.area);
  if (state.workspaceTab && state.workspaceTab !== 'orders') params.set('tab', state.workspaceTab);
  if (state.subFilter && state.subFilter !== 'main') params.set('sub', state.subFilter);
  if (state.selectedShips.length > 0) params.set('ships', state.selectedShips.join(','));
  if (state.dateRange.preset !== 'all') {
    params.set('preset', state.dateRange.preset);
    if (state.dateRange.preset === 'custom') {
      if (state.dateRange.from) params.set('from', state.dateRange.from);
      if (state.dateRange.to) params.set('to', state.dateRange.to);
    }
  }
  const qs = params.toString();
  return qs ? `#${qs}` : '';
}

export function parseViewFromHash(hash: string): Partial<HashViewState> {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw || !raw.includes('=')) return {};
  const params = new URLSearchParams(raw);
  const out: Partial<HashViewState> = {};

  const area = params.get('area');
  if (area && VALID_AREAS.has(area)) out.area = area as NavAreaKey;

  const tab = params.get('tab');
  if (tab && VALID_TABS.has(tab)) out.workspaceTab = tab as WorkspaceSubTab;

  const sub = params.get('sub');
  if (sub && VALID_SUBS.has(sub)) out.subFilter = sub as PoSubFilter;

  const ships = params.get('ships');
  if (ships) {
    const list = ships
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z0-9]{2,6}$/.test(s));
    if (list.length) out.selectedShips = list;
  }

  const preset = params.get('preset');
  if (preset && VALID_PRESETS.has(preset)) {
    out.dateRange = {
      preset: preset as DateRange['preset'],
      from: preset === 'custom' ? params.get('from') || '' : '',
      to: preset === 'custom' ? params.get('to') || '' : '',
    };
  }

  return out;
}
