import React, { useEffect, useMemo, useState } from 'react';
import { Download, TrendingDown, TrendingUp } from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { computeOpexGmo, computeOpexStage } from '../engines/opexGmo';
import { exportOpexGmoToExcel } from '../engines/excelExport';
import { formatPct, formatShortUsd, formatUsd } from '../parsers/helpers';

interface OpexGmoViewProps {
  onRegisterExporter?: (fn: (() => void) | null) => void;
}

export const OpexGmoView: React.FC<OpexGmoViewProps> = ({ onRegisterExporter }) => {
  const { rows, selectedShips, dateRange, structure, drillToPos } = usePoStore();
  const [stageBy, setStageBy] = useState<'month' | 'quarter'>('month');

  const rollup = useMemo(
    () => computeOpexGmo(rows, selectedShips, dateRange, structure),
    [rows, selectedShips, dateRange, structure]
  );

  useEffect(() => {
    onRegisterExporter?.(() => exportOpexGmoToExcel(rollup));
    return () => onRegisterExporter?.(null);
  }, [onRegisterExporter, rollup]);

  const stage = useMemo(
    () => computeOpexStage(rows, selectedShips, dateRange, structure, stageBy),
    [rows, selectedShips, dateRange, structure, stageBy]
  );

  const drillCross = (label: string, poKeys: string[]) => {
    drillToPos('o3033', { label: `OpEx GMO · ${label}`, crossOrg: true, poKeys });
  };

  const maxStageTotal = Math.max(...stage.buckets.map((b) => b.total), 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
            OpEx GMO — Executive Summary
          </h2>
          <p className="text-[12.5px]" style={{ color: 'var(--ink-3)' }}>
            GMO (Hotel Technical 3033 non-refurb + Marine 5 orgs) and Refurbishment (632xxx, 625113), excluding CapEx.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportOpexGmoToExcel(rollup)}
          className="no-print inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[12.5px] font-semibold"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--ink)' }}
        >
          <Download className="h-3.5 w-3.5" />
          Export OpEx GMO
        </button>
      </div>

      {/* Headline KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => drillCross('GMO Total', [...rollup.gmoPos])}
          className="studio-card-3d rounded-xl p-4 text-left"
        >
          <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--ink-3)' }}>
            GMO OpEx
          </div>
          <div className="mt-1 text-[22px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
            {formatShortUsd(rollup.gmoUsd)}
          </div>
          <div className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-3)' }}>
            {rollup.gmoPos.size} POs · {formatPct(rollup.gmoUsd, rollup.totalUsd)} of OpEx
          </div>
        </button>

        <button
          type="button"
          onClick={() => drillCross('Hotel Technical (3033)', [...rollup.htPos])}
          className="studio-card-3d rounded-xl p-4 text-left"
        >
          <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--ink-3)' }}>
            Hotel Technical
          </div>
          <div className="mt-1 text-[22px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
            {formatShortUsd(rollup.htUsd)}
          </div>
          <div className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-3)' }}>
            {rollup.htPos.size} POs · 3033 non-refurb
          </div>
        </button>

        <button
          type="button"
          onClick={() => drillCross('Marine (5 orgs)', [...rollup.marPos])}
          className="studio-card-3d rounded-xl p-4 text-left"
        >
          <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--ink-3)' }}>
            Marine (5 orgs)
          </div>
          <div className="mt-1 text-[22px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
            {formatShortUsd(rollup.marUsd)}
          </div>
          <div className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-3)' }}>
            {rollup.marPos.size} POs · 3017/21/31/36/3213
          </div>
        </button>

        <button
          type="button"
          onClick={() => drillCross('Refurbishment', [...rollup.rfPos])}
          className="studio-card-3d rounded-xl p-4 text-left"
        >
          <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--ink-3)' }}>
            Refurbishment
          </div>
          <div className="mt-1 text-[22px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
            {formatShortUsd(rollup.rfUsd)}
          </div>
          <div className="mt-0.5 text-[12px]" style={{ color: 'var(--ink-3)' }}>
            {rollup.rfPos.size} POs · 632xxx & 625113
          </div>
        </button>

        <button
          type="button"
          onClick={() => drillCross('Drydock (625xxx)', [...rollup.drydockPos])}
          className="studio-card-3d rounded-xl p-4 text-left"
        >
          <div className="text-[11px] font-semibold uppercase" style={{ color: 'var(--ink-3)' }}>
            Drydock Share & 3m Trend
          </div>
          <div className="mt-1 text-[22px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
            {formatPct(rollup.drydockUsd, rollup.totalUsd)}
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-[12px]" style={{ color: 'var(--ink-3)' }}>
            <span>{formatShortUsd(rollup.drydockUsd)}</span>
            {rollup.trend3m.deltaPct != null && (
              <span
                className="inline-flex items-center gap-0.5 font-semibold"
                style={{
                  color:
                    rollup.trend3m.deltaPct > 0
                      ? 'var(--st-amber-fg)'
                      : 'var(--st-green-fg)',
                }}
              >
                {rollup.trend3m.deltaPct > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                )}
                {rollup.trend3m.deltaPct > 0 ? '+' : ''}
                {rollup.trend3m.deltaPct}% 3m
              </span>
            )}
          </div>
        </button>
      </div>

      {/* OpEx by Stage Stacked Chart */}
      <div className="studio-panel rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14.5px] font-semibold" style={{ color: 'var(--ink)' }}>
              OpEx by Stage
            </h3>
            <p className="text-[12px]" style={{ color: 'var(--ink-3)' }}>
              Click any bar segment to inspect matching POs.
              {stage.totals.nodate > 0 && ` (${formatShortUsd(stage.totals.nodate)} without date)`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex flex-wrap items-center gap-3 text-[12px]">
              <LegendDot color="#10B981" label={`Received (${formatShortUsd(stage.totals.rec)})`} />
              <LegendDot color="#3B82F6" label={`ETA arrival (${formatShortUsd(stage.totals.eta)})`} />
              <LegendDot color="#F59E0B" label={`ETA past due (${formatShortUsd(stage.totals.late)})`} />
              <LegendDot color="#8B5CF6" label={`Needed onboard (${formatShortUsd(stage.totals.need)})`} />
            </div>
            <div className="no-print studio-inset inline-flex rounded-xl p-0.5">
              {(['month', 'quarter'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setStageBy(m)}
                  className={`rounded-lg px-2.5 py-1 text-[12px] font-medium capitalize transition-colors ${
                    stageBy === m ? 'studio-tab-active font-semibold' : ''
                  }`}
                  style={{
                    background: stageBy === m ? undefined : 'transparent',
                    color: stageBy === m ? undefined : 'var(--ink-3)',
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex h-48 items-end gap-2 overflow-x-auto pb-1">
          {stage.buckets.map((b) => {
            const hPct = Math.max(4, Math.round((b.total / maxStageTotal) * 100));
            const seg = (v: number) => (b.total > 0 ? `${(v / b.total) * 100}%` : '0%');
            return (
              <div key={b.key} className="flex min-w-[52px] flex-1 flex-col items-center gap-1">
                <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--ink-2)' }}>
                  {formatShortUsd(b.total)}
                </span>
                <div className="flex h-36 w-full items-end">
                  <div
                    className="flex w-full flex-col-reverse overflow-hidden rounded-t-md"
                    style={{ height: `${hPct}%` }}
                  >
                    {b.rec > 0 && (
                      <button
                        type="button"
                        onClick={() => drillCross(`${b.label} · Received`, b.keys.rec)}
                        style={{ height: seg(b.rec), background: '#10B981' }}
                        title={`Received: ${formatUsd(b.rec)} (${b.keys.rec.length} POs)`}
                        className="w-full hover:opacity-80"
                      />
                    )}
                    {b.eta > 0 && (
                      <button
                        type="button"
                        onClick={() => drillCross(`${b.label} · ETA arrival`, b.keys.eta)}
                        style={{ height: seg(b.eta), background: '#3B82F6' }}
                        title={`ETA arrival: ${formatUsd(b.eta)} (${b.keys.eta.length} POs)`}
                        className="w-full hover:opacity-80"
                      />
                    )}
                    {b.late > 0 && (
                      <button
                        type="button"
                        onClick={() => drillCross(`${b.label} · ETA past due`, b.keys.late)}
                        style={{ height: seg(b.late), background: '#F59E0B' }}
                        title={`ETA past due: ${formatUsd(b.late)} (${b.keys.late.length} POs)`}
                        className="w-full hover:opacity-80"
                      />
                    )}
                    {b.need > 0 && (
                      <button
                        type="button"
                        onClick={() => drillCross(`${b.label} · Needed onboard`, b.keys.need)}
                        style={{ height: seg(b.need), background: '#8B5CF6' }}
                        title={`Needed onboard: ${formatUsd(b.need)} (${b.keys.need.length} POs)`}
                        className="w-full hover:opacity-80"
                      />
                    )}
                  </div>
                </div>
                <span className="text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
                  {b.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Ship Ranking + Top Suppliers + Top Requisitioners */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="studio-panel rounded-xl p-4 lg:col-span-1">
          <h3 className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
            Ship Ranking
          </h3>
          <div className="studio-divide-y mt-2.5 text-[12.5px]">
            {rollup.byShip.map((s) => (
              <button
                key={s.vessel}
                type="button"
                onClick={() => drillCross(s.name, s.poKeys)}
                className="flex w-full items-center justify-between gap-2 py-1.5 text-left hover:opacity-80"
              >
                <div>
                  <div className="font-semibold" style={{ color: 'var(--ink)' }}>{s.name}</div>
                  <div className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                    HT {formatShortUsd(s.ht)} · Mar {formatShortUsd(s.mar)} · RF {formatShortUsd(s.rf)}
                  </div>
                </div>
                <span className="font-mono-code font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                  {formatUsd(s.total)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="studio-panel rounded-xl p-4">
          <h3 className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
            Top OpEx Suppliers
          </h3>
          <div className="studio-divide-y mt-2.5 text-[12.5px]">
            {rollup.topSuppliers.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => drillCross(s.name, s.poKeys)}
                className="flex w-full items-center justify-between gap-2 py-1.5 text-left hover:opacity-80"
              >
                <span className="truncate font-medium" style={{ color: 'var(--ink)' }}>{s.name}</span>
                <span className="font-mono-code shrink-0 font-semibold tabular-nums" style={{ color: 'var(--ink-2)' }}>
                  {formatShortUsd(s.usd)} ({s.pos})
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="studio-panel rounded-xl p-4">
          <h3 className="text-[14px] font-bold" style={{ color: 'var(--ink)' }}>
            Top Requisitioners
          </h3>
          <div className="studio-divide-y mt-2.5 text-[12.5px]">
            {rollup.topRequesters.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => drillCross(s.name, s.poKeys)}
                className="flex w-full items-center justify-between gap-2 py-1.5 text-left hover:opacity-80"
              >
                <span className="truncate font-medium" style={{ color: 'var(--ink)' }}>{s.name}</span>
                <span className="font-mono-code shrink-0 font-semibold tabular-nums" style={{ color: 'var(--ink-2)' }}>
                  {formatShortUsd(s.usd)} ({s.pos})
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const LegendDot: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--ink-2)' }}>
    <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
    {label}
  </span>
);
