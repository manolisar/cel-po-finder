import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  Search,
} from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { buildCancelledTree, computeCancelledAnalysis } from '../engines/cancelledEngine';
import { exportCancelledToExcel } from '../engines/excelExport';
import { formatDateShort, formatShortUsd, formatUsd, shipName } from '../parsers/helpers';
import { PoDetailPanel } from '../components/PoDetailPanel';

interface CancelledTreeViewProps {
  onRegisterExporter?: (fn: (() => void) | null) => void;
}

export const CancelledTreeView: React.FC<CancelledTreeViewProps> = ({ onRegisterExporter }) => {
  const { rows, selectedShips, dateRange, structure } = usePoStore();
  const [mode, setMode] = useState<'notRedone' | 'redone' | 'all'>('notRedone');
  const [q, setQ] = useState('');
  const [expandedOrgs, setExpandedOrgs] = useState<Record<string, boolean>>({});
  const [expandedAccts, setExpandedAccts] = useState<Record<string, boolean>>({});
  const [defaultExpanded, setDefaultExpanded] = useState(true);
  const [expandedRow, setExpandedRow] = useState<{ poKey: string; view: 'self' | 'rep' } | null>(null);

  const analysis = useMemo(
    () => computeCancelledAnalysis(rows, selectedShips, dateRange, structure),
    [rows, selectedShips, dateRange, structure]
  );

  useEffect(() => {
    onRegisterExporter?.(() =>
      exportCancelledToExcel(analysis, buildCancelledTree(analysis.notRedone, structure))
    );
    return () => onRegisterExporter?.(null);
  }, [onRegisterExporter, analysis, structure]);

  const filteredList = useMemo(() => {
    const base =
      mode === 'notRedone'
        ? analysis.notRedone
        : mode === 'redone'
        ? analysis.redone
        : analysis.all;
    const query = q.trim().toLowerCase();
    if (!query) return base;
    return base.filter((item) => item.hay.includes(query));
  }, [analysis, mode, q]);

  const tree = useMemo(
    () => buildCancelledTree(filteredList, structure),
    [filteredList, structure]
  );

  const isOrgOpen = (org: string) =>
    org in expandedOrgs ? expandedOrgs[org] : defaultExpanded;
  const isAcctOpen = (key: string) =>
    key in expandedAccts ? expandedAccts[key] : defaultExpanded;

  const setAllExpanded = (open: boolean) => {
    setDefaultExpanded(open);
    setExpandedOrgs({});
    setExpandedAccts({});
  };

  const certaintyBadge = (c: 'hi' | 'med' | 'lo' | 'none') => {
    if (c === 'hi') return 'st-green';
    if (c === 'med') return 'st-blue';
    if (c === 'lo') return 'st-amber';
    return 'st-red';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2.5">
            <h2
              className="text-[20px] font-bold tracking-tight"
              style={{ color: 'var(--st-red-fg)' }}
            >
              Cancelled
            </h2>
            <span className="st-pill st-red !text-[11px]">
              Org → Account → PO Tree
            </span>
          </div>
          <p className="mt-0.5 text-[12.5px]" style={{ color: 'var(--ink-3)' }}>
            Compares cancelled/withdrawn/rejected POs against all loaded live orders on the same ship (−15 to +240 days) by Title, Line Items, and Part/Maker Ref.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportCancelledToExcel(analysis, buildCancelledTree(analysis.notRedone, structure))}
          className="no-print studio-btn-3d inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-semibold"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          <Download className="h-3.5 w-3.5" />
          Export 3-sheet Excel
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setMode('notRedone')}
          className={`studio-card-3d rounded-xl p-3.5 text-left ${
            mode === 'notRedone' ? 'studio-card-active' : ''
          }`}
          style={{
            borderColor: mode === 'notRedone' ? 'var(--st-red-fg)' : 'var(--border)',
            background: mode === 'notRedone' ? 'var(--st-red-bg)' : undefined,
          }}
        >
          <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--st-red-fg)' }}>
            Not Recreated
          </div>
          <div className="font-mono-code mt-1 text-[20px] font-bold tabular-nums" style={{ color: 'var(--st-red-fg)' }}>
            {analysis.counts.notRedone}
          </div>
          <div className="text-[11.5px]" style={{ color: 'var(--ink-2)' }}>
            {formatShortUsd(analysis.counts.notRedoneUsd)} · incl. {analysis.counts.low} Low certainty
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode('redone')}
          className={`studio-card-3d rounded-xl p-3.5 text-left ${
            mode === 'redone' ? 'studio-card-active' : ''
          }`}
          style={{
            borderColor: mode === 'redone' ? 'var(--st-green-fg)' : 'var(--border)',
            background: mode === 'redone' ? 'var(--st-green-bg)' : undefined,
          }}
        >
          <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--st-green-fg)' }}>
            Recreated (Matched)
          </div>
          <div className="font-mono-code mt-1 text-[20px] font-bold tabular-nums" style={{ color: 'var(--st-green-fg)' }}>
            {analysis.counts.redone}
          </div>
          <div className="text-[11.5px]" style={{ color: 'var(--ink-2)' }}>
            {formatShortUsd(analysis.counts.redoneUsd)} · {analysis.counts.high} High, {analysis.counts.medium} Medium
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMode('all')}
          className={`studio-card-3d rounded-xl p-3.5 text-left ${
            mode === 'all' ? 'studio-card-active' : ''
          }`}
          style={{
            borderColor: mode === 'all' ? 'var(--accent)' : 'var(--border)',
            background: mode === 'all' ? 'var(--accent-soft)' : undefined,
          }}
        >
          <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--ink-3)' }}>
            All Cancelled in Scope
          </div>
          <div className="font-mono-code mt-1 text-[20px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
            {analysis.counts.total}
          </div>
          <div className="text-[11.5px]" style={{ color: 'var(--ink-2)' }}>
            {formatShortUsd(analysis.counts.notRedoneUsd + analysis.counts.redoneUsd)} total
          </div>
        </button>

        <div className="studio-panel rounded-xl p-3.5">
          <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--ink-3)' }}>
            Certainty Scoring
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            <span className="st-pill st-green !text-[11px]">High ≥75%</span>
            <span className="st-pill st-blue !text-[11px]">Med 50–74%</span>
            <span className="st-pill st-amber !text-[11px]">Low 35–49%</span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div
        className="studio-panel flex flex-wrap items-center justify-between gap-2 rounded-xl p-2.5"
      >
        <div
          className="studio-inset flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-lg border px-2.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-3)' }} />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter cancelled tree by PO #, AMOS #, account, title, supplier…"
            className="w-full bg-transparent text-[13px] outline-none"
            style={{ color: 'var(--ink)' }}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAllExpanded(true)}
            className="h-8 rounded-lg border px-2.5 text-[12px] font-semibold"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-2)' }}
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={() => setAllExpanded(false)}
            className="h-8 rounded-lg border px-2.5 text-[12px] font-semibold"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-2)' }}
          >
            Collapse all
          </button>
        </div>
      </div>

      {/* 3-Level Org -> Account -> PO Tree */}
      <div className="space-y-3">
        {tree.map((orgGroup) => {
          const open = isOrgOpen(orgGroup.org);
          return (
            <div key={orgGroup.org} className="studio-panel overflow-hidden rounded-xl">
              {/* Level 1: Org */}
              <button
                type="button"
                onClick={() =>
                  setExpandedOrgs((p) => ({ ...p, [orgGroup.org]: !open }))
                }
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors"
                style={{ background: 'var(--surface-2)' }}
              >
                <div className="flex items-center gap-2">
                  {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <span className="font-mono-code rounded-md px-2 py-0.5 text-[12px] font-bold" style={{ background: 'var(--surface)', color: 'var(--ink)' }}>
                    {orgGroup.code}
                  </span>
                  <span className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
                    {orgGroup.name}
                  </span>
                  <span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>
                    ({orgGroup.accounts.length} {orgGroup.accounts.length === 1 ? 'account' : 'accounts'})
                  </span>
                </div>
                <div className="text-[13px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>
                  {orgGroup.count} {orgGroup.count === 1 ? 'PO' : 'POs'} · {formatUsd(orgGroup.usd)}
                </div>
              </button>

              {/* Single shared column header per Org (D20) + Level 2: Account */}
              {open && (
                <div className="overflow-x-auto">
                  <div className="min-w-[960px]">
                    <table className="w-full table-fixed border-collapse text-[11px] tracking-wide uppercase">
                      <colgroup>
                        <col style={{ width: '132px' }} />
                        <col style={{ width: '154px' }} />
                        <col />
                        <col style={{ width: '98px' }} />
                        <col style={{ width: '268px' }} />
                        <col style={{ width: '116px' }} />
                      </colgroup>
                      <thead>
                        <tr
                          style={{
                            borderTop: '1px solid var(--border)',
                            borderBottom: '1px solid var(--border)',
                            background: 'var(--surface)',
                            color: 'var(--ink-3)',
                          }}
                        >
                          <th className="px-4 py-1.5 text-left font-semibold">Ship</th>
                          <th className="px-2 py-1.5 text-left font-semibold">PO # / AMOS #</th>
                          <th className="px-2 py-1.5 text-left font-semibold">Title & Supplier</th>
                          <th className="px-2 py-1.5 text-left font-semibold">Date</th>
                          <th className="px-2 py-1.5 text-left font-semibold">Certainty / Match</th>
                          <th className="px-4 py-1.5 text-right font-semibold">Value USD</th>
                        </tr>
                      </thead>
                    </table>

                    <div className="studio-divide-y">
                      {orgGroup.accounts.map((acctGroup) => {
                        const aKey = `${orgGroup.org}|${acctGroup.acct}`;
                        const aOpen = isAcctOpen(aKey);
                        return (
                          <div key={aKey}>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAccts((p) => ({ ...p, [aKey]: !aOpen }))
                              }
                              className="flex w-full items-center justify-between gap-2 px-5 py-1.5 text-left text-[12.5px] transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.02]"
                              style={{ background: 'var(--canvas)' }}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                {aOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                                <span className="font-mono-code font-bold" style={{ color: 'var(--accent)' }}>
                                  {acctGroup.acct}
                                </span>
                                <span className="truncate font-medium" style={{ color: 'var(--ink-2)' }}>
                                  {acctGroup.desc || 'Account'}
                                </span>
                              </div>
                              <span className="shrink-0 text-[12px] font-semibold tabular-nums" style={{ color: 'var(--ink-2)' }}>
                                {acctGroup.count} {acctGroup.count === 1 ? 'PO' : 'POs'} · {formatUsd(acctGroup.usd)}
                              </span>
                            </button>

                            {/* Level 3: PO Rows — aligned to shared Org header */}
                            {aOpen && (
                              <table className="w-full table-fixed border-collapse text-[12px]">
                                <colgroup>
                                  <col style={{ width: '132px' }} />
                                  <col style={{ width: '154px' }} />
                                  <col />
                                  <col style={{ width: '98px' }} />
                                  <col style={{ width: '268px' }} />
                                  <col style={{ width: '116px' }} />
                                </colgroup>
                                <tbody>
                                {acctGroup.items.map((item) => {
                                  const isSelfOpen =
                                    expandedRow?.poKey === item.po.key && expandedRow.view === 'self';
                                  const isRepOpen =
                                    expandedRow?.poKey === item.po.key &&
                                    expandedRow.view === 'rep' &&
                                    Boolean(item.match);
                                  const isRowOpen = isSelfOpen || isRepOpen;
                                  return (
                                    <React.Fragment key={item.po.key}>
                                      <tr
                                        onClick={() =>
                                          setExpandedRow(
                                            isSelfOpen ? null : { poKey: item.po.key, view: 'self' }
                                          )
                                        }
                                        className={`cursor-pointer border-t transition-colors hover:bg-black/[0.025] dark:hover:bg-white/[0.03] ${
                                          isRowOpen ? 'studio-focus-block' : ''
                                        }`}
                                        style={{
                                          borderColor: 'var(--border)',
                                          background: isRowOpen ? 'var(--accent-soft)' : undefined,
                                        }}
                                      >
                                        <td className="overflow-hidden px-4 py-2 font-medium" style={{ color: 'var(--ink)' }}>
                                          <span className="flex items-center gap-1.5 truncate">
                                            {isRowOpen ? (
                                              <ChevronDown className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                                            ) : (
                                              <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                                            )}
                                            <span className="truncate">{shipName(item.po.vessel)}</span>
                                          </span>
                                        </td>
                                        <td className="overflow-hidden px-2 py-2 font-mono-code">
                                          <div className="truncate font-semibold" style={{ color: 'var(--ink)' }} title={item.po.po}>
                                            {item.po.po}
                                          </div>
                                          {item.po.amos && (
                                            <div className="truncate text-[11px]" style={{ color: 'var(--ink-3)' }} title={item.po.amos}>
                                              {item.po.amos}
                                            </div>
                                          )}
                                        </td>
                                        <td className="overflow-hidden px-2 py-2">
                                          <div className="truncate font-medium" style={{ color: 'var(--ink)' }} title={item.po.title}>
                                            {item.po.title}
                                          </div>
                                          <div className="truncate text-[11px]" style={{ color: 'var(--ink-3)' }} title={item.po.supplier}>
                                            {item.po.supplier}
                                          </div>
                                        </td>
                                        <td className="overflow-hidden px-2 py-2 whitespace-nowrap tabular-nums" style={{ color: 'var(--ink-2)' }}>
                                          {formatDateShort(item.po.date)}
                                        </td>
                                        <td className="overflow-hidden px-2 py-2">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span
                                              className={`st-pill ${certaintyBadge(item.certainty)} !px-2 !py-0.5 !text-[11px]`}
                                              title={`${item.certaintyLabel}${item.match ? ` ${item.match.score}%` : ''}`}
                                            >
                                              <span className="st-pill-text">
                                                {item.certaintyLabel}
                                                {item.match ? ` ${item.match.score}%` : ''}
                                              </span>
                                            </span>
                                            {item.match && (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  setExpandedRow(
                                                    isRepOpen ? null : { poKey: item.po.key, view: 'rep' }
                                                  );
                                                }}
                                                className="font-mono-code inline-flex items-center gap-1 text-[11.5px] font-bold hover:underline"
                                                style={{ color: 'var(--accent)' }}
                                                title={`Expand matched PO ${item.match.rep.po} in place`}
                                              >
                                                {item.certainty === 'lo' ? 'Possible: ' : '→ '}
                                                {item.match.rep.po}
                                                <ExternalLink className="h-3 w-3" />
                                              </button>
                                            )}
                                          </div>
                                          {item.match?.by && (
                                            <div className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--ink-3)' }} title={item.match.by}>
                                              {item.match.by}
                                            </div>
                                          )}
                                        </td>
                                        <td className="overflow-hidden px-4 py-2 text-right font-mono-code font-bold whitespace-nowrap tabular-nums" style={{ color: 'var(--ink)' }}>
                                          {formatUsd(item.val)}
                                        </td>
                                      </tr>
                                      {isSelfOpen && (
                                        <tr className="studio-focus-block">
                                          <td colSpan={6} className="p-0">
                                            <PoDetailPanel
                                              po={item.po}
                                              onClose={() => setExpandedRow(null)}
                                            />
                                          </td>
                                        </tr>
                                      )}
                                      {isRepOpen && item.match && (
                                        <tr className="studio-focus-block">
                                          <td colSpan={6} className="p-0">
                                            <PoDetailPanel
                                              po={item.match.rep}
                                              onClose={() => setExpandedRow(null)}
                                              banner={{
                                                label: `Matched Replacement PO (${item.certaintyLabel} ${item.match.score}% · ${item.match.by})`,
                                                tone: item.certainty === 'lo' ? 'amber' : 'green',
                                              }}
                                            />
                                          </td>
                                        </tr>
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                                </tbody>
                              </table>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {!tree.length && (
          <div className="studio-panel rounded-xl py-14 text-center text-[13px]" style={{ color: 'var(--ink-3)' }}>
            No cancelled orders match the current view.
          </div>
        )}
      </div>
    </div>
  );
};
