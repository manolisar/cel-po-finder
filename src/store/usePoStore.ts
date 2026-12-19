import { create } from 'zustand';
import builtinPayloadRaw from '../data/oracleAccounts.json';
import type {
  AccountStructure,
  AccountStructureSource,
  BuiltinAccountPayload,
} from '../types/account';
import type {
  DataSourceInfo,
  DateRange,
  DrillFilter,
  NavAreaKey,
  OrderAreaKey,
  PoRecord,
  PoSubFilter,
  ReviewVerdict,
  RowDensity,
  SortSpec,
  WorkspaceSubTab,
} from '../types/po';
import {
  clearSavedFolderHandle,
  getSavedFolderHandle,
  parseExcelFiles,
  pickPoDataFolder,
  readExcelFilesFromFolder,
} from '../parsers/folderSync';
import { parseViewFromHash, serializeViewToHash } from '../utils/urlHashState';
import { STATUS_PENDING_GROUP } from '../parsers/helpers';

export type OptionalColumnKey = 'ship' | 'amos' | 'supplier' | 'account' | 'status' | 'date';

export interface SavedView {
  id: string;
  name: string;
  area: NavAreaKey;
  workspaceTab: WorkspaceSubTab;
  subFilter: PoSubFilter;
  selectedShips: string[];
  dateRange: DateRange;
  query: string;
  selectedAccounts: string[];
  selectedStatuses: string[];
  owner: string;
  amosStatus: string;
}

const builtinPayload = builtinPayloadRaw as unknown as BuiltinAccountPayload;

const BUILTIN_SOURCE: AccountStructureSource = {
  kind: 'builtin',
  name: builtinPayload.meta.source,
  modified: builtinPayload.meta.saved,
  note: builtinPayload.meta.note,
  counts: builtinPayload.counts,
};

const LS_THEME = 'poFinderTheme';
const LS_DENSITY = 'poFinderDensity';
const LS_SIDEBAR = 'poFinderSidebarCollapsed';
const LS_SHIPS = 'poFinderShips';
const LS_REVIEWS = 'poFinderAccountReviews_v1';
const LS_SAVED_VIEWS = 'poFinderSavedViews_v1';
const LS_HIDDEN_COLS = 'poFinderHiddenColumns_v1';
export const LS_AREA = 'poFinderArea';
export const LS_TAB = 'poFinderWorkspaceTab';
export const LS_DATE_RANGE = 'poFinderDateRange';

