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
const LS_GLOBAL_SEARCH = 'poFinderGlobalSearch';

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
  globalSearch: boolean;
  searchScope: 'all' | 'items';
  selectedAccounts: string[];
  selectedStatuses: string[];
  owner: string;
  amosStatus: string;
  lateOnly: boolean;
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

  // Actions
  importFiles: (files: File[], folderLabel?: string) => Promise<void>;
  pickAndSyncFolder: () => Promise<void>;
  syncSavedFolder: (silent?: boolean) => Promise<void>;
  disconnectFolder: () => Promise<void>;
  clearData: () => void;

  setArea: (area: NavAreaKey) => void;
  setWorkspaceTab: (tab: WorkspaceSubTab) => void;
  setSubFilter: (sf: PoSubFilter) => void;
  toggleShip: (vessel: string) => void;
  setSelectedShips: (vessels: string[]) => void;
  setDateRange: (range: DateRange) => void;

  setQuery: (q: string) => void;
  setGlobalSearch: (v: boolean) => void;
  setSearchScope: (s: 'all' | 'items') => void;
  setSelectedAccounts: (accts: string[]) => void;
  setSelectedStatuses: (statuses: string[]) => void;
  setOwner: (owner: string) => void;
  setAmosStatus: (st: string) => void;
  setLateOnly: (v: boolean) => void;
  setSort: (key: SortSpec['key']) => void;
  clearDrill: () => void;
  drillToPos: (targetArea: OrderAreaKey | null, drill: DrillFilter, subFilter?: PoSubFilter) => void;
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
  showToast: (msg: string) => void;

  setReview: (poKey: string, patch: Partial<ReviewVerdict>) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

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

  area: 'o3033',
  workspaceTab: 'orders',
  subFilter: 'main',

  selectedShips: readLs<string[]>(LS_SHIPS, []),
  dateRange: { preset: 'all', from: '', to: '' },

  query: '',
  globalSearch: readLs<boolean>(LS_GLOBAL_SEARCH, true),
  searchScope: 'all',
  selectedAccounts: [],
  selectedStatuses: [],
  owner: '',
  amosStatus: '',
  lateOnly: false,
  drill: null,
  sort: { key: 'date', dir: -1 },

  selectedKeys: [],
  inspectedKey: null,
  cmdkOpen: false,
  theme: getInitialTheme(),
  density: readLs<RowDensity>(LS_DENSITY, 'comfortable'),
  sidebarCollapsed: readLs<boolean>(LS_SIDEBAR, false),
  toast: null,

  reviews: readLs<Record<string, ReviewVerdict>>(LS_REVIEWS, {}),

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
            'capital',
            'others',
          ];
          const best = candidates.find((c) =>
            res.dataset.rows.some((r) => !r.amosOnly && (r.area[c]?.codes.length || 0) > 0)
          );
          if (best) nextArea = best;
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

  setArea: (area) =>
    set((s) => ({
      area,
      workspaceTab:
        area === 'capital' && s.workspaceTab === 'ledger'
          ? 'capex'
          : area !== 'capital' && s.workspaceTab === 'capex'
          ? 'orders'
          : s.workspaceTab,
      selectedAccounts: [],
      drill: null,
      selectedKeys: [],
    })),

  setWorkspaceTab: (workspaceTab) => set({ workspaceTab }),
  setSubFilter: (subFilter) => set({ subFilter, selectedKeys: [] }),

  toggleShip: (vessel) => {
    const cur = get().selectedShips;
    const next = cur.includes(vessel) ? cur.filter((x) => x !== vessel) : [...cur, vessel];
    writeLs(LS_SHIPS, next);
    set({ selectedShips: next });
  },

  setSelectedShips: (vessels) => {
    writeLs(LS_SHIPS, vessels);
    set({ selectedShips: vessels });
  },

  setDateRange: (dateRange) => set({ dateRange }),

  setQuery: (query) => set({ query }),
  setGlobalSearch: (globalSearch) => {
    writeLs(LS_GLOBAL_SEARCH, globalSearch);
    set({ globalSearch });
  },
  setSearchScope: (searchScope) => set({ searchScope }),
  setSelectedAccounts: (selectedAccounts) => set({ selectedAccounts }),
  setSelectedStatuses: (selectedStatuses) => set({ selectedStatuses }),
  setOwner: (owner) => set({ owner }),
  setAmosStatus: (amosStatus) => set({ amosStatus }),
  setLateOnly: (lateOnly) => set({ lateOnly }),

  setSort: (key) =>
    set((s) => ({
      sort:
        s.sort.key === key
          ? { key, dir: s.sort.dir === 1 ? -1 : 1 }
          : { key, dir: key === 'date' || key === 'amount' || key === 'due' ? -1 : 1 },
    })),

  clearDrill: () => set({ drill: null }),

  drillToPos: (targetArea, drill, subFilter) =>
    set((s) => ({
      area: targetArea ?? (['gmo', 'acheck', 'cancelled', 'structure'].includes(s.area) ? 'o3033' : s.area),
      workspaceTab: 'orders',
      subFilter: subFilter ?? 'main',
      drill,
      query: '',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      lateOnly: false,
      selectedKeys: [],
    })),

  resetFilters: () =>
    set({
      query: '',
      searchScope: 'all',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      lateOnly: false,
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

    set({
      area: nextArea,
      workspaceTab: 'orders',
      subFilter: nextSubFilter,
      query: '',
      selectedAccounts: [],
      selectedStatuses: [],
      owner: '',
      amosStatus: '',
      lateOnly: false,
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
}));
