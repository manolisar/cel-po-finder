import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Info,
  Moon,
  Navigation,
  Printer,
  RotateCcw,
  Rows3,
  Search,
  Sidebar,
  Sun,
} from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { scopeRows } from '../engines/searchFilter';
import { formatStatus, formatUsd, shipName } from '../parsers/helpers';
import type { NavAreaKey } from '../types/po';

interface CommandPaletteProps {
  onExportCurrent: () => void;
  onOpenAbout: () => void;
}

const NAV_TARGETS: Array<{ key: NavAreaKey; label: string; keywords: string }> = [
  { key: 'o3017', label: '3017 Marine Deck', keywords: '3017 deck marine' },
  { key: 'o3021', label: '3021 Marine Technical', keywords: '3021 engine marine technical' },
  { key: 'o3031', label: '3031 Electrical', keywords: '3031 electrical eto' },
  { key: 'o3033', label: '3033 Hotel Tech & Refurbishment', keywords: '3033 hotel tech refurb' },
  { key: 'o3036', label: '3036 Riding Crew', keywords: '3036 riding crew' },
  { key: 'o3213', label: '3213 Global Security Operations', keywords: '3213 security' },
  { key: 'o90', label: '90 Environmental Offloads', keywords: '90 environmental offloads 641101 offloading baseline' },
  { key: 'capital', label: 'CapEx (Capital & Projects)', keywords: 'capex capital project car' },
  { key: 'others', label: 'Other Orgs', keywords: 'others' },
  { key: 'gmo', label: 'Tool: OpEx GMO', keywords: 'opex gmo executive summary' },
  { key: 'acheck', label: 'Tool: Account check', keywords: 'account check audit marinecheck' },
  { key: 'cancelled', label: 'Tool: Cancelled', keywords: 'cancelled void not recreated tree' },
  { key: 'structure', label: 'Tool: Account structure', keywords: 'account structure decoder chart' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  onExportCurrent,
  onOpenAbout,
}) => {
  const {
    cmdkOpen,
    setCmdkOpen,
    rows,
    selectedShips,
    dateRange,
    setArea,
    focusPo,
    drillToPos,
    toggleTheme,
    theme,
    density,
    setDensity,
    toggleSidebar,
    resetFilters,
  } = usePoStore();

  const [q, setQ] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdkOpen(!cmdkOpen);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [cmdkOpen, setCmdkOpen]);

  useEffect(() => {
    if (cmdkOpen) {
      setQ('');
      setActiveIdx(0);
    }
  }, [cmdkOpen]);

  const items = useMemo(() => {
    const query = q.trim().toLowerCase();
    const out: Array<{
      id: string;
      group: 'Orders' | 'Navigation' | 'Actions';
      title: string;
      subtitle: string;
      badge?: string;
      run: () => void;
    }> = [];

    // 1. Fleet-wide PO / AMOS search (all orgs)
    if (query.length >= 2 && rows.length) {
      const toks = query.split(/\s+/).filter(Boolean);
      let found = 0;
      const scopedSet = new Set(scopeRows(rows, selectedShips, dateRange).map((r) => r.key));
      const scopedMatchedKeys: string[] = [];

      for (const r of rows) {
        if (toks.every((t) => r.search.includes(t) || r.itemText.includes(t))) {
          if (scopedSet.has(r.key)) {
            scopedMatchedKeys.push(r.key);
          }
          if (found < 8) {
            out.push({
              id: `po:${r.key}`,
              group: 'Orders',
              title: `${r.po}${r.amos ? ` · AMOS ${r.amos}` : ''} — ${r.title}`,
              subtitle: `${shipName(r.vessel)} · ${r.supplier || 'No supplier'} · ${formatStatus(r.status)}`,
              badge: formatUsd(r.isVoid ? r.void : r.live),
              run: () => {
                focusPo(r.key);
                setCmdkOpen(false);
              },
            });
          }
          found++;
        }
      }

      if (scopedMatchedKeys.length > 0) {
        const displayQuery = q.trim();
        out.push({
          id: `po-all:${displayQuery}`,
          group: 'Orders',
          title: `Show all ${scopedMatchedKeys.length} matching ${scopedMatchedKeys.length === 1 ? 'order' : 'orders'} in table`,
          subtitle: `Cross-org table view for “${displayQuery}” — sort, total, filter & export`,
          badge: 'All orgs',
          run: () => {
            drillToPos(null, {
              label: `Search: “${displayQuery}”`,
              crossOrg: true,
              poKeys: scopedMatchedKeys,
            });
            setCmdkOpen(false);
          },
        });
      }
    }

    // 2. Navigation
    for (const nav of NAV_TARGETS) {
      if (!query || nav.label.toLowerCase().includes(query) || nav.keywords.includes(query)) {
        out.push({
          id: `nav:${nav.key}`,
          group: 'Navigation',
          title: nav.label,
          subtitle: 'Switch workspace view',
          run: () => {
            setArea(nav.key);
            setCmdkOpen(false);
          },
        });
      }
    }

    // 3. Actions
    const actions = [
      {
        id: 'act:export',
        title: 'Export current view to Excel',
        subtitle: 'Download .xlsx locally',
        keywords: 'export excel download xlsx',
        run: () => {
          onExportCurrent();
          setCmdkOpen(false);
        },
      },
      {
        id: 'act:theme',
        title: theme === 'dark' ? 'Switch to Day light theme' : 'Switch to Night watch dark theme',
        subtitle: 'Toggle appearance',
        keywords: 'theme dark light night watch',
        run: () => {
          toggleTheme();
          setCmdkOpen(false);
        },
      },
      {
        id: 'act:density',
        title: `Switch table density to ${density === 'comfortable' ? 'Compact' : 'Comfortable'}`,
        subtitle: 'Row height preference',
        keywords: 'density compact comfortable rows',
        run: () => {
          setDensity(density === 'comfortable' ? 'compact' : 'comfortable');
          setCmdkOpen(false);
        },
      },
      {
        id: 'act:sidebar',
        title: 'Toggle collapsible left sidebar',
        subtitle: 'Switch between expanded and icon rail',
        keywords: 'sidebar collapse rail',
        run: () => {
          toggleSidebar();
          setCmdkOpen(false);
        },
      },
      {
        id: 'act:print',
        title: 'Print summary (A4 landscape)',
        subtitle: 'Open browser print dialog',
        keywords: 'print pdf summary',
        run: () => {
          setCmdkOpen(false);
          setTimeout(() => window.print(), 100);
        },
      },
      {
        id: 'act:reset',
        title: 'Reset all filters',
        subtitle: 'Clear search, accounts, status, and drill-downs',
        keywords: 'reset clear filters',
        run: () => {
          resetFilters();
          setCmdkOpen(false);
        },
      },
      {
        id: 'act:about',
        title: 'About CEL PO Finder & credits',
        subtitle: 'Read the app story, capabilities, and creators',
        keywords: 'about credits created by story info version',
        run: () => {
          setCmdkOpen(false);
          onOpenAbout();
        },
      },
    ];

    for (const act of actions) {
      if (!query || act.title.toLowerCase().includes(query) || act.keywords.includes(query)) {
        out.push({
          id: act.id,
          group: 'Actions',
          title: act.title,
          subtitle: act.subtitle,
          run: act.run,
        });
      }
    }

    return out;
  }, [
    q,
    rows,
    selectedShips,
    dateRange,
    theme,
    density,
    onExportCurrent,
    onOpenAbout,
    focusPo,
    drillToPos,
    resetFilters,
    setArea,
    setCmdkOpen,
    setDensity,
    toggleSidebar,
    toggleTheme,
  ]);

  const safeIdx = Math.min(activeIdx, Math.max(0, items.length - 1));

  // Keep keyboard-selected item scrolled into view (Item 13)
  useEffect(() => {
    if (!cmdkOpen) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-cmdk-idx="${safeIdx}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [cmdkOpen, safeIdx, items.length]);

  if (!cmdkOpen) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setCmdkOpen(false);
    } else if (e.key === 'Tab') {
      // Focus trap within the dialog
      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
        'input, button:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(items.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && items[safeIdx]) {
      e.preventDefault();
      items[safeIdx].run();
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-4 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={() => setCmdkOpen(false)}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Quick command palette"
        className="studio-popover w-full max-w-[600px] overflow-hidden rounded-xl"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        {/* Search Input */}
        <div
          className="flex items-center gap-2.5 border-b px-4 py-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-3)' }} />
          <input
            type="text"
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActiveIdx(0);
            }}
            placeholder="Jump to PO #, AMOS #, supplier, org view, or quick action…"
            className="w-full bg-transparent text-[14px] outline-none"
            style={{ color: 'var(--ink)' }}
          />
          <kbd
            className="font-mono-code rounded border px-1.5 py-0.5 text-[11px]"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-3)' }}
          >
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-[420px] overflow-y-auto p-2">
          {items.map((item, idx) => {
            const active = idx === safeIdx;
            const prevGroup = idx > 0 ? items[idx - 1].group : null;
            return (
              <React.Fragment key={item.id}>
                {item.group !== prevGroup && (
                  <div
                    className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider uppercase"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    {item.group}
                  </div>
                )}
                <button
                  type="button"
                  data-cmdk-idx={idx}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={item.run}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink)',
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {item.group === 'Orders' ? (
                      <FileText className="h-4 w-4 shrink-0 opacity-75" />
                    ) : item.group === 'Navigation' ? (
                      <Navigation className="h-4 w-4 shrink-0 opacity-75" />
                    ) : item.id === 'act:export' ? (
                      <Download className="h-4 w-4 shrink-0 opacity-75" />
                    ) : item.id === 'act:theme' ? (
                      theme === 'dark' ? (
                        <Sun className="h-4 w-4 shrink-0 opacity-75" />
                      ) : (
                        <Moon className="h-4 w-4 shrink-0 opacity-75" />
                      )
                    ) : item.id === 'act:density' ? (
                      <Rows3 className="h-4 w-4 shrink-0 opacity-75" />
                    ) : item.id === 'act:sidebar' ? (
                      <Sidebar className="h-4 w-4 shrink-0 opacity-75" />
                    ) : item.id === 'act:print' ? (
                      <Printer className="h-4 w-4 shrink-0 opacity-75" />
                    ) : item.id === 'act:about' ? (
                      <Info className="h-4 w-4 shrink-0 opacity-75" />
                    ) : (
                      <RotateCcw className="h-4 w-4 shrink-0 opacity-75" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold">{item.title}</div>
                      <div className="truncate text-[12px]" style={{ color: 'var(--ink-3)' }}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  {item.badge && (
                    <span className="font-mono-code shrink-0 text-[12px] font-bold tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              </React.Fragment>
            );
          })}
          {!items.length && (
            <div className="py-8 text-center text-[13px]" style={{ color: 'var(--ink-3)' }}>
              No matching orders, views, or actions
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