const VALID_AREAS = new Set<NavAreaKey>([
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

const VALID_TABS = new Set<WorkspaceSubTab>(['orders', 'dashboard', 'ledger', 'capex']);
const VALID_PRESETS = new Set<DateRange['preset']>(['all', 'ytd', '6m', '3m', 'custom']);

export function coerceTabForArea(
  area: NavAreaKey,
  tab: WorkspaceSubTab
): WorkspaceSubTab {
  if (area === 'capital' && tab === 'ledger') return 'capex';
  if (area !== 'capital' && tab === 'capex') return 'orders';
  return tab;
}

export function getInitialArea(): NavAreaKey {
  const saved = readLs<unknown>(LS_AREA, 'o3033');
  return typeof saved === 'string' && VALID_AREAS.has(saved as NavAreaKey)
    ? (saved as NavAreaKey)
    : 'o3033';
}

export function getInitialWorkspaceTab(area: NavAreaKey): WorkspaceSubTab {
  const saved = readLs<unknown>(LS_TAB, 'orders');
  const valid =
    typeof saved === 'string' && VALID_TABS.has(saved as WorkspaceSubTab)
      ? (saved as WorkspaceSubTab)
      : 'orders';
  return coerceTabForArea(area, valid);
}

export function getInitialDateRange(): DateRange {
  const saved = readLs<unknown>(LS_DATE_RANGE, null);
  if (saved && typeof saved === 'object') {
    const r = saved as Partial<DateRange>;
    if (
      typeof r.preset === 'string' &&
      VALID_PRESETS.has(r.preset as DateRange['preset']) &&
      typeof r.from === 'string' &&
      typeof r.to === 'string'
    ) {
      return { preset: r.preset as DateRange['preset'], from: r.from, to: r.to };
    }
  }
  return { preset: 'all', from: '', to: '' };
}

function readLs<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLs(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(LS_THEME);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // ignore
  }
  return 'light';
}

function getInitialSidebarCollapsed(): boolean {
  try {
    const raw = localStorage.getItem(LS_SIDEBAR);
    if (raw !== null) return JSON.parse(raw) as boolean;
    if (typeof window !== 'undefined' && window.innerWidth < 1400) return true;
  } catch {
    // ignore
  }
  return false;
}

export interface PoStoreState {
  // Data
  rows: PoRecord[];
  ships: string[];
  sources: DataSourceInfo[];
  warnings: string[];
  foodDropped: { pos: number; lines: number; usd: number };
  amosOnlyFrom: string;
  loading: boolean;
  loadingLabel: string;
  loadError: string | null;
  folderName: string | null;
  lastSyncedAt: number | null;

  // Account structure
  structure: AccountStructure;
  structureSource: AccountStructureSource;

  // Navigation & workspace
  area: NavAreaKey;
  workspaceTab: WorkspaceSubTab;
  subFilter: PoSubFilter;

  // Global Scope
  selectedShips: string[];
  dateRange: DateRange;

  // PO Table Filters
  query: string;
  searchScope: 'all' | 'items';
  selectedAccounts: string[];
  selectedStatuses: string[];
  owner: string;
  amosStatus: string;
  drill: DrillFilter | null;
  sort: SortSpec;

  // Interactive UI
  selectedKeys: string[];
  inspectedKey: string | null;
  cmdkOpen: boolean;
  theme: 'light' | 'dark';
  density: RowDensity;
  sidebarCollapsed: boolean;
  toast: string | null;

  // Account check reviews
  reviews: Record<string, ReviewVerdict>;

  // Saved views & table column visibility
  savedViews: SavedView[];
  hiddenColumns: OptionalColumnKey[];

  // Actions
  importFiles: (files: File[], folderLabel?: string) => Promise<void>;
  pickAndSyncFolder: () => Promise<void>;
  syncSavedFolder: (silent?: boolean) => Promise<void>;
  disconnectFolder: () => Promise<void>;
  clearData: () => void;
  clearLoadError: () => void;

  setArea: (area: NavAreaKey) => void;
  setWorkspaceTab: (tab: WorkspaceSubTab) => void;
  setSubFilter: (sf: PoSubFilter) => void;
  toggleShip: (vessel: string) => void;
  setSelectedShips: (vessels: string[]) => void;
  setDateRange: (range: DateRange) => void;

  setQuery: (q: string) => void;
  setSearchScope: (s: 'all' | 'items') => void;
  setSelectedAccounts: (accts: string[]) => void;
  setSelectedStatuses: (statuses: string[]) => void;
  setOwner: (owner: string) => void;
  setAmosStatus: (st: string) => void;
  setSort: (key: SortSpec['key']) => void;
  clearDrill: () => void;
  drillToPos: (targetArea: OrderAreaKey | null, drill: DrillFilter | null, subFilter?: PoSubFilter) => void;
  resetFilters: () => void;

  toggleSelectRow: (key: string) => void;
  setSelectedKeys: (keys: string[]) => void;
  clearSelection: () => void;
  openInspector: (key: string | null) => void;
  focusPo: (key: string) => void;
  setCmdkOpen: (open: boolean) => void;
  toggleTheme: () => void;
  setDensity: (d: RowDensity) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean, persist?: boolean) => void;
  showToast: (msg: string) => void;

  setReview: (poKey: string, patch: Partial<ReviewVerdict>) => void;

  saveCurrentView: (name: string) => void;
  applySavedView: (id: string) => void;
  deleteSavedView: (id: string) => void;
  toggleColumn: (col: OptionalColumnKey) => void;
  resetColumns: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

function syncHashFromState(s: {
  area: NavAreaKey;
  workspaceTab: WorkspaceSubTab;
  subFilter: PoSubFilter;
  selectedShips: string[];
  dateRange: DateRange;
}): void {
  if (typeof window === 'undefined') return;
  try {
    const nextHash = serializeViewToHash(s);
    const target = `${window.location.pathname}${window.location.search}${nextHash}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== target) {
      window.history.replaceState(null, '', target);
    }
  } catch {
    // ignore history errors in sandboxed/file:// environments
  }
}

const HASH_INIT =
  typeof window !== 'undefined' ? parseViewFromHash(window.location.hash) : {};
const INITIAL_AREA: NavAreaKey = HASH_INIT.area ?? getInitialArea();
const INITIAL_TAB: WorkspaceSubTab = coerceTabForArea(
  INITIAL_AREA,
  HASH_INIT.workspaceTab ?? getInitialWorkspaceTab(INITIAL_AREA)
);
const INITIAL_SUB: PoSubFilter = HASH_INIT.subFilter ?? 'main';
const INITIAL_SHIPS: string[] =
  HASH_INIT.selectedShips ?? readLs<string[]>(LS_SHIPS, []);
const INITIAL_DATE_RANGE: DateRange = HASH_INIT.dateRange ?? getInitialDateRange();

export const usePoStore = create<PoStoreState>((set, get) => ({
  rows: [],
  ships: [],
  sources: [],
  warnings: [],
  foodDropped: { pos: 0, lines: 0, usd: 0 },
  amosOnlyFrom: '',
  loading: false,
  loadingLabel: '',
  loadError: null,
  folderName: null,
  lastSyncedAt: null,

  structure: builtinPayload.structure,
  structureSource: BUILTIN_SOURCE,

  area: INITIAL_AREA,
  workspaceTab: INITIAL_TAB,
  subFilter: INITIAL_SUB,

  selectedShips: INITIAL_SHIPS,
  dateRange: INITIAL_DATE_RANGE,

  query: '',
  searchScope: 'all',
  selectedAccounts: [],
  selectedStatuses: [STATUS_PENDING_GROUP],
  owner: '',
  amosStatus: '',
  drill: null,
  sort: { key: 'date', dir: -1 },

  selectedKeys: [],
  inspectedKey: null,
  cmdkOpen: false,
  theme: getInitialTheme(),
  density: readLs<RowDensity>(LS_DENSITY, 'comfortable'),
  sidebarCollapsed: getInitialSidebarCollapsed(),
  toast: null,

  reviews: readLs<Record<string, ReviewVerdict>>(LS_REVIEWS, {}),
  savedViews: readLs<SavedView[]>(LS_SAVED_VIEWS, []),
  hiddenColumns: readLs<OptionalColumnKey[]>(LS_HIDDEN_COLS, []),

  importFiles: async (files, folderLabel) => {
    if (!files.length) return;
    set({
      loading: true,
      loadingLabel: `Parsing ${files.length} file${files.length === 1 ? '' : 's'} locally…`,
      loadError: null,
    });
    try {
      const res = await parseExcelFiles(files);
      const validShips = new Set(res.dataset.ships);
      const keptShips = get().selectedShips.filter((s) => validShips.has(s));
      writeLs(LS_SHIPS, keptShips);

      // If current org tab has 0 rows, auto-pick the first Marine Ops org that has data
      let nextArea = get().area;
      if (res.dataset.rows.length > 0 && nextArea !== 'structure') {
        const curHas =
          nextArea === 'gmo' || nextArea === 'acheck' || nextArea === 'cancelled'
            ? true
            : res.dataset.rows.some((r) => !r.amosOnly && (r.area[nextArea]?.codes.length || 0) > 0);
        if (!curHas) {
          const candidates: OrderAreaKey[] = [
            'o3033',
            'o3021',
            'o3017',
            'o3031',
            'o3036',
            'o3213',
            'o90',
            'capital',
            'others',
          ];
          const best = candidates.find((c) =>
            res.dataset.rows.some((r) => !r.amosOnly && (r.area[c]?.codes.length || 0) > 0)
          );
          if (best) {
            nextArea = best;
            writeLs(LS_AREA, nextArea);
            writeLs(LS_TAB, coerceTabForArea(nextArea, get().workspaceTab));
          }
        }
      }

      set({
        rows: res.dataset.rows,
        ships: res.dataset.ships,
        selectedShips: keptShips,
        sources: res.sources,
        warnings: res.warnings,
        foodDropped: res.dataset.foodDropped,
        amosOnlyFrom: res.dataset.amosOnlyFrom,
        loading: false,
        loadingLabel: '',
        loadError: null,
        folderName: folderLabel ?? get().folderName,
        lastSyncedAt: Date.now(),
        area: nextArea,
        selectedKeys: [],
        inspectedKey: null,
        ...(res.accountOverride
          ? {
              structure: res.accountOverride.structure,
              structureSource: res.accountOverride.source,
            }
          : {}),
      });
      get().showToast(
        `Loaded ${res.dataset.rows.length.toLocaleString()} orders from ${res.sources.length} file${res.sources.length === 1 ? '' : 's'}`
      );
    } catch (err) {
      set({
        loading: false,
        loadingLabel: '',
        loadError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  pickAndSyncFolder: async () => {
    try {
      const handle = await pickPoDataFolder();
      const files = await readExcelFilesFromFolder(handle, true);
      if (!files.length) {
        set({ loadError: `No Excel files found in "${handle.name}".`, folderName: handle.name });
        return;
      }
      await get().importFiles(files, handle.name);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      set({ loadError: err instanceof Error ? err.message : String(err) });
    }
  },

  syncSavedFolder: async (silent = false) => {
    const handle = await getSavedFolderHandle();
    if (!handle) {
      if (!silent) await get().pickAndSyncFolder();
      return;
    }
    set({ folderName: handle.name });
    try {
      const files = await readExcelFilesFromFolder(handle, !silent);
      if (files.length) {
        await get().importFiles(files, handle.name);
      }
    } catch (err) {
      if (!silent) {
        set({ loadError: err instanceof Error ? err.message : String(err) });
      }
    }
  },

  disconnectFolder: async () => {
    await clearSavedFolderHandle();
    set({ folderName: null });
    get().showToast('Disconnected saved folder handle');
  },

  clearData: () => {
    set({
      rows: [],
      ships: [],
      sources: [],
      warnings: [],
      foodDropped: { pos: 0, lines: 0, usd: 0 },
      amosOnlyFrom: '',
      loadError: null,
      lastSyncedAt: null,
      selectedKeys: [],
      inspectedKey: null,
      drill: null,
      structure: builtinPayload.structure,
      structureSource: BUILTIN_SOURCE,
    });
    get().showToast('Cleared loaded PO data from memory');
  },

  clearLoadError: () => set({ loadError: null }),

  setArea: (area) =>
    set((s) => {
      const nextTab = coerceTabForArea(area, s.workspaceTab);
      writeLs(LS_AREA, area);
      writeLs(LS_TAB, nextTab);
      syncHashFromState({
        area,
        workspaceTab: nextTab,
        subFilter: s.subFilter,
        selectedShips: s.selectedShips,
        dateRange: s.dateRange,
      });
      return {
        area,
        workspaceTab: nextTab,
        selectedAccounts: [],
        drill: null,
        selectedKeys: [],
      };
    }),

  setWorkspaceTab: (workspaceTab) =>
    set((s) => {
      const nextTab = coerceTabForArea(s.area, workspaceTab);
      writeLs(LS_TAB, nextTab);
      syncHashFromState({
        area: s.area,
        workspaceTab: nextTab,
        subFilter: s.subFilter,
        selectedShips: s.selectedShips,
        dateRange: s.dateRange,
      });
      return { workspaceTab: nextTab };
    }),
  setSubFilter: (subFilter) =>
    set((s) => {
      syncHashFromState({
        area: s.area,
        workspaceTab: s.workspaceTab,
        subFilter,
        selectedShips: s.selectedShips,
        dateRange: s.dateRange,
      });
      const clearPendingForVoid =
        subFilter === 'void' && s.selectedStatuses.includes(STATUS_PENDING_GROUP);
      return {
        subFilter,
        selectedKeys: [],
        ...(clearPendingForVoid ? { selectedStatuses: [] } : {}),
      };
    }),

  toggleShip: (vessel) => {
    const s = get();
    const cur = s.selectedShips;
    const next = cur.includes(vessel) ? cur.filter((x) => x !== vessel) : [...cur, vessel];
    writeLs(LS_SHIPS, next);
    syncHashFromState({
      area: s.area,
      workspaceTab: s.workspaceTab,
      subFilter: s.subFilter,
      selectedShips: next,
      dateRange: s.dateRange,
    });
    set({ selectedShips: next });
  },

  setSelectedShips: (vessels) => {
    const s = get();
    writeLs(LS_SHIPS, vessels);
    syncHashFromState({
      area: s.area,
      workspaceTab: s.workspaceTab,
      subFilter: s.subFilter,
      selectedShips: vessels,
      dateRange: s.dateRange,
    });
    set({ selectedShips: vessels });
  },

  setDateRange: (dateRange) => {
    const s = get();
    writeLs(LS_DATE_RANGE, dateRange);
    syncHashFromState({
      area: s.area,
      workspaceTab: s.workspaceTab,
      subFilter: s.subFilter,
      selectedShips: s.selectedShips,
      dateRange,
    });
    set({ dateRange });
  },

  setQuery: (query) => set({ query }),
  setSearchScope: (searchScope) => set({ searchScope }),
  setSelectedAccounts: (selectedAccounts) => set({ selectedAccounts }),
  setSelectedStatuses: (selectedStatuses) => set({ selectedStatuses }),
  setOwner: (owner) => set({ owner }),
  setAmosStatus: (amosStatus) => set({ amosStatus }),

  setSort: (key) =>
    set((s) => ({
      sort:
        s.sort.key === key
          ? { key, dir: s.sort.dir === 1 ? -1 : 1 }
          : { key, dir: key === 'date' || key === 'amount' || key === 'due' ? -1 : 1 },
    })),

  clearDrill: () => set({ drill: null }),

  drillToPos: (targetArea, drill, subFilter) =>
    set((s) => {
      const nextArea =
        targetArea ?? (['gmo', 'acheck', 'cancelled', 'structure'].includes(s.area) ? 'o3033' : s.area);
      writeLs(LS_AREA, nextArea);
      writeLs(LS_TAB, 'orders');
      return {
        area: nextArea,
        workspaceTab: 'orders',
        subFilter: subFilter ?? 'main',
        drill,
        query: '',
        selectedAccounts: [],
        selectedStatuses: [],
        owner: '',
        amosStatus: '',
        selectedKeys: [],
      };
    }),

  resetFilters: () =>
    set({
      query: '',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      drill: null,
      subFilter: 'main',
      selectedKeys: [],
    }),

  toggleSelectRow: (key) =>
    set((s) => ({
      selectedKeys: s.selectedKeys.includes(key)
        ? s.selectedKeys.filter((k) => k !== key)
        : [...s.selectedKeys, key],
    })),

  setSelectedKeys: (selectedKeys) => set({ selectedKeys }),
  clearSelection: () => set({ selectedKeys: [] }),
  openInspector: (inspectedKey) => set({ inspectedKey }),

  focusPo: (key) => {
    const s = get();
    const target = s.rows.find((r) => r.key === key);
    if (!target) {
      set({ inspectedKey: key });
      return;
    }
    const orderAreas: OrderAreaKey[] = [
      'o3017',
      'o3021',
      'o3031',
      'o3033',
      'o3036',
      'o3213',
      'o90',
      'capital',
      'others',
    ];
    let nextArea: OrderAreaKey = orderAreas.includes(s.area as OrderAreaKey)
      ? (s.area as OrderAreaKey)
      : 'o3033';
    if (!target.amosOnly && !(target.area[nextArea]?.codes.length > 0)) {
      const home = orderAreas.find((a) => (target.area[a]?.codes.length || 0) > 0);
      if (home) nextArea = home;
    }
    const nextSubFilter: PoSubFilter = target.amosOnly
      ? 'amosmissing'
      : target.isVoid
      ? 'void'
      : 'main';

    writeLs(LS_AREA, nextArea);
    writeLs(LS_TAB, 'orders');
    set({
      area: nextArea,
      workspaceTab: 'orders',
      subFilter: nextSubFilter,
      query: '',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      drill: null,
      inspectedKey: key,
    });
  },
  setCmdkOpen: (cmdkOpen) => set({ cmdkOpen }),

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(LS_THEME, next);
      document.documentElement.classList.toggle('dark', next === 'dark');
    } catch {
      // ignore
    }
    set({ theme: next });
  },

  setDensity: (density) => {
    writeLs(LS_DENSITY, density);
    set({ density });
  },

  toggleSidebar: () => {
    const next = !get().sidebarCollapsed;
    writeLs(LS_SIDEBAR, next);
    set({ sidebarCollapsed: next });
  },

  setSidebarCollapsed: (collapsed, persist = false) => {
    if (persist) writeLs(LS_SIDEBAR, collapsed);
    set({ sidebarCollapsed: collapsed });
  },

  showToast: (msg) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: msg });
    toastTimer = setTimeout(() => {
      set({ toast: null });
    }, 2600);
  },

  setReview: (poKey, patch) => {
    const cur = get().reviews;
    const prev: ReviewVerdict = cur[poKey] || {
      verdict: '',
      targetAccount: '',
      note: '',
      updatedAt: Date.now(),
    };
    const next = {
      ...cur,
      [poKey]: { ...prev, ...patch, updatedAt: Date.now() },
    };
    writeLs(LS_REVIEWS, next);
    set({ reviews: next });
  },

  saveCurrentView: (name) => {
    const s = get();
    const trimmed = name.trim();
    if (!trimmed) return;
    const view: SavedView = {
      id: `v_${Date.now().toString(36)}`,
      name: trimmed,
      area: s.area,
      workspaceTab: s.workspaceTab,
      subFilter: s.subFilter,
      selectedShips: [...s.selectedShips],
      dateRange: { ...s.dateRange },
      query: s.query,
      selectedAccounts: [...s.selectedAccounts],
      selectedStatuses: [...s.selectedStatuses],
      owner: s.owner,
      amosStatus: s.amosStatus,
    };
    const next = [view, ...s.savedViews].slice(0, 20);
    writeLs(LS_SAVED_VIEWS, next);
    set({ savedViews: next });
    get().showToast(`Saved view “${trimmed}”`);
  },

  applySavedView: (id) => {
    const s = get();
    const view = s.savedViews.find((v) => v.id === id);
    if (!view) return;
    const nextTab = coerceTabForArea(view.area, view.workspaceTab);
    writeLs(LS_AREA, view.area);
    writeLs(LS_TAB, nextTab);
    writeLs(LS_SHIPS, view.selectedShips);
    writeLs(LS_DATE_RANGE, view.dateRange);
    syncHashFromState({
      area: view.area,
      workspaceTab: nextTab,
      subFilter: view.subFilter,
      selectedShips: view.selectedShips,
      dateRange: view.dateRange,
    });
    set({
      area: view.area,
      workspaceTab: nextTab,
      subFilter: view.subFilter,
      selectedShips: [...view.selectedShips],
      dateRange: { ...view.dateRange },
      query: view.query,
      selectedAccounts: [...view.selectedAccounts],
      selectedStatuses: [...view.selectedStatuses],
      owner: view.owner,
      amosStatus: view.amosStatus,
      drill: null,
      selectedKeys: [],
    });
    get().showToast(`Applied view “${view.name}”`);
  },

  deleteSavedView: (id) => {
    const next = get().savedViews.filter((v) => v.id !== id);
    writeLs(LS_SAVED_VIEWS, next);
    set({ savedViews: next });
  },

  toggleColumn: (col) => {
    const cur = get().hiddenColumns;
    const next = cur.includes(col) ? cur.filter((c) => c !== col) : [...cur, col];
    writeLs(LS_HIDDEN_COLS, next);
    set({ hiddenColumns: next });
  },

  resetColumns: () => {
    writeLs(LS_HIDDEN_COLS, []);
    set({ hiddenColumns: [] });
  },
}));
