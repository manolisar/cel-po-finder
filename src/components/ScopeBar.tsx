import React from 'react';
import { Calendar, FilterX, Ship, X } from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { shipName } from '../parsers/helpers';
import type { DateRange } from '../types/po';

const PERIODS: Array<{ key: DateRange['preset']; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'ytd', label: 'YTD' },
  { key: '6m', label: 'Last 6m' },
  { key: '3m', label: 'Last 3m' },
];

export const ScopeBar: React.FC = () => {
  const {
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
    lateOnly,
    setLateOnly,
    drill,
    clearDrill,
    resetFilters,
  } = usePoStore();

  const hasActiveFilters = Boolean(
    query.trim() ||
      selectedAccounts.length ||
      selectedStatuses.length ||
      owner ||
      amosStatus ||
      lateOnly ||
      drill
  );

  if (!ships.length) return null;

  return (
    <div className="no-print space-y-2">
      {/* Row 1: Ships + Date Period */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
        style={{
          background: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        {/* Ship Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="mr-1 inline-flex items-center gap-1 text-[11.5px] font-semibold"
            style={{ color: 'var(--ink-3)' }}
          >
            <Ship className="h-3.5 w-3.5" />
            Fleet
          </span>
          <button
            type="button"
            onClick={() => setSelectedShips([])}
            className="rounded-full border px-2.5 py-0.5 text-[12px] font-semibold transition-colors"
            style={{
              background: selectedShips.length === 0 ? 'var(--accent-soft)' : 'transparent',
              borderColor: selectedShips.length === 0 ? 'var(--accent-border)' : 'var(--border)',
              color: selectedShips.length === 0 ? 'var(--accent)' : 'var(--ink-2)',
            }}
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
                className="rounded-full border px-2.5 py-0.5 text-[12px] font-medium transition-colors"
                style={{
                  background: active ? 'var(--accent-soft)' : 'transparent',
                  borderColor: active ? 'var(--accent-border)' : 'var(--border)',
                  color: active ? 'var(--accent)' : 'var(--ink-2)',
                }}
              >
                {shipName(code)}
              </button>
            );
          })}
        </div>

        {/* Period Picker */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className="inline-flex rounded-lg p-0.5"
            style={{ background: 'var(--surface-2)' }}
          >
            {PERIODS.map((p) => {
              const active = dateRange.preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setDateRange({ preset: p.key, from: '', to: '' })}
                  className="rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors"
                  style={{
                    background: active ? 'var(--surface)' : 'transparent',
                    color: active ? 'var(--ink)' : 'var(--ink-3)',
                    boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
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
              <button type="button" onClick={clearDrill} className="ml-0.5 hover:opacity-70">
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
              <button type="button" onClick={() => setQuery('')} className="hover:opacity-70">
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
              <button type="button" onClick={() => setSelectedAccounts([])} className="hover:opacity-70">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {selectedStatuses.length > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium"
              style={{ background: 'var(--surface)', color: 'var(--ink)' }}
            >
              Status: {selectedStatuses.length === 1 ? selectedStatuses[0] : `${selectedStatuses.length} selected`}
              <button type="button" onClick={() => setSelectedStatuses([])} className="hover:opacity-70">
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
              <button type="button" onClick={() => setOwner('')} className="hover:opacity-70">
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
              <button type="button" onClick={() => setAmosStatus('')} className="hover:opacity-70">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}

          {lateOnly && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-medium"
              style={{ background: 'var(--surface)', color: 'var(--ink)' }}
            >
              Past due only
              <button type="button" onClick={() => setLateOnly(false)} className="hover:opacity-70">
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
