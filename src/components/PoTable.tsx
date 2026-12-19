import React, { useEffect, useMemo, useRef } from 'react';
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
    cmdkOpen,
    showToast,
    structure,
    hiddenColumns,
  } = usePoStore();

  const showShip = !hiddenColumns.includes('ship');
  const showAmos = !hiddenColumns.includes('amos');
  const showSupplier = !hiddenColumns.includes('supplier');
  const showAccount = !hiddenColumns.includes('account');
  const showStatus = !hiddenColumns.includes('status');
  const showDate = !hiddenColumns.includes('date');

  const { gridCols, minTableWidth } = useMemo(() => {
    const tracks: string[] = ['24px', '28px'];
    let minW = 24 + 28;
    if (showShip) {
      tracks.push('84px');
      minW += 84;
    }
    tracks.push('112px'); // Oracle PO (pinned)
    minW += 112;
    if (showAmos) {
      tracks.push('112px');
      minW += 112;
    }
    tracks.push('minmax(175px, 1.8fr)'); // Title (pinned)
    minW += 175;
    if (showSupplier) {
      tracks.push('minmax(115px, 1fr)');
      minW += 115;
    }
    if (showAccount) {
      tracks.push('98px');
      minW += 98;
    }
    if (showStatus) {
      tracks.push('128px');
      minW += 128;
    }
    if (showDate) {
      tracks.push('78px');
      minW += 78;
    }
    tracks.push('94px'); // USD (pinned)
    minW += 94;
    return { gridCols: tracks.join(' '), minTableWidth: minW };
  }, [showShip, showAmos, showSupplier, showAccount, showStatus, showDate]);

  const parentRef = useRef<HTMLDivElement>(null);
  const rowHeight = density === 'compact' ? 38 : 48;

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

  // Keyboard navigation for expanded row: Esc collapses (guarded when command palette is open)
  useEffect(() => {
    if (!inspectedKey || cmdkOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        openInspector(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectedKey, cmdkOpen, openInspector]);

  const focusRowAtIndex = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const targetKey = items[nextIdx].po.key;
    virtualizer.scrollToIndex(nextIdx, { align: 'auto' });
    requestAnimationFrame(() => {
      const el = parentRef.current?.querySelector<HTMLElement>(
        `[data-row-key="${CSS.escape(targetKey)}"]`
      );
      el?.focus();
    });
  };

  const selSet = new Set(selectedKeys);
  const visibleSelectedCount = items.reduce(
    (n, x) => n + (selSet.has(x.po.key) ? 1 : 0),
    0
  );
  const allVisibleSelected = items.length > 0 && visibleSelectedCount === items.length;
  const someVisibleSelected =
    visibleSelectedCount > 0 && visibleSelectedCount < items.length;

  const toggleAll = () => {
    const visibleKeySet = new Set(items.map((x) => x.po.key));
    if (allVisibleSelected) {
      setSelectedKeys(selectedKeys.filter((k) => !visibleKeySet.has(k)));
    } else {
      const merged = new Set(selectedKeys);
      for (const x of items) merged.add(x.po.key);
      setSelectedKeys([...merged]);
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
        className={`inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide uppercase transition-colors hover:opacity-100 ${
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
          Try broadening your search, changing the status filter, or resetting active filters.
        </p>
      </div>
    );
  }

  return (
    <div
      role="grid"
      aria-label="Purchase orders"
      aria-rowcount={items.length}
      className="studio-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
        <div className="flex min-h-0 flex-1 flex-col" style={{ minWidth: minTableWidth }}>
          {/* Sticky Header */}
          <div
            role="row"
            className="grid shrink-0 items-center border-b px-3 py-1.5"
            style={{
              gridTemplateColumns: gridCols,
              background: 'var(--surface-2)',
              borderColor: 'var(--border)',
            }}
          >
            <div role="columnheader" aria-label="Expand" />
            <div role="columnheader" className="flex items-center justify-center">
              <button
                type="button"
                role="checkbox"
                aria-checked={
                  allVisibleSelected ? 'true' : someVisibleSelected ? 'mixed' : 'false'
                }
                aria-label="Select all visible rows"
                onClick={toggleAll}
                className="flex h-4 w-4 items-center justify-center rounded border"
                style={{
                  background:
                    allVisibleSelected || someVisibleSelected
                      ? 'var(--accent-solid)'
                      : 'var(--surface)',
                  borderColor:
                    allVisibleSelected || someVisibleSelected
                      ? 'var(--accent-solid)'
                      : 'var(--border-strong)',
                  color: '#fff',
                }}
              >
                {allVisibleSelected ? (
                  <Check className="h-3 w-3 stroke-[3]" />
                ) : someVisibleSelected ? (
                  <span className="h-0.5 w-2 rounded-full bg-white" />
                ) : null}
              </button>
            </div>
            {showShip && <div role="columnheader">{renderSortBtn('ship', 'Ship')}</div>}
            <div role="columnheader">{renderSortBtn('po', 'Oracle PO')}</div>
            {showAmos && <div role="columnheader">{renderSortBtn('amos', 'AMOS #')}</div>}
            <div role="columnheader">{renderSortBtn('title', 'Title / Line items')}</div>
            {showSupplier && <div role="columnheader">{renderSortBtn('supplier', 'Supplier')}</div>}
            {showAccount && <div role="columnheader">{renderSortBtn('account', 'Account')}</div>}
            {showStatus && <div role="columnheader">{renderSortBtn('status', 'Status')}</div>}
            {showDate && <div role="columnheader">{renderSortBtn('date', 'Date')}</div>}
            <div role="columnheader" className="text-right">{renderSortBtn('amount', 'USD', 'right')}</div>
          </div>

          {/* Virtualized Rows with Dynamic Inline Expansion */}
          <div
            ref={parentRef}
            className="min-h-[200px] flex-1 overflow-y-auto"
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
                      role="row"
                      tabIndex={0}
                      data-row-key={r.key}
                      aria-expanded={isExpanded}
                      aria-selected={isSelected}
                      onClick={() => openInspector(isExpanded ? null : r.key)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openInspector(isExpanded ? null : r.key);
                        } else if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          focusRowAtIndex(vRow.index + 1);
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          focusRowAtIndex(vRow.index - 1);
                        }
                      }}
                      style={{
                        minHeight: rowHeight,
                        gridTemplateColumns: gridCols,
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
                      <div className="flex items-center justify-center">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isSelected}
                          aria-label={`Select order ${r.po}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelectRow(r.key);
                          }}
                          className="flex h-4 w-4 items-center justify-center rounded border"
                          style={{
                            background: isSelected ? 'var(--accent-solid)' : 'transparent',
                            borderColor: isSelected ? 'var(--accent-solid)' : 'var(--border-strong)',
                            color: '#fff',
                          }}
                        >
                          {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                        </button>
                      </div>

                      {/* Ship */}
                      {showShip && (
                        <div className="truncate pr-2 text-[12.5px] font-medium" style={{ color: 'var(--ink)' }}>
                          {shipName(r.vessel)}
                        </div>
                      )}

                      {/* Oracle PO # + hover/focus copy */}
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
                          aria-label={`Copy PO ${r.po}`}
                          onClick={(e) => copyOne(e, r.po, 'PO #')}
                          className="shrink-0 rounded p-0.5 opacity-35 transition-opacity hover:bg-black/10 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/10"
                          title="Copy PO #"
                        >
                          <Copy className="h-3 w-3" style={{ color: 'var(--ink-3)' }} />
                        </button>
                      </div>

                      {/* AMOS # + hover/focus copy */}
                      {showAmos && (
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
                                aria-label={`Copy AMOS ${r.amos}`}
                                onClick={(e) => copyOne(e, r.amos, 'AMOS #')}
                                className="shrink-0 rounded p-0.5 opacity-35 transition-opacity hover:bg-black/10 focus:opacity-100 group-hover:opacity-100 dark:hover:bg-white/10"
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
                      )}

                      {/* Title + optional org badge + line count */}
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center gap-1.5">
                          {orgBadge && (
                            <span
                              className={`st-pill st-${orgBadge.tone} shrink-0 !px-1.5 !py-0 !text-[11px]`}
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
                          <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--ink-3)' }}>
                            <span>
                              {r.lines} {r.lines === 1 ? 'line' : 'lines'}
                            </span>
                            {r.lateAny && (
                              <span
                                className="inline-flex items-center gap-0.5 font-semibold"
                                style={{ color: 'var(--st-amber-fg)' }}
                              >
                                <AlertCircle className="h-3 w-3" />
                                {r.lateAny.days}d past due
                              </span>
                            )}
                            {r.amosDiff.length > 0 && (
                              <span
                                className="truncate"
                                style={{ color: 'var(--st-violet-fg)' }}
                              >
                                · {r.amosDiff[0].text}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Supplier */}
                      {showSupplier && (
                        <div
                          className="truncate pr-2 text-[12.5px]"
                          style={{ color: 'var(--ink-2)' }}
                          title={r.supplier}
                        >
                          {r.supplier || '—'}
                        </div>
                      )}

                      {/* Account */}
                      {showAccount && (
                        <div className="min-w-0 pr-2" title={acctDesc || row.primaryNat}>
                          <div className="font-mono-code truncate text-[12px] font-semibold" style={{ color: 'var(--ink)' }}>
                            {row.primaryNat || '—'}
                            {row.nats.length > 1 && (
                              <span className="ml-1 text-[11px] font-normal" style={{ color: 'var(--ink-3)' }}>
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
                      )}

                      {/* Status Pill */}
                      {showStatus && (
                        <div className="flex min-w-0 items-center overflow-hidden pr-2">
                          <span
                            className={`st-pill st-${tone}`}
                            title={formatStatus(r.status)}
                          >
                            <span className="st-pill-text">{formatStatus(r.status)}</span>
                          </span>
                        </div>
                      )}

                      {/* Date */}
                      {showDate && (
                        <div
                          className="text-[12px] tabular-nums"
                          style={{ color: 'var(--ink-2)' }}
                        >
                          {formatDateShort(r.date)}
                        </div>
                      )}

                      {/* Amount USD */}
                      <div className="text-right text-[12.5px] font-semibold tabular-nums">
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
