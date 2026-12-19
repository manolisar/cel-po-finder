import React, { useMemo } from 'react';
import {
  Anchor,
  Building2,
  ClipboardCheck,
  Cpu,
  FolderKanban,
  HardHat,
  Info,
  Layers,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Recycle,
  Shield,
  Wrench,
  XCircle,
  BookOpen,
} from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import type { NavAreaKey, OrderAreaKey, ToolAreaKey } from '../types/po';
import { scopeRows } from '../engines/searchFilter';

interface NavItemDef {
  key: NavAreaKey;
  code: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ORDER_ITEMS: NavItemDef[] = [
  { key: 'o3017', code: '3017', label: 'Marine Deck', icon: Anchor },
  { key: 'o3021', code: '3021', label: 'Marine Technical', icon: Wrench },
  { key: 'o3031', code: '3031', label: 'Electrical', icon: Cpu },
  { key: 'o3033', code: '3033', label: 'Hotel Tech & Refurb.', icon: Building2 },
  { key: 'o3036', code: '3036', label: 'Riding Crew', icon: HardHat },
  { key: 'o3213', code: '3213', label: 'Global Security Ops', icon: Shield },
  { key: 'o90', code: '90', label: 'Environmental Offloads', icon: Recycle },
  { key: 'capital', code: 'CapEx', label: 'Capital & Projects', icon: FolderKanban },
  { key: 'others', code: 'Other', label: 'Other Orgs', icon: Layers },
];

const TOOL_ITEMS: NavItemDef[] = [
  { key: 'gmo', code: 'GMO', label: 'OpEx GMO', icon: PieChart },
  { key: 'acheck', code: 'Check', label: 'Account check', icon: ClipboardCheck },
  { key: 'cancelled', code: 'Canc', label: 'Cancelled', icon: XCircle },
  { key: 'structure', code: 'Chart', label: 'Account structure', icon: BookOpen },
];

interface SidebarProps {
  onOpenAbout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenAbout }) => {
  const {
    rows,
    selectedShips,
    dateRange,
    area,
    setArea,
    sidebarCollapsed,
    toggleSidebar,
    structure,
  } = usePoStore();

  const counts = useMemo(() => {
    const scoped = scopeRows(rows, selectedShips, dateRange);
    const map: Record<string, number> = {};
    const orderKeys: OrderAreaKey[] = [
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
    for (const k of orderKeys) {
      map[k] = scoped.filter((r) => !r.amosOnly && !r.isVoid && (r.area[k]?.codes.length || 0) > 0).length;
    }
    map.cancelled = scoped.filter((r) => r.isVoid && !r.amosOnly).length;
    map.structure = Object.keys(structure.accounts).length;
    return map;
  }, [rows, selectedShips, dateRange, structure]);

  const hasData = rows.length > 0;

  const renderBtn = (item: NavItemDef, isTool = false) => {
    const Icon = item.icon;
    const active = area === item.key;
    const isDanger = item.key === 'cancelled';
    const disabled = !hasData && item.key !== 'structure';
    const count = counts[item.key];
    const isNumericOrg = /^o\d/.test(item.key);
    const orgName =
      isNumericOrg && structure.orgs[item.code]?.name
        ? structure.orgs[item.code].name
        : item.label;

    const activeBg = isDanger ? 'var(--st-red-bg)' : 'var(--accent-soft)';
    const activeFg = isDanger ? 'var(--st-red-fg)' : 'var(--accent)';
    const activeBd = isDanger ? 'var(--st-red-bd)' : 'var(--accent-border)';

    return (
      <button
        key={item.key}
        type="button"
        disabled={disabled}
        onClick={() => setArea(item.key)}
        aria-label={sidebarCollapsed ? `${item.code} ${orgName}` : undefined}
        aria-current={active ? 'page' : undefined}
        title={sidebarCollapsed ? `${item.code} — ${orgName}` : undefined}
        className={`group relative flex w-full items-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
          active ? '' : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
        } ${
          !active && hasData && count === 0 ? 'opacity-55 hover:opacity-90' : ''
        } ${
          sidebarCollapsed
            ? 'flex-col justify-center gap-0.5 px-1 py-2'
            : 'justify-between gap-2 px-2.5 py-2 text-left'
        }`}
        style={{
          background: active ? activeBg : 'transparent',
          color: active ? activeFg : isDanger ? 'var(--st-red-fg)' : 'var(--ink-2)',
          border: active ? `1px solid ${activeBd}` : '1px solid transparent',
        }}
      >
        <div
          className={`flex min-w-0 items-center ${
            sidebarCollapsed ? 'flex-col gap-0.5' : 'gap-2.5'
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          {sidebarCollapsed ? (
            <span className="font-mono-code text-[11px] font-medium leading-tight">
              {item.code}
            </span>
          ) : (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {!isTool && isNumericOrg && (
                  <span
                    className="font-mono-code text-[12px] font-semibold"
                    style={{ color: active ? activeFg : 'var(--ink)' }}
                  >
                    {item.code}
                  </span>
                )}
                <span
                  className={`truncate text-[13px] ${active || isDanger ? 'font-semibold' : 'font-normal'}`}
                  style={{ color: active ? activeFg : isDanger ? 'var(--st-red-fg)' : 'var(--ink)' }}
                >
                  {orgName}
                </span>
              </div>
            </div>
          )}
        </div>

        {!sidebarCollapsed && typeof count === 'number' && (hasData || item.key === 'structure') && (
          <span
            className="shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums"
            style={{
              background: active
                ? 'var(--surface)'
                : isDanger && count > 0
                ? 'var(--st-red-bg)'
                : 'var(--surface-2)',
              color: active ? activeFg : isDanger && count > 0 ? 'var(--st-red-fg)' : 'var(--ink-3)',
            }}
          >
            {count.toLocaleString()}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      className="no-print flex h-full shrink-0 flex-col justify-between rounded-xl p-2 transition-[width] duration-200 studio-panel"
      style={{
        width: sidebarCollapsed ? 84 : 264,
      }}
    >
      <div className="flex-1 space-y-4 overflow-y-auto pr-0.5">
        {/* Orders Section */}
        <div>
          {!sidebarCollapsed && (
            <div
              className="mb-1.5 flex items-center gap-1.5 px-2.5 text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--ink-3)' }}
            >
              <LayoutGrid className="h-3 w-3" />
              Orders
            </div>
          )}
          <div className="space-y-0.5">{ORDER_ITEMS.map((it) => renderBtn(it, false))}</div>
        </div>

        {/* Tools Section */}
        <div className="border-t pt-3" style={{ borderColor: 'var(--border)' }}>
          {!sidebarCollapsed && (
            <div
              className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--ink-3)' }}
            >
              Tools
            </div>
          )}
          <div className="space-y-0.5">{TOOL_ITEMS.map((it) => renderBtn(it as NavItemDef & { key: ToolAreaKey }, true))}</div>
        </div>
      </div>

      {/* Footer Collapse Button + About Link */}
      <div className="space-y-1.5 border-t pt-2" style={{ borderColor: 'var(--border)' }}>
        <button
          type="button"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar to icon rail'}
          onClick={toggleSidebar}
          className={`flex w-full items-center rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors hover:opacity-85 ${
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          }`}
          style={{
            background: 'var(--surface-2)',
            color: 'var(--ink-2)',
          }}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse to icon rail'}
        >
          {!sidebarCollapsed && <span>Compact rail</span>}
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenAbout}
          aria-label="About CEL PO Finder"
          title="About CEL PO Finder & credits"
          className={`group flex w-full items-center rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04] ${
            sidebarCollapsed ? 'flex-col justify-center gap-0.5 px-1 py-1.5' : 'justify-between gap-2'
          }`}
          style={{ color: 'var(--ink-3)' }}
        >
          <span
            className={`flex items-center ${
              sidebarCollapsed ? 'flex-col gap-0.5' : 'gap-2'
            }`}
          >
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span
              className={
                sidebarCollapsed
                  ? 'text-[10.5px] leading-tight'
                  : 'group-hover:underline'
              }
            >
              About
            </span>
          </span>
          {!sidebarCollapsed && (
            <span className="font-mono-code text-[10.5px] opacity-75">v4.0</span>
          )}
        </button>
      </div>
    </aside>
  );
};
