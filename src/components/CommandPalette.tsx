import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileText,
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
import { formatStatus, formatUsd, shipName } from '../parsers/helpers';
import type { NavAreaKey } from '../types/po';

interface CommandPaletteProps {
  onExportCurrent: () => void;
}

const NAV_TARGETS: Array<{ key: NavAreaKey; label: string; keywords: string }> = [
  { key: 'o3017', label: '3017 Marine Deck', keywords: '3017 deck marine' },
  { key: 'o3021', label: '3021 Marine Technical', keywords: '3021 engine marine technical' },
  { key: 'o3031', label: '3031 Electrical', keywords: '3031 electrical eto' },
  { key: 'o3033', label: '3033 Hotel Tech & Refurbishment', keywords: '3033 hotel tech refurb' },
  { key: 'o3036', label: '3036 Riding Crew', keywords: '3036 riding crew' },
  { key: 'o3213', label: '3213 Global Security Operations', keywords: '3213 security' },
  { key: 'capital', label: 'CapEx (Capital & Projects)', keywords: 'capex capital project car' },
  { key: 'others', label: 'Other Orgs', keywords: 'others' },
  { key: 'gmo', label: 'Tool: OpEx GMO Executive Summary', keywords: 'opex gmo executive summary' },
  { key: 'acheck', label: 'Tool: Account check (MarineCheck)', keywords: 'account check audit marinecheck' },
  { key: 'cancelled', label: 'Tool: Cancelled (not recreated) Tree', keywords: 'cancelled void not recreated tree' },
  { key: 'structure', label: 'Tool: Account structure & decoder', keywords: 'account structure decoder chart' },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({ onExportCurrent }) => {
  const {
    cmdkOpen,
    setCmdkOpen,
    rows,
    setArea,
    openInspector,
    toggleTheme,
    theme,
    density,
    setDensity,
    toggleSidebar,
    resetFilters,
  } = usePoStore();

  const [q, setQ] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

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

    // 1. Fleet-wide PO / AMOS search
    if (query.length >= 2 && rows.length) {
      const toks = query.split(/\s+/).filter(Boolean);
      let found = 0;
      for (const r of rows) {
        if (toks.every((t) => r.search.includes(t) || r.itemText.includes(t))) {
          out.push({
            id: `po:${r.key}`,
            group: 'Orders',
            title: `${r.po}${r.amos ? ` · AMOS ${r.amos}` : ''} — ${r.title}`,
            subtitle: `${shipName(r.vessel)} · ${r.supplier || 'No supplier'} · ${formatStatus(r.status)}`,
            badge: formatUsd(r.isVoid ? r.void : r.live),
            run: () => {
              openInspector(r.key);
              setCmdkOpen(false);
            },
          });
          found++;
          if (found >= 8) break;
        }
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
    theme,
    density,
    onExportCurrent,
    openInspector,
    resetFilters,
    setArea,
    setCmdkOpen,
    setDensity,
    toggleSidebar,
    toggleTheme,
  ]);

  if (!cmdkOpen) return null;

  const safeIdx = Math.min(activeIdx, Math.max(0, items.length - 1));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setCmdkOpen(false);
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
        className="studio-popover w-full max-w-[600px] overflow-hidden rounded-2xl"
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
            className="font-mono-code rounded border px-1.5 py-0.5 text-[10.5px]"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--ink-3)' }}
          >
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[420px] overflow-y-auto p-2">
          {items.map((item, idx) => {
            const active = idx === safeIdx;
            const prevGroup = idx > 0 ? items[idx - 1].group : null;
            return (
              <React.Fragment key={item.id}>
                {item.group !== prevGroup && (
                  <div
                    className="px-2.5 pt-2 pb-1 text-[10.5px] font-bold tracking-wider uppercase"
                    style={{ color: 'var(--ink-3)' }}
                  >
                    {item.group}
                  </div>
                )}
                <button
                  type="button"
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
                    ) : (
                      <RotateCcw className="h-4 w-4 shrink-0 opacity-75" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold">{item.title}</div>
                      <div className="truncate text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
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
