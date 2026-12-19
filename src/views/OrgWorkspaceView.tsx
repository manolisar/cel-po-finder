import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  ChevronRight,
  Columns3,
  Download,
  FolderKanban,
  List,
  Rows3,
  Search,
  Table2,
} from 'lucide-react';
import { usePoStore, type OptionalColumnKey } from '../store/usePoStore';
import { filterAndSortPos, scopeRows } from '../engines/searchFilter';
import { computeOrgDashboard, computeSpendLedger, type LedgerMode } from '../engines/spendLedger';
import { computeCapexByProject } from '../engines/capexEngine';
import {
  exportCapexToExcel,
  exportPosToExcel,
  exportSpendLedgerToExcel,
  resolveExportRows,
} from '../engines/excelExport';
import { AccountPicker, type AccountOption } from '../components/AccountPicker';
import { PoTable } from '../components/PoTable';
import {
  STATUS_PENDING_GROUP,
  accountDescription,
  formatShortUsd,
  formatStatus,
  formatUsd,
  isPendingStatus,
  monthLabel,
  naturalOfAccount,
  shipName,
} from '../parsers/helpers';
import type { OrderAreaKey, PoSubFilter, WorkspaceSubTab } from '../types/po';

interface OrgWorkspaceViewProps {
  area: OrderAreaKey;
  onRegisterExporter?: (fn: (() => void) | null) => void;
}

const SUB_FILTERS: Array<{ key: PoSubFilter; label: string }> = [
  { key: 'main', label: 'All active' },
  { key: 'late', label: 'Past due' },
  { key: 'services', label: 'Services' },
  { key: 'amoscheck', label: 'AMOS vs Oracle' },
  { key: 'amosmissing', label: 'AMOS not in Oracle' },
  { key: 'void', label: 'Cancelled' },
];

const OPTIONAL_COLUMNS: Array<{ key: OptionalColumnKey; label: string }> = [
  { key: 'ship', label: 'Ship' },
  { key: 'amos', label: 'AMOS #' },
  { key: 'supplier', label: 'Supplier' },
  { key: 'account', label: 'Account' },
  { key: 'status', label: 'Status' },
  { key: 'date', label: 'Date' },
];

