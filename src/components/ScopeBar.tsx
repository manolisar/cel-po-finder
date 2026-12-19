import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, Calendar, FilterX, Link2, Ship, Trash2, X } from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { STATUS_PENDING_GROUP, formatStatus, shipName } from '../parsers/helpers';
import type { DateRange } from '../types/po';

const PERIODS: Array<{ key: DateRange['preset']; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'ytd', label: 'YTD' },
  { key: '6m', label: 'Last 6m' },
  { key: '3m', label: 'Last 3m' },
];

export const ScopeBar: React.FC = () => {
  const {
    area,
    subFilter,
    ships,
    selectedShips,
    toggleShip,
    setSelectedShips,
    dateRange,
    setDateRange,
    query,
    setQuery,
    selectedAccounts,
    setSelectedAccounts,
    selectedStatuses,
    setSelectedStatuses,
    owner,
    setOwner,
    amosStatus,
    setAmosStatus,
    drill,
    clearDrill,
    resetFilters,
    savedViews,
    saveCurrentView,
    applySavedView,
    deleteSavedView,
    showToast,
  } = usePoStore();

  const [viewsOpen, setViewsOpen] = useState(false);
  const [viewName, setViewName] = useState('');
  const viewsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!viewsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (viewsRef.current && !viewsRef.current.contains(e.target as Node)) {
        setViewsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [viewsOpen]);

  const suggestedViewName = () => {
    const parts: string[] = [];
    if (selectedShips.length === 1) parts.push(shipName(selectedShips[0]));
    else if (selectedShips.length > 1) parts.push(`${selectedShips.length} ships`);
    parts.push(area.startsWith('o') && /^o\d/.test(area) ? area.slice(1) : area);
    if (subFilter !== 'main') parts.push(subFilter);
    if (dateRange.preset !== 'all') parts.push(dateRange.preset.toUpperCase());
    return parts.join(' · ');
  };

  const copyViewLink = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard?.writeText(window.location.href).then(
      () => showToast('Copied bookmarkable view link (no PO data included)'),
      () => showToast('Copy view URL from the address bar')
    );
  };

  const hasActiveFilters = Boolean(
    query.trim() ||
      selectedAccounts.length ||
      selectedStatuses.length ||
      owner ||
      amosStatus ||
      drill
  );

  if (!ships.length) return null;

  return (
    <div className="no-print shrink-0 space-y-1.5">
      {/* Row 1: Ships + Date Period */}
      <div
        className="studio-panel flex flex-wrap items-center justify-between gap-2 rounded-xl px-2.5 py-1.5"
      >
        {/* Ship Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="mr-1 inline-flex items-center gap-1 text-[12px] font-medium"
            style={{ color: 'var(--ink-3)' }}
          >
            <Ship className="h-3.5 w-3.5" />
            Fleet
          </span>
          <button
            type="button"
            onClick={() => setSelectedShips([])}
            className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${
              selectedShips.length === 0 ? 'studio-pill-active' : 'studio-pill-btn'
            }`}
          >
            All ({ships.length})
          </button>
          {ships.map((code) => {
            const active = selectedShips.includes(code);
            return (
              <button
                key={code}
                type="button"
                onClick={() => toggleShip(code)}
                className={`rounded-full px-2.5 py-0.5 text-[12px] font-medium ${
                  active ? 'studio-pill-active' : 'studio-pill-btn'
                }`}
              >
                {shipName(code)}
              </button>
            );
          })}
        </div>

        {/* Period Picker */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className="studio-inset inline-flex rounded-lg p-0.5"
          >
            {PERIODS.map((p) => {
              const active = dateRange.preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setDateRange({ preset: p.key, from: '', to: '' })}
                  className={`rounded-lg px-2.5 py-1 text-[12px] font-medium transition-colors ${
                    active ? 'studio-tab-active' : ''
                  }`}
                  style={{
                    background: active ? undefined : 'transparent',
                    color: active ? undefined : 'var(--ink-3)',
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 text-[12px]">
            <Calendar className="h-3.5 w-3.5" style={{ color: 'var(--ink-3)' }} />
            <input
              type="date"
              aria-label="From date"
              value={dateRange.from}
              onChange={(e) =>
                setDateRange({ preset: 'custom', from: e.target.value, to: dateRange.to })
              }
              className="h-7 rounded-md border px-1.5 text-[12px] tabular-nums"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            />
            <span style={{ color: 'var(--ink-3)' }}>–</span>
            <input
              type="date"
              aria-label="To date"
              value={dateRange.to}
              onChange={(e) =>
                setDateRange({ preset: 'custom', from: dateRange.from, to: e.target.value })
              }
              className="h-7 rounded-md border px-1.5 text-[12px] tabular-nums"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
            />
          </div>

          {/* Saved Views & Bookmarkable Link */}
          <div className="relative" ref={viewsRef}>
            <button
              type="button"
              aria-label="Saved views"
              aria-expanded={viewsOpen}
              onClick={() => {
                if (!viewsOpen && !viewName) setViewName(suggestedViewName());
                setViewsOpen((v) => !v);
              }}
              className="flex h-7 items-center gap-1 rounded-lg border px-2 text-[12px] font-medium transition-colors"
              style={{
                background: savedViews.length ? 'var(--surface)' : 'transparent',
                borderColor: 'var(--border)',
                color: 'var(--ink-2)',
              }}
              title="Save or switch saved views"
            >
              <Bookmark className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Views</span>
              {savedViews.length > 0 && (
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
                  ({savedViews.length})
                </span>
              )}
            </button>

            {viewsOpen && (
              <div className="studio-popover absolute right-0 z-40 mt-1.5 w-[290px] rounded-xl p-2.5 text-[12px]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                    Saved views
                  </span>
                  <button
                    type="button"
                    onClick={copyViewLink}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium hover:underline"
                    style={{ color: 'var(--accent)' }}
                    title="Copy URL hash for current view"
                  >
                    <Link2 className="h-3 w-3" />
                    Copy link
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!viewName.trim()) return;
                    saveCurrentView(viewName);
                    setViewName('');
                  }}
                  className="mb-2 flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    value={viewName}
                    onChange={(e) => setViewName(e.target.value)}
                    placeholder="View name…"
                    className="h-7 min-w-0 flex-1 rounded-lg border px-2 text-[12px]"
                    style={{
                      background: 'var(--canvas)',
                      borderColor: 'var(--border)',
                      color: 'var(--ink)',
                    }}
                  />
                  <button
                    type="submit"
                    className="h-7 shrink-0 rounded-lg px-2.5 text-[12px] font-semibold text-white"
                    style={{ background: 'var(--accent-solid)' }}
                  >
                    Save
                  </button>
                </form>

                {savedViews.length > 0 ? (
                  <div className="max-h-48 space-y-1 overflow-y-auto">
                    {savedViews.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-1.5 rounded-lg px-2 py-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            applySavedView(v.id);
                            setViewsOpen(false);
                          }}
                          className="min-w-0 flex-1 truncate text-left font-medium"
                          style={{ color: 'var(--ink)' }}
                        >
                          {v.name}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete view ${v.name}`}
                          onClick={() => deleteSavedView(v.id)}
                          className="shrink-0 rounded p-0.5 opacity-60 hover:opacity-100"
                          style={{ color: 'var(--ink-3)' }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-2 text-center text-[11px]" style={{ color: 'var(--ink-3)' }}>
                    Save ship, org, period & filters for 1-click recall.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 2: Active View Strip (always visible when filters/drills are active) */}
      {hasActiveFilters && (
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px]"
          style={{
            background: 'var(--accent-soft)',
            borderColor: 'var(--accent-border)',
          }}
        >
          <span className="font-bold" style={{ color: 'var(--accent)' }}>
            Active view:
          </span>

          {drill && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold"
              style={{ background: 'var(--surface)', color: 'var(--ink)' }}
            >
              {drill.crossOrg ? 'All orgs · ' : ''}
              {drill.label}
              <button
                type="button"
                aria-label="Clear drill filter"
                onClick={clearDrill}
                className="ml-0.5 hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {query.trim() && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium"
              style={{ background: 'var(--surface)', color: 'var(--ink)' }}
            >
              Search: “{query.trim()}”
              <button
                type="button"
                aria-label="Clear search query"
                onClick={() => setQuery('')}
                className="hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {selectedAccounts.length > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium"
              style={{ background: 'var(--surface)', color: 'var(--ink)' }}
            >
              Accounts: {selectedAccounts.length === 1 ? selectedAccounts[0] : `${selectedAccounts.length} selected`}
              <button
                type="button"
                aria-label="Clear account filter"
                onClick={() => setSelectedAccounts([])}
                className="hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {selectedStatuses.length > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium"
              style={{ background: 'var(--surface)', color: 'var(--ink)' }}
            >
              Status:{' '}
              {selectedStatuses.includes(STATUS_PENDING_GROUP)
                ? 'All pending'
                : selectedStatuses.length === 1
                ? formatStatus(selectedStatuses[0])
                : `${selectedStatuses.length} selected`}
              <button
                type="button"
                aria-label="Clear status filter"
                onClick={() => setSelectedStatuses([])}
                className="hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {owner && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium"
              style={{ background: 'var(--surface)', color: 'var(--ink)' }}
            >
              Owner: {owner}
              <button
                type="button"
                aria-label="Clear owner filter"
                onClick={() => setOwner('')}
                className="hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {amosStatus && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium"
              style={{ background: 'var(--surface)', color: 'var(--ink)' }}
            >
              AMOS: {amosStatus === '__none' ? 'No AMOS match' : amosStatus}
              <button
                type="button"
                aria-label="Clear AMOS status filter"
                onClick={() => setAmosStatus('')}
                className="hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-semibold transition-colors hover:underline"
            style={{ color: 'var(--accent)' }}
          >
            <FilterX className="h-3.5 w-3.5" />
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
};
