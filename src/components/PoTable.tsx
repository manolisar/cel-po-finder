import React, { useEffect, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  AlertCircle,
} from 'lucide-react';
import type { FilteredPoRow } from '../engines/searchFilter';
import { usePoStore } from '../store/usePoStore';
import {
  accountDescription,
  formatDateShort,
  formatStatus,
  formatUsd,
  primaryOrgBadge,
  shipName,
  statusTone,
} from '../parsers/helpers';
import type { SortSpec } from '../types/po';
import { PoDetailPanel } from './PoDetailPanel';

interface PoTableProps {
  items: FilteredPoRow[];
  crossOrgActive: boolean;
}

const GRID_COLS =
  '26px 32px 90px 126px 126px minmax(210px, 1.8fr) minmax(136px, 1fr) 112px 164px 86px 104px';

export const PoTable: React.FC<PoTableProps> = ({ items, crossOrgActive }) => {
  const {
    sort,
    setSort,
    density,
    selectedKeys,
    toggleSelectRow,
    setSelectedKeys,
    inspectedKey,
    openInspector,
    focusPo,
    showToast,
    structure,
  } = usePoStore();

  const parentRef = useRef<HTMLDivElement>(null);
  const rowHeight = density === 'compact' ? 40 : 54;

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) =>
      items[index]?.po.key === inspectedKey ? rowHeight + 320 : rowHeight,
    overscan: 10,
  });

  // Re-measure heights whenever row density or expanded row changes
  useEffect(() => {
    virtualizer.measure();
  }, [density, inspectedKey, items.length, virtualizer]);

  // Scroll expanded row into view when jumped to (e.g. from Command Palette / Top 6 / arrows)
  useEffect(() => {
    if (!inspectedKey) return;
    const idx = items.findIndex((x) => x.po.key === inspectedKey);
    if (idx >= 0) {
      virtualizer.scrollToIndex(idx, { align: 'auto' });
    }
  }, [inspectedKey, items, virtualizer]);

  // Keyboard navigation for expanded row: ↑ / ↓ step to prev/next row, Esc collapses
  useEffect(() => {
    if (!inspectedKey) return;
    const currentIdx = items.findIndex((x) => x.po.key === inspectedKey);
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        openInspector(null);
      } else if (e.key === 'ArrowDown' && currentIdx >= 0 && currentIdx < items.length - 1) {
        e.preventDefault();
        openInspector(items[currentIdx + 1].po.key);
      } else if (e.key === 'ArrowUp' && currentIdx > 0) {
        e.preventDefault();
        openInspector(items[currentIdx - 1].po.key);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectedKey, items, openInspector]);

  const selSet = new Set(selectedKeys);
  const allVisibleSelected =
    items.length > 0 && items.every((x) => selSet.has(x.po.key));

  const toggleAll = () => {
    if (allVisibleSelected) {
      setSelectedKeys([]);
    } else {
      setSelectedKeys(items.map((x) => x.po.key));
    }
  };

  const copyOne = (e: React.MouseEvent, text: string, label: string) => {
    e.stopPropagation();
    if (!text) return;
    navigator.clipboard?.writeText(text).then(
      () => showToast(`Copied ${label}: ${text}`),
      () => showToast(`${label}: ${text}`)
    );
  };

  const handleNavigateLinkedPo = (targetKey: string) => {
    const inCurrent = items.some((x) => x.po.key === targetKey);
    if (inCurrent) openInspector(targetKey);
    else focusPo(targetKey);
  };

  const renderSortBtn = (key: SortSpec['key'], label: string, align: 'left' | 'right' = 'left') => {
    const active = sort.key === key;
    return (
      <button
        type="button"
        onClick={() => setSort(key)}
        className={`inline-flex items-center gap-1 text-[11.5px] font-bold tracking-wide uppercase transition-colors hover:opacity-100 ${
          align === 'right' ? 'justify-end' : 'justify-start'
        }`}
        style={{ color: active ? 'var(--accent)' : 'var(--ink-3)' }}
      >
        <span>{label}</span>
        {active &&
          (sort.dir === 1 ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          ))}
      </button>
    );
  };

  if (!items.length) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-xl border py-16 text-center"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <p className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>
          No purchase orders match these filters
        </p>
        <p className="mt-1 text-[12.5px]" style={{ color: 'var(--ink-3)' }}>
          Try broadening your search, switching to All orgs, or resetting active filters.
        </p>
      </div>
    );
  }

  return (
    <div
      className="studio-panel overflow-hidden rounded-xl"
    >
      <div className="overflow-x-auto">
        <div className="min-w-[1100px]">
          {/* Sticky Header */}
          <div
            className="grid items-center border-b px-3 py-2"
            style={{
              gridTemplateColumns: GRID_COLS,
              background: 'var(--surface-2)',
              borderColor: 'var(--border)',
            }}
          >
            <div />
            <div className="flex items-center justify-center">
              <button
                type="button"
                aria-label="Select all visible rows"
                onClick={toggleAll}
                className="flex h-4 w-4 items-center justify-center rounded border"
                style={{
                  background: allVisibleSelected ? 'var(--accent)' : 'var(--surface)',
                  borderColor: allVisibleSelected ? 'var(--accent)' : 'var(--border-strong)',
                  color: '#fff',
                }}
              >
                {allVisibleSelected && <Check className="h-3 w-3 stroke-[3]" />}
              </button>
            </div>
            <div>{renderSortBtn('ship', 'Ship')}</div>
            <div>{renderSortBtn('po', 'Oracle PO')}</div>
            <div>{renderSortBtn('amos', 'AMOS #')}</div>
            <div>{renderSortBtn('title', 'Title / Line items')}</div>
            <div>{renderSortBtn('supplier', 'Supplier')}</div>
            <div>{renderSortBtn('account', 'Account')}</div>
            <div>{renderSortBtn('status', 'Status')}</div>
            <div>{renderSortBtn('date', 'Date')}</div>
            <div className="text-right">{renderSortBtn('amount', 'USD', 'right')}</div>
          </div>

          {/* Virtualized Rows with Dynamic Inline Expansion */}
          <div
            ref={parentRef}
            className="overflow-y-auto"
            style={{ maxHeight: 'calc(100vh - 320px)', minHeight: 360 }}
          >
            <div
              style={{
                height: `${virtualizer.getTotalSize()}px`,
                width: '100%',
                position: 'relative',
              }}
            >
              {virtualizer.getVirtualItems().map((vRow) => {
                const row = items[vRow.index];
                const r = row.po;
                const isSelected = selSet.has(r.key);
                const isExpanded = inspectedKey === r.key;
                const tone = statusTone(r.status);
                const orgBadge = crossOrgActive ? primaryOrgBadge(r) : null;
                const acctDesc = accountDescription(row.primaryNat, structure);

                const showAmosEst =
                  Math.abs(row.amount) < 0.005 &&
                  typeof r.amosCost === 'number' &&
                  r.amosCost > 0;
                const amosEstLabel = showAmosEst
                  ? r.amosCurrency && r.amosCurrency !== 'USD'
                    ? `≈ ${r.amosCurrency} ${Math.round(r.amosCost as number).toLocaleString()}`
                    : `≈ ${formatUsd(r.amosCost as number)}`
                  : null;

                return (
                  <div
                    key={r.key}
                    data-index={vRow.index}
                    ref={virtualizer.measureElement}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      transform: `translateY(${vRow.start}px)`,
                      borderColor: 'var(--border)',
                    }}
                    className={`border-b ${isExpanded ? 'studio-focus-block' : ''}`}
                  >
                    {/* Summary Row */}
                    <div
                      onClick={() => openInspector(isExpanded ? null : r.key)}
                      style={{
                        minHeight: rowHeight,
                        gridTemplateColumns: GRID_COLS,
                        background: isExpanded
                          ? 'var(--accent-soft)'
                          : isSelected
                          ? 'var(--surface-hover)'
                          : 'transparent',
                      }}
                      className="group grid cursor-pointer items-center px-3 py-1.5 transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03]"
                    >
                      {/* Expand Chevron */}
                      <div className="flex items-center justify-center" style={{ color: isExpanded ? 'var(--accent)' : 'var(--ink-3)' }}>
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4 opacity-70 transition-transform group-hover:translate-x-0.5" />
                        )}
                      </div>

                      {/* Checkbox */}
                      <div
                        className="flex items-center justify-center"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelectRow(r.key);
                        }}
                      >
                        <span
                          className="flex h-4 w-4 items-center justify-center rounded border"
                          style={{
                            background: isSelected ? 'var(--accent)' : 'transparent',
                            borderColor: isSelected ? 'var(--accent)' : 'var(--border-strong)',
                            color: '#fff',
                          }}
                        >
                          {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                      </div>

                      {/* Ship */}
                      <div className="truncate pr-2 text-[12.5px] font-medium" style={{ color: 'var(--ink)' }}>
                        {shipName(r.vessel)}
                      </div>

                      {/* Oracle PO # + hover copy */}
                      <div className="flex min-w-0 items-center gap-1 pr-2">
                        <span
                          className="font-mono-code truncate text-[12px] font-semibold"
                          style={{ color: r.isReq ? 'var(--st-violet-fg)' : 'var(--ink)' }}
                          title={r.po}
                        >
                          {r.po}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => copyOne(e, r.po, 'PO #')}
                          className="shrink-0 rounded p-0.5 opacity-0 transition-opacity hover:bg-black/10 group-hover:opacity-100 dark:hover:bg-white/10"
                          title="Copy PO #"
                        >
                          <Copy className="h-3 w-3" style={{ color: 'var(--ink-3)' }} />
                        </button>
                      </div>

                      {/* AMOS # + hover copy */}
                      <div className="flex min-w-0 items-center gap-1 pr-2">
                        {r.amos ? (
                          <>
                            <span
                              className="font-mono-code truncate text-[12px]"
                              style={{ color: 'var(--ink-2)' }}
                              title={r.amos}
                            >
                              {r.amos}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => copyOne(e, r.amos, 'AMOS #')}
                              className="shrink-0 rounded p-0.5 opacity-0 transition-opacity hover:bg-black/10 group-hover:opacity-100 dark:hover:bg-white/10"
                              title="Copy AMOS #"
                            >
                              <Copy className="h-3 w-3" style={{ color: 'var(--ink-3)' }} />
                            </button>
                          </>
                        ) : (
                          <span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>
                            —
                          </span>
                        )}
                      </div>

                      {/* Title + optional org badge + line count */}
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center gap-1.5">
                          {orgBadge && (
                            <span
                              className={`st-pill st-${orgBadge.tone} shrink-0 !px-1.5 !py-0 !text-[10px]`}
                            >
                              {orgBadge.code}
                            </span>
                          )}
                          <span
                            className={`truncate text-[13px] font-medium ${
                              row.struck ? 'line-through opacity-70' : ''
                            }`}
                            style={{ color: 'var(--ink)' }}
                            title={r.title}
                          >
                            {r.title || '(Untitled order)'}
                          </span>
                        </div>
                        {density === 'comfortable' && (
                          <div className="flex items-center gap-2 text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
                            <span>
                              {r.lines} {r.lines === 1 ? 'line' : 'lines'}
                            </span>
                            {r.lateAny && (
                              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 dark:text-amber-400">
                                <AlertCircle className="h-3 w-3" />
                                {r.lateAny.days}d past due
                              </span>
                            )}
                            {r.amosDiff.length > 0 && (
                              <span className="truncate text-violet-600 dark:text-violet-400">
                                · {r.amosDiff[0].text}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Supplier */}
                      <div
                        className="truncate pr-2 text-[12.5px]"
                        style={{ color: 'var(--ink-2)' }}
                        title={r.supplier}
                      >
                        {r.supplier || '—'}
                      </div>

                      {/* Account */}
                      <div className="min-w-0 pr-2" title={acctDesc || row.primaryNat}>
                        <div className="font-mono-code truncate text-[12px] font-semibold" style={{ color: 'var(--ink)' }}>
                          {row.primaryNat || '—'}
                          {row.nats.length > 1 && (
                            <span className="ml-1 text-[10.5px] font-normal" style={{ color: 'var(--ink-3)' }}>
                              +{row.nats.length - 1}
                            </span>
                          )}
                        </div>
                        {density === 'comfortable' && acctDesc && (
                          <div className="truncate text-[11px]" style={{ color: 'var(--ink-3)' }}>
                            {acctDesc}
                          </div>
                        )}
                      </div>

                      {/* Status Pill */}
                      <div className="flex min-w-0 items-center overflow-hidden pr-2">
                        <span
                          className={`st-pill st-${tone}`}
                          title={formatStatus(r.status)}
                        >
                          <span className="st-pill-text">{formatStatus(r.status)}</span>
                        </span>
                      </div>

                      {/* Date */}
                      <div
                        className="font-mono-code text-[12px] tabular-nums"
                        style={{ color: 'var(--ink-2)' }}
                      >
                        {formatDateShort(r.date)}
                      </div>

                      {/* Amount USD */}
                      <div className="text-right font-mono-code text-[12.5px] font-semibold tabular-nums">
                        {amosEstLabel ? (
                          <span
                            className="italic font-normal"
                            style={{ color: 'var(--ink-3)' }}
                            title="AMOS estimate (Oracle amount is blank/0)"
                          >
                            {amosEstLabel}
                          </span>
                        ) : (
                          <span
                            className={row.struck ? 'line-through opacity-65' : ''}
                            style={{ color: 'var(--ink)' }}
                          >
                            {formatUsd(row.amount)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Inline Expanded Details */}
                    {isExpanded && (
                      <PoDetailPanel
                        po={r}
                        onClose={() => openInspector(null)}
                        onNavigatePo={handleNavigateLinkedPo}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
