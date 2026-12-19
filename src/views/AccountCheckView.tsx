import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Download, Search } from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { runAccountCheck, type AccountCheckLevel } from '../engines/marineCheck';
import { exportAccountCheckToExcel } from '../engines/excelExport';
import { formatDateShort, formatUsd, shipName } from '../parsers/helpers';
import { PoDetailPanel } from '../components/PoDetailPanel';

interface AccountCheckViewProps {
  onRegisterExporter?: (fn: (() => void) | null) => void;
}

const PAGE_SIZE = 200;

export const AccountCheckView: React.FC<AccountCheckViewProps> = ({ onRegisterExporter }) => {
  const { rows, selectedShips, dateRange, structure, reviews, setReview, showToast } =
    usePoStore();

  const [levelFilter, setLevelFilter] = useState<'all' | AccountCheckLevel>('all');
  const [verdictFilter, setVerdictFilter] = useState<'all' | 'unreviewed' | 'miscoded' | 'ok' | 'later'>('all');
  const [q, setQ] = useState('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [displayLimit, setDisplayLimit] = useState(PAGE_SIZE);

  useEffect(() => {
    setDisplayLimit(PAGE_SIZE);
  }, [levelFilter, verdictFilter, q, selectedShips, dateRange]);

  const audit = useMemo(
    () => runAccountCheck(rows, selectedShips, dateRange, structure),
    [rows, selectedShips, dateRange, structure]
  );

  const visible = useMemo(() => {
    const query = q.trim().toLowerCase();
    return audit.items.filter((item) => {
      if (levelFilter !== 'all' && item.level !== levelFilter) return false;
      const rv = reviews[item.po.key]?.verdict || '';
      if (verdictFilter === 'unreviewed' && rv) return false;
      if (verdictFilter !== 'all' && verdictFilter !== 'unreviewed' && rv !== verdictFilter) return false;
      if (query) {
        const hay = `${item.po.po} ${item.po.amos} ${item.po.title} ${item.po.supplier} ${item.suggestedAccount} ${item.reasons.join(' ')}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [audit.items, levelFilter, verdictFilter, q, reviews]);

  const handleExport = useCallback(() => {
    if (!visible.length) {
      showToast('No flagged POs to export in current view');
      return;
    }
    exportAccountCheckToExcel(
      visible.map((x) => ({
        po: x.po,
        level: x.levelLabel,
        category: x.rule,
        reason: x.reasons.join(' | '),
        suggestedAccount: x.suggestedAccount
          ? `${x.suggestedAccount} ${x.suggestedName}`.trim()
          : x.suggestedName,
        review: reviews[x.po.key],
      }))
    );
  }, [visible, reviews, showToast]);

  useEffect(() => {
    onRegisterExporter?.(handleExport);
    return () => onRegisterExporter?.(null);
  }, [onRegisterExporter, handleExport]);

  const pillTone = (lvl: AccountCheckLevel) => {
    if (lvl === 'high' || lvl === 'orgmix') return 'st-red';
    if (lvl === 'medium') return 'st-amber';
    if (lvl === 'hotelops') return 'st-violet';
    return 'st-blue';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
            Account check
          </h2>
          <p className="text-[12.5px]" style={{ color: 'var(--ink-3)' }}>
            Flags Hotel Technical (631xxx / 625108) POs likely belonging to Marine, Hotel Ops (X), Non-TGSC, or Org/Location mismatches. Verdicts save locally.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="no-print inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-semibold"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          <Download className="h-3.5 w-3.5" />
          Export audit ({visible.length})
        </button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {([
          ['all', `All flags (${audit.counts.total})`],
          ['high', `Marine High (${audit.counts.high})`],
          ['medium', `Marine Medium (${audit.counts.medium})`],
          ['hotelops', `Hotel Ops X (${audit.counts.hotelops})`],
          ['orgmix', `Org / Loc mismatch (${audit.counts.orgmix})`],
          ['nontgs', `Non-TGSC (${audit.counts.nontgs})`],
          ['other', `Other (${audit.counts.other})`],
        ] as const).map(([key, label]) => {
          const active = levelFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setLevelFilter(key)}
              className={`rounded-full px-3 py-1 text-[12px] font-semibold ${
                active ? 'studio-pill-active' : 'studio-pill-btn'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Search + Verdict Filter */}
      <div
        className="flex flex-wrap items-center gap-2 rounded-xl border p-2.5"
        style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div
          className="flex h-9 min-w-[220px] flex-1 items-center gap-2 rounded-lg border px-2.5"
          style={{ background: 'var(--canvas)', borderColor: 'var(--border)' }}
        >
          <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--ink-3)' }} />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter flagged POs by PO #, title, supplier, reason…"
            className="w-full bg-transparent text-[13px] outline-none"
            style={{ color: 'var(--ink)' }}
          />
        </div>

        <div className="relative">
          <select
            aria-label="Filter by review verdict"
            value={verdictFilter}
            onChange={(e) =>
              setVerdictFilter(e.target.value as 'all' | 'unreviewed' | 'miscoded' | 'ok' | 'later')
            }
            className="studio-select h-9 rounded-lg border px-2.5 text-[12.5px] font-medium"
            style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            <option value="all">All review states</option>
            <option value="unreviewed">Unreviewed</option>
            <option value="miscoded">Marked Miscoded</option>
            <option value="ok">Marked OK</option>
            <option value="later">Marked Later</option>
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 opacity-70"
            style={{ color: 'var(--ink-2)' }}
          />
        </div>

        <span className="text-[12px] font-semibold tabular-nums" style={{ color: 'var(--ink-2)' }}>
          {visible.length} flagged
          {visible.length > displayLimit ? ` (showing ${displayLimit})` : ''} ·{' '}
          {formatUsd(visible.reduce((s, x) => s + x.usd, 0))}
        </span>
      </div>

      {/* Flagged Cards */}
      <div className="space-y-2.5">
        {visible.slice(0, displayLimit).map((item) => {
          const rv = reviews[item.po.key];
          const isExpanded = expandedKey === item.po.key;
          const toggleExpand = () =>
            setExpandedKey(isExpanded ? null : item.po.key);
          return (
            <div
              key={item.po.key}
              className={`overflow-hidden rounded-xl transition-all ${
                isExpanded ? 'studio-focus-block' : 'studio-card-3d'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3 p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`st-pill ${pillTone(item.level)}`} title={item.levelLabel}>
                      <span className="st-pill-text">{item.levelLabel}</span>
                    </span>
                    <button
                      type="button"
                      onClick={toggleExpand}
                      className="font-mono-code inline-flex items-center gap-1 text-[13px] font-bold hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      {item.po.po}
                    </button>
                    {item.po.amos && (
                      <span className="font-mono-code text-[12px]" style={{ color: 'var(--ink-3)' }}>
                        AMOS {item.po.amos}
                      </span>
                    )}
                    <span className="text-[12px]" style={{ color: 'var(--ink-2)' }}>
                      {shipName(item.po.vessel)} · {formatDateShort(item.po.date)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={toggleExpand}
                    className="mt-1 block text-left text-[13.5px] font-semibold hover:underline"
                    style={{ color: 'var(--ink)' }}
                  >
                    {item.po.title}
                  </button>

                  <div className="mt-1 text-[12px]" style={{ color: 'var(--ink-2)' }}>
                    Charged:{' '}
                    <strong className="font-mono-code">{item.chargedNats.join(', ')}</strong>
                    {item.suggestedAccount && (
                      <>
                        {' '}
                        → Suggested:{' '}
                        <strong style={{ color: 'var(--st-green-fg)' }}>
                          <span className="font-mono-code">{item.suggestedAccount}</span>{' '}
                          {item.suggestedName}
                        </strong>
                      </>
                    )}
                  </div>

                  <ul className="mt-1.5 space-y-0.5 text-[12px]" style={{ color: 'var(--ink-3)' }}>
                    {item.reasons.map((why, i) => (
                      <li key={i}>• {why}</li>
                    ))}
                  </ul>
                </div>

                {/* Right: Amount + Verdict Controls */}
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className="font-mono-code text-[14.5px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                    {formatUsd(item.usd)}
                  </span>

                  <div className="flex items-center gap-1">
                    {([
                      ['miscoded', 'Miscoded', 'var(--st-red-bg)', 'var(--st-red-fg)', 'var(--st-red-bd)'],
                      ['ok', 'OK', 'var(--st-green-bg)', 'var(--st-green-fg)', 'var(--st-green-bd)'],
                      ['later', 'Later', 'var(--st-amber-bg)', 'var(--st-amber-fg)', 'var(--st-amber-bd)'],
                    ] as const).map(([v, label, bg, fg, bd]) => {
                      const active = rv?.verdict === v;
                      return (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            setReview(item.po.key, {
                              verdict: active ? '' : v,
                              targetAccount: rv?.targetAccount || item.suggestedAccount || '',
                            })
                          }
                          className="h-7 rounded-md border px-2.5 text-[11.5px] font-semibold transition-colors"
                          style={{
                            background: active ? bg : 'var(--surface)',
                            color: active ? fg : 'var(--ink-2)',
                            borderColor: active ? bd : 'var(--border)',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {rv?.verdict && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={rv.targetAccount}
                        onChange={(e) =>
                          setReview(item.po.key, { targetAccount: e.target.value })
                        }
                        placeholder="Target acct"
                        className="font-mono-code h-7 w-24 rounded-md border px-2 text-[11.5px]"
                        style={{ background: 'var(--canvas)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                      />
                      <input
                        type="text"
                        value={rv.note}
                        onChange={(e) => setReview(item.po.key, { note: e.target.value })}
                        placeholder="Note…"
                        className="h-7 w-40 rounded-md border px-2 text-[11.5px]"
                        style={{ background: 'var(--canvas)', borderColor: 'var(--border)', color: 'var(--ink)' }}
                      />
                    </div>
                  )}
                </div>
              </div>
              {isExpanded && (
                <PoDetailPanel
                  po={item.po}
                  onClose={() => setExpandedKey(null)}
                />
              )}
            </div>
          );
        })}

        {visible.length > displayLimit && (
          <div
            className="studio-panel flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-[12.5px]"
            style={{ color: 'var(--ink-2)' }}
          >
            <span>
              Showing <strong className="font-mono-code">{displayLimit}</strong> of{' '}
              <strong className="font-mono-code">{visible.length}</strong> flagged POs
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDisplayLimit((n) => Math.min(visible.length, n + PAGE_SIZE))}
                className="rounded-lg border px-3 py-1 text-[12px] font-semibold transition-colors"
                style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                Show {Math.min(PAGE_SIZE, visible.length - displayLimit)} more
              </button>
              <button
                type="button"
                onClick={() => setDisplayLimit(visible.length)}
                className="rounded-lg border px-3 py-1 text-[12px] font-semibold transition-colors"
                style={{
                  background: 'var(--accent-soft)',
                  borderColor: 'var(--accent-border)',
                  color: 'var(--accent)',
                }}
              >
                Show all ({visible.length})
              </button>
            </div>
          </div>
        )}

        {!visible.length && (
          <div className="studio-panel rounded-xl py-14 text-center text-[13px]" style={{ color: 'var(--ink-3)' }}>
            No flagged POs match the current filters.
          </div>
        )}
      </div>
    </div>
  );
};