export const OrgWorkspaceView: React.FC<OrgWorkspaceViewProps> = ({
  area,
  onRegisterExporter,
}) => {
  const {
    rows,
    selectedShips,
    dateRange,
    workspaceTab,
    setWorkspaceTab,
    subFilter,
    setSubFilter,
    query,
    setQuery,
    searchScope,
    setSearchScope,
    selectedAccounts,
    setSelectedAccounts,
    selectedStatuses,
    setSelectedStatuses,
    owner,
    setOwner,
    amosStatus,
    setAmosStatus,
    drill,
    sort,
    density,
    setDensity,
    structure,
    focusPo,
    drillToPos,
    showToast,
    hiddenColumns,
    toggleColumn,
    resetColumns,
  } = usePoStore();

  const searchRef = useRef<HTMLInputElement>(null);
  const [ledgerMode, setLedgerMode] = useState<LedgerMode>('months');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);
  const [colsMenuOpen, setColsMenuOpen] = useState(false);
  const colsMenuRef = useRef<HTMLDivElement>(null);

  // Keyboard "/" focuses search from anywhere
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      if (workspaceTab !== 'orders') setWorkspaceTab('orders');
      setTimeout(() => searchRef.current?.focus(), 0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [workspaceTab, setWorkspaceTab]);

  useEffect(() => {
    if (!statusMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (statusMenuRef.current && !statusMenuRef.current.contains(e.target as Node)) {
        setStatusMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [statusMenuOpen]);

  useEffect(() => {
    if (!colsMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (colsMenuRef.current && !colsMenuRef.current.contains(e.target as Node)) {
        setColsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [colsMenuOpen]);

  // Filtered POs
  const filteredResult = useMemo(
    () =>
      filterAndSortPos(rows, {
        area,
        subFilter,
        ships: selectedShips,
        range: dateRange,
        query,
        searchScope,
        selectedAccounts,
        selectedStatuses,
        owner,
        amosStatus,
        drill,
        sort,
      }),
    [
      rows,
      area,
      subFilter,
      selectedShips,
      dateRange,
      query,
      searchScope,
      selectedAccounts,
      selectedStatuses,
      owner,
      amosStatus,
      drill,
      sort,
    ]
  );

  // Filter dropdown options derived from scoped area rows
  const filterOptions = useMemo(() => {
    const scoped = scopeRows(rows, selectedShips, dateRange);
    const inArea = scoped.filter((r) => !r.amosOnly && (r.area[area]?.codes.length || 0) > 0);
    const acctCounts = new Map<string, number>();
    const statusSet = new Set<string>();
    const owners = new Set<string>();
    const amosStatuses = new Set<string>();

    for (const r of inArea) {
      statusSet.add(r.status);
      if (r.owner) owners.add(r.owner);
      if (r.amosStatus) amosStatuses.add(r.amosStatus);
      const nats = new Set((r.area[area]?.codes || []).map(naturalOfAccount).filter(Boolean));
      for (const n of nats) acctCounts.set(n, (acctCounts.get(n) || 0) + 1);
    }

    const accounts: AccountOption[] = [...acctCounts.entries()]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([code, count]) => ({
        code,
        desc: accountDescription(code, structure),
        count,
      }));

    const statuses = [...statusSet].sort();
    return {
      accounts,
      statuses,
      pendingStatuses: statuses.filter(isPendingStatus),
      otherStatuses: statuses.filter((st) => !isPendingStatus(st)),
      owners: [...owners].sort(),
      amosStatuses: [...amosStatuses].sort(),
      subCounts: {
        main: inArea.filter((r) => !r.isVoid).length,
        late: inArea.filter((r) => Boolean(r.late[area])).length,
        services: inArea.filter((r) => r.service.length > 0 && !r.isVoid).length,
        amoscheck: inArea.filter((r) => r.amosDiff.length > 0).length,
        amosmissing: scoped.filter((r) => r.amosOnly).length,
        void: inArea.filter((r) => r.isVoid || (r.area[area]?.void || 0) !== 0).length,
      },
    };
  }, [rows, selectedShips, dateRange, area, structure]);

  const dashboard = useMemo(
    () =>
      workspaceTab === 'dashboard'
        ? computeOrgDashboard(rows, area, selectedShips, dateRange, structure)
        : null,
    [workspaceTab, rows, area, selectedShips, dateRange, structure]
  );

  const ledger = useMemo(
    () =>
      workspaceTab === 'ledger'
        ? computeSpendLedger(rows, area, selectedShips, dateRange, structure, ledgerMode)
        : null,
    [workspaceTab, rows, area, selectedShips, dateRange, structure, ledgerMode]
  );

  const capex = useMemo(
    () =>
      workspaceTab === 'capex' && area === 'capital'
        ? computeCapexByProject(rows, selectedShips, dateRange)
        : null,
    [workspaceTab, area, rows, selectedShips, dateRange]
  );

  const handleExportCurrentView = useCallback(() => {
    if (workspaceTab === 'ledger' && ledger) {
      exportSpendLedgerToExcel(ledger, `CEL_Spend_Ledger_${area}.xlsx`);
      return;
    }
    if (workspaceTab === 'capex' && capex) {
      exportCapexToExcel(capex);
      return;
    }
    const keys = filteredResult.items.map((x) => x.po.key);
    const list = resolveExportRows(rows, keys);
    if (!list.length) {
      showToast('No orders match the current view to export');
      return;
    }
    exportPosToExcel(list, structure, `CEL_PO_Finder_${area}.xlsx`);
  }, [workspaceTab, ledger, capex, filteredResult.items, rows, structure, area, showToast]);

  useEffect(() => {
    onRegisterExporter?.(handleExportCurrentView);
    return () => onRegisterExporter?.(null);
  }, [onRegisterExporter, handleExportCurrentView]);

  const areaTitle = useMemo(() => {
    if (area === 'o90') return '90 · Environmental Offloads';
    if (area === 'capital') return 'CapEx — Capital & Projects';
    if (area === 'others') return 'Other Orgs';
    const code = area.slice(1);
    const name = structure.orgs[code]?.name || '';
    return `${code}${name ? ` · ${name}` : ''}`;
  }, [area, structure]);

  const tabs: Array<{ key: WorkspaceSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> =
    area === 'capital'
      ? [
          { key: 'orders', label: 'Purchase orders', icon: List },
          { key: 'dashboard', label: 'Dashboard & drivers', icon: BarChart3 },
          { key: 'capex', label: 'CapEx by project', icon: FolderKanban },
        ]
      : [
          { key: 'orders', label: 'Purchase orders', icon: List },
          { key: 'dashboard', label: 'Dashboard & drivers', icon: BarChart3 },
          { key: 'ledger', label: 'Spend by account & month', icon: Table2 },
        ];

  const totalShownUsd = useMemo(
    () => filteredResult.items.reduce((s, x) => s + x.amount, 0),
    [filteredResult.items]
  );

  return (
    <div
      className={
        workspaceTab === 'orders'
          ? 'flex min-h-0 flex-1 flex-col gap-1.5'
          : 'space-y-2.5'
      }
    >
      {/* Workspace Header + Inline Count + Segmented Sub-Tab Switcher (single row) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2 className="text-[16.5px] font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
            {areaTitle}
          </h2>
          {workspaceTab === 'orders' && (
            <span
              className="text-[12.5px] font-medium tabular-nums"
              style={{ color: 'var(--ink-2)' }}
            >
              {filteredResult.items.length.toLocaleString()}{' '}
              {filteredResult.items.length === 1 ? 'order' : 'orders'} ·{' '}
              {formatUsd(totalShownUsd)}
            </span>
          )}
          {filteredResult.crossOrgActive && workspaceTab === 'orders' && (
            <span className="text-[12px] font-medium" style={{ color: 'var(--accent)' }}>
              All orgs
            </span>
          )}
        </div>

        <div className="no-print studio-inset inline-flex rounded-xl p-0.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = workspaceTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setWorkspaceTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors ${
                  active ? 'studio-tab-active font-semibold' : ''
                }`}
                style={{
                  background: active ? undefined : 'transparent',
                  color: active ? undefined : 'var(--ink-3)',
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== TAB 1: PURCHASE ORDERS ==================== */}
      {workspaceTab === 'orders' && (
        <div className="flex min-h-0 flex-1 flex-col gap-1.5">
          {/* Sub-filter pills + density toggle */}
          <div className="no-print flex shrink-0 flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1">
              {SUB_FILTERS.map((sf) => {
                const active = subFilter === sf.key;
                const count = filterOptions.subCounts[sf.key];
                return (
                  <button
                    key={sf.key}
                    type="button"
                    onClick={() => setSubFilter(sf.key)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-medium ${
                      active ? 'studio-pill-active' : 'studio-pill-btn'
                    } ${!active && count === 0 ? 'opacity-55 hover:opacity-90' : ''}`}
                  >
                    <span
                      style={
                        !active && sf.key === 'void'
                          ? { color: 'var(--st-red-fg)' }
                          : undefined
                      }
                    >
                      {sf.label}
                    </span>
                    <span
                      className="rounded-full px-1.5 py-0.2 text-[11px] font-medium tabular-nums"
                      style={{
                        background: active
                          ? 'rgba(255, 255, 255, 0.16)'
                          : 'var(--surface-2)',
                        color: active
                          ? '#FFFFFF'
                          : sf.key === 'void' && count > 0
                          ? 'var(--st-red-fg)'
                          : 'var(--ink-3)',
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              className="studio-inset inline-flex rounded-lg p-0.5"
              title="Row density"
            >
              <button
                type="button"
                onClick={() => setDensity('comfortable')}
                className={`rounded-lg px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                  density === 'comfortable' ? 'studio-tab-active font-semibold' : ''
                }`}
                style={{
                  background: density === 'comfortable' ? undefined : 'transparent',
                  color: density === 'comfortable' ? undefined : 'var(--ink-3)',
                }}
              >
                Comfortable
              </button>
              <button
                type="button"
                onClick={() => setDensity('compact')}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11.5px] font-medium transition-colors ${
                  density === 'compact' ? 'studio-tab-active font-semibold' : ''
                }`}
                style={{
                  background: density === 'compact' ? undefined : 'transparent',
                  color: density === 'compact' ? undefined : 'var(--ink-3)',
                }}
              >
                <Rows3 className="h-3 w-3" />
                Compact
              </button>
            </div>
          </div>

          {/* Compact 32px Toolbar */}
          <div className="no-print studio-panel flex shrink-0 flex-wrap items-center gap-1.5 rounded-xl p-1.5">
            {/* Org-Scoped Table Search Box — elevated focal control (D17) */}
            <div
              className="studio-inset flex h-8 min-w-[200px] flex-1 items-center gap-2 rounded-lg border px-2.5"
              style={{ background: 'var(--surface)', borderColor: 'var(--border-strong)' }}
            >
              <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  filteredResult.crossOrgActive
                    ? 'Filter these cross-org results: PO #, AMOS #, title, supplier… (/)'
                    : 'Search this org: PO #, AMOS #, title, supplier, part #… (/)'
                }
                className="w-full bg-transparent text-[12.5px] outline-none"
                style={{ color: 'var(--ink)' }}
              />
            </div>

            {/* Search In */}
            <div className="relative">
              <select
                aria-label="Search scope"
                value={searchScope}
                onChange={(e) => setSearchScope(e.target.value as 'all' | 'items')}
                className="studio-select h-8 rounded-lg border px-2.5 text-[12px] font-medium"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                <option value="all">PO + lines</option>
                <option value="items">Line items only</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 opacity-70"
                style={{ color: 'var(--ink-2)' }}
              />
            </div>

            {/* Excel-style Multi-select Account Picker */}
            <AccountPicker
              options={filterOptions.accounts}
              selected={selectedAccounts}
              onChange={setSelectedAccounts}
            />

            {/* Multi-select Oracle Status with All Pending group */}
            {(() => {
              const hasPendingSentinel = selectedStatuses.includes(STATUS_PENDING_GROUP);
              const pendingList = filterOptions.pendingStatuses;
              const otherList = filterOptions.otherStatuses;
              const effectiveSet = new Set<string>();
              if (hasPendingSentinel) {
                for (const st of pendingList) effectiveSet.add(st);
              }
              for (const st of selectedStatuses) {
                if (st !== STATUS_PENDING_GROUP) effectiveSet.add(st);
              }

              const isAllPendingExact =
                hasPendingSentinel ||
                (pendingList.length > 0 &&
                  effectiveSet.size === pendingList.length &&
                  pendingList.every((st) => effectiveSet.has(st)));
              const allPendingChecked =
                hasPendingSentinel ||
                (pendingList.length > 0 && pendingList.every((st) => effectiveSet.has(st)));
              const somePendingChecked =
                !allPendingChecked && pendingList.some((st) => effectiveSet.has(st));

              const normalizeNext = (nextSet: Set<string>) => {
                if (nextSet.size === 0 || nextSet.size === filterOptions.statuses.length) {
                  setSelectedStatuses([]);
                  return;
                }
                if (
                  pendingList.length > 0 &&
                  nextSet.size === pendingList.length &&
                  pendingList.every((st) => nextSet.has(st))
                ) {
                  setSelectedStatuses([STATUS_PENDING_GROUP]);
                  return;
                }
                setSelectedStatuses([...nextSet]);
              };

              const toggleOneStatus = (st: string) => {
                const next = new Set(effectiveSet);
                if (next.has(st)) next.delete(st);
                else next.add(st);
                normalizeNext(next);
              };

              const togglePendingGroup = () => {
                const next = new Set(effectiveSet);
                if (allPendingChecked) {
                  for (const st of pendingList) next.delete(st);
                  normalizeNext(next);
                } else {
                  if (next.size === 0) {
                    setSelectedStatuses([STATUS_PENDING_GROUP]);
                    return;
                  }
                  for (const st of pendingList) next.add(st);
                  normalizeNext(next);
                }
              };

              const statusBtnLabel =
                selectedStatuses.length === 0
                  ? 'All statuses'
                  : isAllPendingExact
                  ? 'All pending'
                  : effectiveSet.size === 1
                  ? formatStatus([...effectiveSet][0])
                  : `${effectiveSet.size} statuses`;

              return (
                <div className="relative" ref={statusMenuRef}>
                  <button
                    type="button"
                    aria-expanded={statusMenuOpen}
                    onClick={() => setStatusMenuOpen((v) => !v)}
                    className="flex h-8 min-w-[128px] items-center justify-between gap-2 rounded-lg border px-2.5 text-[12px] font-medium transition-colors"
                    style={{
                      background: selectedStatuses.length ? 'var(--pill-active-bg)' : 'var(--surface)',
                      borderColor: selectedStatuses.length ? 'var(--pill-active-bd)' : 'var(--border)',
                      color: selectedStatuses.length ? '#FFFFFF' : 'var(--ink)',
                    }}
                  >
                    <span className="truncate">{statusBtnLabel}</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  </button>
                  {statusMenuOpen && (
                    <div className="studio-popover absolute left-0 z-40 mt-1.5 w-68 rounded-xl p-2">
                      <div className="mb-1.5 flex items-center justify-between px-1.5 text-[12px]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedStatuses([STATUS_PENDING_GROUP])}
                            className="font-semibold hover:underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            All pending
                          </button>
                          <span style={{ color: 'var(--border-strong)' }}>·</span>
                          <button
                            type="button"
                            onClick={() => setSelectedStatuses([])}
                            className="font-medium hover:underline"
                            style={{ color: 'var(--ink-2)' }}
                          >
                            All statuses
                          </button>
                        </div>
                      </div>

                      <div className="max-h-64 space-y-0.5 overflow-y-auto">
                        {/* Pending Group */}
                        <label
                          className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12px] font-semibold hover:bg-black/5 dark:hover:bg-white/5"
                          style={{ background: 'var(--canvas)', color: 'var(--ink)' }}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={allPendingChecked}
                              ref={(el) => {
                                if (el) el.indeterminate = somePendingChecked;
                              }}
                              onChange={togglePendingGroup}
                            />
                            <span>All pending</span>
                          </span>
                          <span className="text-[11px] font-normal tabular-nums" style={{ color: 'var(--ink-3)' }}>
                            {pendingList.length}
                          </span>
                        </label>

                        <div className="space-y-0.5 pl-3">
                          {pendingList.map((st) => {
                            const active = hasPendingSentinel || effectiveSet.has(st);
                            return (
                              <label
                                key={st}
                                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-[12px] hover:bg-black/5 dark:hover:bg-white/5"
                              >
                                <input
                                  type="checkbox"
                                  checked={active}
                                  onChange={() => toggleOneStatus(st)}
                                />
                                <span style={{ color: 'var(--ink)' }}>{formatStatus(st)}</span>
                              </label>
                            );
                          })}
                          {pendingList.length === 0 && (
                            <div className="px-2 py-1 text-[11px]" style={{ color: 'var(--ink-3)' }}>
                              No pending statuses in this org
                            </div>
                          )}
                        </div>

                        {/* Closed & Cancelled Group */}
                        {otherList.length > 0 && (
                          <div className="mt-1.5 border-t pt-1.5" style={{ borderColor: 'var(--border)' }}>
                            <div
                              className="px-2 pb-1 text-[11px] font-semibold tracking-wider uppercase"
                              style={{ color: 'var(--ink-3)' }}
                            >
                              Closed &amp; cancelled
                            </div>
                            {otherList.map((st) => {
                              const active = effectiveSet.has(st);
                              return (
                                <label
                                  key={st}
                                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-[12px] hover:bg-black/5 dark:hover:bg-white/5"
                                >
                                  <input
                                    type="checkbox"
                                    checked={active}
                                    onChange={() => toggleOneStatus(st)}
                                  />
                                  <span style={{ color: 'var(--ink-2)' }}>{formatStatus(st)}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Order Owner */}
            <div className="relative">
              <select
                aria-label="Order owner"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                className="studio-select h-8 max-w-[160px] rounded-lg border px-2.5 text-[12px] font-medium"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                <option value="">All owners</option>
                {filterOptions.owners.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 opacity-70"
                style={{ color: 'var(--ink-2)' }}
              />
            </div>

            {/* AMOS Status */}
            {filterOptions.amosStatuses.length > 0 && (
              <div className="relative">
                <select
                  aria-label="AMOS status"
                  value={amosStatus}
                  onChange={(e) => setAmosStatus(e.target.value)}
                  className="studio-select h-8 max-w-[155px] rounded-lg border px-2.5 text-[12px] font-medium"
                  style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  <option value="">All AMOS status</option>
                  <option value="__none">No AMOS match</option>
                  {filterOptions.amosStatuses.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 opacity-70"
                  style={{ color: 'var(--ink-2)' }}
                />
              </div>
            )}

            {/* Column Visibility Popover (PO, Title & USD pinned) */}
            <div className="relative" ref={colsMenuRef}>
              <button
                type="button"
                aria-label="Toggle table columns"
                aria-expanded={colsMenuOpen}
                onClick={() => setColsMenuOpen((v) => !v)}
                className="flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[12px] font-medium transition-colors"
                style={{
                  background: hiddenColumns.length ? 'var(--accent-soft)' : 'var(--surface)',
                  borderColor: hiddenColumns.length ? 'var(--accent-border)' : 'var(--border)',
                  color: hiddenColumns.length ? 'var(--accent)' : 'var(--ink-2)',
                }}
                title="Show or hide optional columns (Oracle PO, Title & USD stay pinned)"
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Columns</span>
              </button>
              {colsMenuOpen && (
                <div className="studio-popover absolute right-0 z-40 mt-1.5 w-48 rounded-xl p-2 text-[12px]">
                  <div className="mb-1 flex items-center justify-between px-1.5">
                    <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                      Columns
                    </span>
                    {hiddenColumns.length > 0 && (
                      <button
                        type="button"
                        onClick={resetColumns}
                        className="text-[11px] font-semibold hover:underline"
                        style={{ color: 'var(--accent)' }}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="space-y-0.5">
                    {OPTIONAL_COLUMNS.map((col) => {
                      const visible = !hiddenColumns.includes(col.key);
                      return (
                        <label
                          key={col.key}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          <input
                            type="checkbox"
                            checked={visible}
                            onChange={() => toggleColumn(col.key)}
                          />
                          <span style={{ color: 'var(--ink)' }}>{col.label}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div
                    className="mt-1.5 border-t px-1.5 pt-1.5 text-[11px]"
                    style={{ borderColor: 'var(--border)', color: 'var(--ink-3)' }}
                  >
                    Pinned: Oracle PO, Title, USD
                  </div>
                </div>
              )}
            </div>
          </div>

          <PoTable
            items={filteredResult.items}
            crossOrgActive={filteredResult.crossOrgActive}
          />
        </div>
      )}

      {/* ==================== TAB 2: DASHBOARD & DRIVERS ==================== */}
      {workspaceTab === 'dashboard' && dashboard && (
        <div className="space-y-4">
          {/* KPI Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <KpiCard
              label="Total Active Spend"
              value={formatShortUsd(dashboard.totalLiveUsd)}
              sub={`${dashboard.livePoCount} POs · avg ${formatShortUsd(dashboard.avgPoUsd)}`}
              onClick={() => drillToPos(area, null, 'main')}
            />
            <KpiCard
              label="Open / Approved"
              value={formatShortUsd(dashboard.openUsd)}
              sub={`${dashboard.openPoCount} orders`}
              onClick={() =>
                drillToPos(
                  area,
                  { label: 'Open / Approved POs', poKeys: dashboard.openPoKeys },
                  'main'
                )
              }
            />
            <KpiCard
              label="Closed / Received"
              value={formatShortUsd(dashboard.closedUsd)}
              sub={`${dashboard.closedPoCount} orders`}
              onClick={() =>
                drillToPos(
                  area,
                  { label: 'Closed / Received', poKeys: dashboard.closedPoKeys },
                  'main'
                )
              }
            />
            <KpiCard
              label="Open Requisitions"
              value={formatShortUsd(dashboard.reqUsd)}
              sub={`${dashboard.reqCount} reqs`}
              onClick={() =>
                drillToPos(
                  area,
                  { label: 'Open Requisitions', poKeys: dashboard.reqPoKeys },
                  'main'
                )
              }
            />
            <KpiCard
              label="Past Due"
              value={String(dashboard.pastDueCount)}
              sub={formatShortUsd(dashboard.pastDueUsd)}
              tone="amber"
              onClick={() => drillToPos(area, null, 'late')}
            />
            <KpiCard
              label="Cancelled"
              value={String(dashboard.cancelledCount)}
              sub={formatShortUsd(dashboard.cancelledUsd)}
              tone="red"
              onClick={() => drillToPos(area, null, 'void')}
            />
          </div>

          {/* What Drives the Spend + Top 6 Largest POs */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="studio-panel rounded-xl p-4">
              <h3 className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                What drives the spend
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-[13px]" style={{ color: 'var(--ink-2)' }}>
                {dashboard.narrative.map((line, i) => (
                  <li key={i} className="flex gap-2">
                    <span style={{ color: 'var(--accent)' }}>•</span>
                    <span>{line}</span>
                  </li>
                ))}
                {!dashboard.narrative.length && (
                  <li style={{ color: 'var(--ink-3)' }}>No active spend in this scope.</li>
                )}
              </ul>

              {/* Monthly Spend Bars */}
              {dashboard.byMonth.length > 0 && (
                <div className="mt-5">
                  <div className="mb-2 text-[11px] font-semibold tracking-wider uppercase" style={{ color: 'var(--ink-3)' }}>
                    Monthly PO Spend
                  </div>
                  <div className="flex h-40 items-end gap-1 overflow-x-auto pb-1">
                    {(() => {
                      const maxM = Math.max(...dashboard.byMonth.map((m) => m.usd), 1);
                      const years = new Set(dashboard.byMonth.map((m) => m.month.slice(0, 4)));
                      const singleYear = years.size === 1;
                      const needScroll = dashboard.byMonth.length > 12;
                      return dashboard.byMonth.map((m) => {
                        const pct = Math.max(4, Math.round((m.usd / maxM) * 100));
                        const fullLabel = monthLabel(m.month);
                        const shortLabel = singleYear ? fullLabel.split(' ')[0] : fullLabel;
                        return (
                          <button
                            key={m.month}
                            type="button"
                            onClick={() =>
                              drillToPos(area, {
                                label: `Month ${fullLabel}`,
                                month: m.month,
                              })
                            }
                            className={`group flex flex-1 flex-col items-center gap-1 ${
                              needScroll ? 'min-w-[38px]' : 'min-w-0'
                            }`}
                            title={`${fullLabel}: ${formatUsd(m.usd)} (${m.pos} ${m.pos === 1 ? 'PO' : 'POs'})`}
                          >
                            <span
                              className="max-w-full truncate text-[11px] font-medium tabular-nums transition-colors group-hover:opacity-100"
                              style={{ color: 'var(--ink-2)' }}
                            >
                              {formatShortUsd(m.usd)}
                            </span>
                            <div className="flex h-24 w-full items-end px-0.5">
                              <div
                                className="w-full rounded-t-md transition-opacity group-hover:opacity-80"
                                style={{
                                  height: `${pct}%`,
                                  background: 'var(--accent)',
                                }}
                              />
                            </div>
                            <span
                              className="truncate text-[11px] tabular-nums"
                              style={{ color: 'var(--ink-3)' }}
                            >
                              {shortLabel}
                            </span>
                          </button>
                        );
                      });
                    })()}
                  </div>
                </div>
              )}
            </div>

            {/* Top 6 Largest POs */}
            <div className="studio-panel rounded-xl p-4">
              <h3 className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
                Top 6 largest orders
              </h3>
              <div className="studio-divide-y mt-2.5">
                {dashboard.top6Pos.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => focusPo(r.key)}
                    className="flex w-full items-center justify-between gap-3 py-2 text-left transition-colors hover:opacity-80"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-[12px] font-bold" style={{ color: 'var(--accent)' }}>
                          {r.po}
                        </span>
                        <span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>
                          {shipName(r.vessel)}
                        </span>
                      </div>
                      <div className="truncate text-[12.5px] font-medium" style={{ color: 'var(--ink)' }}>
                        {r.title}
                      </div>
                      <div className="truncate text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
                        {r.supplier}
                      </div>
                    </div>
                    <span className="font-mono-code shrink-0 text-[13px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {formatUsd(r.area[area]?.live || r.live)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Driver Breakdowns Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <RankedCard
              title="Top Suppliers"
              items={dashboard.topSuppliers}
              onPick={(it) => drillToPos(area, { label: `Supplier: ${it.label}`, supplier: it.label })}
            />
            <RankedCard
              title="Top Accounts"
              items={dashboard.topAccounts}
              onPick={(it) => drillToPos(area, { label: `Account ${it.key}`, account: it.key })}
            />
            <RankedCard
              title="Requisitioners"
              items={dashboard.topRequesters}
              onPick={(it) => drillToPos(area, { label: `Requisitioner: ${it.label}`, requester: it.label })}
            />
            <RankedCard
              title="Buyers"
              items={dashboard.topBuyers}
              onPick={(it) => drillToPos(area, { label: `Buyer: ${it.label}`, buyer: it.label })}
            />
            <RankedCard
              title="Order Owners (AMOS code)"
              items={dashboard.byOwner}
              onPick={(it) => drillToPos(area, { label: `Owner: ${it.label}`, poKeys: it.poKeys })}
            />
            {dashboard.topProjects.length > 0 ? (
              <RankedCard
                title="Top Projects"
                items={dashboard.topProjects}
                onPick={(it) => drillToPos(area, { label: `Project ${it.label}`, project: it.label })}
              />
            ) : (
              <RankedCard
                title={dashboard.topApprovers.length ? 'Final Approvers' : 'Workflow Statuses'}
                items={dashboard.topApprovers.length ? dashboard.topApprovers : dashboard.byStatus}
                onPick={(it) => drillToPos(area, { label: it.label, poKeys: it.poKeys })}
              />
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SPEND LEDGER ==================== */}
      {workspaceTab === 'ledger' && ledger && (
        <div className="space-y-3">
          <div className="no-print flex flex-wrap items-center justify-between gap-2">
            <div className="studio-inset inline-flex rounded-xl p-0.5">
              {([
                ['months', 'Months'],
                ['ships', 'Ships'],
                ['compare', 'Compare ships (/mo)'],
              ] as const).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setLedgerMode(m)}
                  className={`rounded-lg px-3 py-1 text-[12px] font-medium transition-colors ${
                    ledgerMode === m ? 'studio-tab-active font-semibold' : ''
                  }`}
                  style={{
                    background: ledgerMode === m ? undefined : 'transparent',
                    color: ledgerMode === m ? undefined : 'var(--ink-3)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => exportSpendLedgerToExcel(ledger, `CEL_Spend_Ledger_${area}.xlsx`)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            >
              <Download className="h-3.5 w-3.5" />
              Export ledger
            </button>
          </div>

          <div
            className="overflow-x-auto rounded-xl border"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <table className="w-full border-separate border-spacing-0 text-[12px]">
              <thead>
                <tr style={{ background: 'var(--surface-2)' }}>
                  <th
                    className="sticky left-0 z-20 min-w-[260px] border-r border-b px-3 py-2 text-left font-bold"
                    style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--ink-2)' }}
                  >
                    Account / RCG Group
                  </th>
                  {ledger.columns.map((c) => (
                    <th
                      key={c.key}
                      className="min-w-[84px] border-b px-2.5 py-2 text-right font-mono-code font-bold"
                      style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--ink-2)' }}
                    >
                      {c.label}
                    </th>
                  ))}
                  <th
                    className="sticky right-0 z-20 min-w-[100px] border-b border-l px-3 py-2 text-right font-mono-code font-bold"
                    style={{
                      background: 'var(--surface-2)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                      boxShadow: '-4px 0 8px -4px rgba(15, 37, 68, 0.12)',
                    }}
                  >
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {ledger.groups.map((g) => {
                  const collapsed = Boolean(collapsedGroups[g.name]);
                  return (
                    <React.Fragment key={g.name}>
                      <tr
                        className="cursor-pointer font-bold"
                        style={{ background: 'var(--canvas)' }}
                        onClick={() =>
                          setCollapsedGroups((prev) => ({ ...prev, [g.name]: !prev[g.name] }))
                        }
                      >
                        <td
                          className="sticky left-0 z-10 border-t border-r px-3 py-2"
                          style={{ background: 'var(--canvas)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                            {g.name}
                            <span className="text-[11px] font-normal" style={{ color: 'var(--ink-3)' }}>
                              ({g.rows.length})
                            </span>
                          </span>
                        </td>
                        {ledger.columns.map((c) => {
                          const cell = g.colTotals[c.key];
                          return (
                            <td
                              key={c.key}
                              className="border-t px-2.5 py-2 text-right font-mono-code tabular-nums"
                              style={{ borderColor: 'var(--border)', color: 'var(--ink-2)' }}
                            >
                              {cell ? formatShortUsd(cell.usd) : '—'}
                            </td>
                          );
                        })}
                        <td
                          className="sticky right-0 z-10 border-t border-l px-3 py-2 text-right font-mono-code tabular-nums"
                          style={{
                            background: 'var(--canvas)',
                            borderColor: 'var(--border)',
                            color: 'var(--ink)',
                            boxShadow: '-4px 0 8px -4px rgba(15, 37, 68, 0.12)',
                          }}
                        >
                          {formatUsd(g.totalUsd)}
                        </td>
                      </tr>

                      {!collapsed &&
                        g.rows.map((r) => (
                          <tr
                            key={r.nat}
                            className="transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                          >
                            <td
                              className="sticky left-0 z-10 border-t border-r px-3 py-1.5"
                              style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  drillToPos(area, {
                                    label: `${r.nat} ${r.desc}`,
                                    account: r.nat,
                                    poKeys: r.totalPoKeys,
                                  })
                                }
                                className="flex items-baseline gap-2 text-left hover:underline"
                              >
                                <span className="font-mono-code font-semibold" style={{ color: 'var(--accent)' }}>
                                  {r.nat}
                                </span>
                                <span className="truncate" style={{ color: 'var(--ink-2)' }}>
                                  {r.desc}
                                </span>
                              </button>
                            </td>
                            {ledger.columns.map((c) => {
                              const cell = r.cells[c.key];
                              const intensity =
                                cell && ledger.maxCellUsd > 0
                                  ? Math.min(0.28, (cell.usd / ledger.maxCellUsd) * 0.28 + 0.04)
                                  : 0;
                              return (
                                <td
                                  key={c.key}
                                  className="border-t px-2.5 py-1.5 text-right font-mono-code tabular-nums"
                                  style={{
                                    borderColor: 'var(--border)',
                                    background: intensity
                                      ? `rgba(13, 110, 253, ${intensity.toFixed(3)})`
                                      : undefined,
                                  }}
                                >
                                  {cell ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        drillToPos(area, {
                                          label: `${r.nat} · ${c.label}`,
                                          poKeys: cell.poKeys,
                                        })
                                      }
                                      className="hover:underline"
                                      style={{ color: 'var(--ink)' }}
                                      title={`${formatUsd(cell.usd)} (${cell.pos} ${cell.pos === 1 ? 'PO' : 'POs'})`}
                                    >
                                      {formatShortUsd(cell.usd)}
                                    </button>
                                  ) : (
                                    <span style={{ color: 'var(--ink-3)' }}>·</span>
                                  )}
                                </td>
                              );
                            })}
                            <td
                              className="sticky right-0 z-10 border-t border-l px-3 py-1.5 text-right font-mono-code font-semibold tabular-nums"
                              style={{
                                background: 'var(--surface)',
                                borderColor: 'var(--border)',
                                color: 'var(--ink)',
                                boxShadow: '-4px 0 8px -4px rgba(15, 37, 68, 0.12)',
                              }}
                            >
                              {formatUsd(r.totalUsd)}
                            </td>
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="font-bold" style={{ background: 'var(--surface-2)' }}>
                  <td
                    className="sticky left-0 z-10 border-t-2 border-r px-3 py-2"
                    style={{ background: 'var(--surface-2)', borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
                  >
                    Grand Total ({ledger.grandTotalPos} {ledger.grandTotalPos === 1 ? 'PO' : 'POs'})
                  </td>
                  {ledger.columns.map((c) => {
                    const cell = ledger.grandColTotals[c.key];
                    return (
                      <td
                        key={c.key}
                        className="border-t-2 px-2.5 py-2 text-right font-mono-code tabular-nums"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
                      >
                        {cell ? formatShortUsd(cell.usd) : '—'}
                      </td>
                    );
                  })}
                  <td
                    className="sticky right-0 z-10 border-t-2 border-l px-3 py-2 text-right font-mono-code tabular-nums"
                    style={{
                      background: 'var(--surface-2)',
                      borderColor: 'var(--border-strong)',
                      color: 'var(--ink)',
                      boxShadow: '-4px 0 8px -4px rgba(15, 37, 68, 0.12)',
                    }}
                  >
                    {formatUsd(ledger.grandTotalUsd)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: CAPEX BY PROJECT ==================== */}
      {workspaceTab === 'capex' && capex && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <KpiCard label="Total CapEx" value={formatShortUsd(capex.totalUsd)} sub={`${capex.totalPos} POs`} />
            <KpiCard label="Hotel Tech (est.)" value={formatShortUsd(capex.htUsd)} sub="3033 TGSC / HT" tone="blue" />
            <KpiCard label="Refurbishment (est.)" value={formatShortUsd(capex.rfUsd)} sub="3033 RFBC / REVT" tone="violet" />
            <KpiCard label="Marine CapEx" value={formatShortUsd(capex.marineUsd)} sub="5 Marine orgs" tone="green" />
            <KpiCard
              label="Flags"
              value={`${capex.carWithoutProject.length} / ${capex.capexWithAmos.length}`}
              sub="CAR no proj · With AMOS #"
              tone="amber"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {capex.carWithoutProject.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    drillToPos('capital', {
                      label: `CAR without Project # (${capex.carWithoutProject.length})`,
                      crossOrg: true,
                      poKeys: capex.carWithoutProject.map((r) => r.key),
                    })
                  }
                  className="st-pill st-amber cursor-pointer"
                >
                  {capex.carWithoutProject.length} CAR orders without Project # →
                </button>
              )}
              {capex.capexWithAmos.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    drillToPos('capital', {
                      label: `CapEx with AMOS # (${capex.capexWithAmos.length})`,
                      poKeys: capex.capexWithAmos.map((r) => r.key),
                    })
                  }
                  className="st-pill st-blue cursor-pointer"
                >
                  {capex.capexWithAmos.length} CapEx POs with AMOS # →
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => exportCapexToExcel(capex)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-semibold"
              style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            >
              <Download className="h-3.5 w-3.5" />
              Export CapEx
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border" style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}>
            <table className="w-full border-collapse text-[12.5px]">
              <thead>
                <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
                  <th className="px-3 py-2 text-left font-bold" style={{ color: 'var(--ink-2)' }}>Project #</th>
                  <th className="px-3 py-2 text-left font-bold" style={{ color: 'var(--ink-2)' }}>Sample Title</th>
                  <th className="px-3 py-2 text-left font-bold" style={{ color: 'var(--ink-2)' }}>Best Guess</th>
                  <th className="px-3 py-2 text-left font-bold" style={{ color: 'var(--ink-2)' }}>Orgs / Ships</th>
                  <th className="px-3 py-2 text-right font-bold" style={{ color: 'var(--ink-2)' }}>POs</th>
                  <th className="px-3 py-2 text-right font-bold" style={{ color: 'var(--ink-2)' }}>Total USD</th>
                </tr>
              </thead>
              <tbody>
                {capex.projects.map((p) => (
                  <tr
                    key={p.project}
                    onClick={() =>
                      drillToPos('capital', {
                        label: `Project ${p.project}`,
                        poKeys: p.poKeys,
                      })
                    }
                    className="cursor-pointer border-t transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <td className="px-3 py-2 font-mono-code font-bold" style={{ color: 'var(--accent)' }}>
                      {p.project}
                    </td>
                    <td className="max-w-[320px] truncate px-3 py-2" style={{ color: 'var(--ink)' }}>
                      {p.titleHint}
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`st-pill ${
                          p.split === 'ht'
                            ? 'st-blue'
                            : p.split === 'rf'
                            ? 'st-violet'
                            : p.split === 'marine'
                            ? 'st-green'
                            : 'st-neutral'
                        }`}
                      >
                        {p.split === 'ht'
                          ? 'Hotel Tech'
                          : p.split === 'rf'
                          ? 'Refurbishment'
                          : p.split === 'marine'
                          ? 'Marine'
                          : 'Unclear'}
                      </span>
                      <div className="mt-0.5 text-[11px]" style={{ color: 'var(--ink-3)' }}>
                        {p.why}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-[12px]" style={{ color: 'var(--ink-2)' }}>
                      <div className="font-mono-code">{p.orgCodes.join(', ')}</div>
                      <div className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                        {p.ships.map(shipName).join(', ')}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono-code tabular-nums" style={{ color: 'var(--ink-2)' }}>
                      {p.poCount}
                    </td>
                    <td className="px-3 py-2 text-right font-mono-code font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {formatUsd(p.usd)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  tone?: 'blue' | 'green' | 'amber' | 'violet' | 'red';
  onClick?: () => void;
}> = ({ label, value, sub, tone, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="studio-card-3d flex flex-col items-start rounded-xl p-3.5 text-left"
  >
    <span className="text-[11px] font-semibold tracking-wide uppercase" style={{ color: 'var(--ink-3)' }}>
      {label}
    </span>
    <span
      className="mt-1 text-[20px] font-bold tabular-nums"
      style={{ color: tone ? `var(--st-${tone}-fg)` : 'var(--ink)' }}
    >
      {value}
    </span>
    <span className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-3)' }}>
      {sub}
    </span>
  </button>
);

const RankedCard: React.FC<{
  title: string;
  items: Array<{ key: string; label: string; sublabel?: string; usd: number; pos: number; poKeys: string[] }>;
  onPick: (item: { key: string; label: string; usd: number; pos: number; poKeys: string[] }) => void;
}> = ({ title, items, onPick }) => {
  const max = Math.max(...items.map((x) => x.usd), 1);
  return (
    <div className="studio-panel rounded-xl p-4">
      <h3 className="text-[13.5px] font-semibold" style={{ color: 'var(--ink)' }}>
        {title}
      </h3>
      <div className="mt-2.5 space-y-2">
        {items.map((it) => (
          <button
            key={it.key}
            type="button"
            onClick={() => onPick(it)}
            className="block w-full text-left transition-opacity hover:opacity-80"
          >
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="truncate font-medium" style={{ color: 'var(--ink)' }}>
                {it.label}
                {it.sublabel && (
                  <span className="ml-1.5 font-normal" style={{ color: 'var(--ink-3)' }}>
                    {it.sublabel}
                  </span>
                )}
              </span>
              <span className="shrink-0 font-semibold tabular-nums" style={{ color: 'var(--ink-2)' }}>
                {formatShortUsd(it.usd)} ({it.pos})
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--surface-2)' }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(3, Math.round((it.usd / max) * 100))}%`,
                  background: 'var(--accent)',
                }}
              />
            </div>
          </button>
        ))}
        {!items.length && (
          <p className="text-[12px]" style={{ color: 'var(--ink-3)' }}>
            No entries in scope
          </p>
        )}
      </div>
    </div>
  );
};
