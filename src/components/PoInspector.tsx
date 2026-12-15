import React, { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  ExternalLink,
  X,
} from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import {
  accountDescription,
  formatDateShort,
  formatStatus,
  formatUsd,
  naturalOfAccount,
  shipName,
  statusGroup,
  statusTone,
} from '../parsers/helpers';
import { oracleStage } from '../parsers/amosParser';
import type { PoRecord } from '../types/po';

interface PoInspectorProps {
  visibleKeys: string[];
}

function buildWorkflowSteps(r: PoRecord) {
  const st = oracleStage(r);
  const cancelled = st === 'x';
  const stageNum = typeof st === 'number' ? st : 0;

  return [
    {
      label: 'AMOS',
      done: Boolean(r.amos || r.am),
      active: r.amosOnly,
      date: r.am?.created || '',
    },
    {
      label: 'Requisition',
      done: !r.amosOnly && (Boolean(r.req) || stageNum >= 1),
      active: r.isReq,
      date: r.isReq ? r.date : '',
    },
    {
      label: 'Approval',
      done: !cancelled && stageNum >= 3,
      active: !cancelled && stageNum === 2,
      date: r.lg?.approval || '',
    },
    {
      label: 'On Order',
      done: !cancelled && stageNum >= 4,
      active: !cancelled && stageNum === 3,
      date: r.isReq || r.amosOnly ? '' : r.date,
    },
    {
      label: 'Received',
      done: !cancelled && stageNum >= 5,
      active: !cancelled && stageNum === 4,
      date: r.lg?.received || r.am?.received || '',
    },
  ];
}

export const PoInspector: React.FC<PoInspectorProps> = ({ visibleKeys }) => {
  const { rows, inspectedKey, openInspector, structure, showToast } = usePoStore();

  const po = inspectedKey ? rows.find((r) => r.key === inspectedKey) || null : null;
  const currentIdx = inspectedKey ? visibleKeys.indexOf(inspectedKey) : -1;

  useEffect(() => {
    if (!inspectedKey) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        openInspector(null);
      } else if (e.key === 'ArrowDown' && currentIdx >= 0 && currentIdx < visibleKeys.length - 1) {
        e.preventDefault();
        openInspector(visibleKeys[currentIdx + 1]);
      } else if (e.key === 'ArrowUp' && currentIdx > 0) {
        e.preventDefault();
        openInspector(visibleKeys[currentIdx - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectedKey, currentIdx, visibleKeys, openInspector]);

  if (!po) return null;

  const steps = buildWorkflowSteps(po);
  const tone = statusTone(po.status);

  const copy = (txt: string, label: string) => {
    if (!txt) return;
    navigator.clipboard?.writeText(txt).then(
      () => showToast(`Copied ${label}: ${txt}`),
      () => showToast(`${label}: ${txt}`)
    );
  };

  return (
    <aside
      className="no-print studio-popover fixed top-[66px] right-3 bottom-3 z-40 flex w-[460px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl"
      aria-label="PO Inspector"
    >
      {/* Header */}
      <div
        className="flex items-start justify-between gap-2 border-b px-4 py-3"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => copy(po.po, 'Oracle PO #')}
              className="font-mono-code inline-flex items-center gap-1 text-[14.5px] font-bold hover:underline"
              style={{ color: 'var(--ink)' }}
              title="Copy Oracle PO #"
            >
              {po.po}
              <Copy className="h-3 w-3 opacity-60" />
            </button>
            <span className={`st-pill st-${tone}`}>{formatStatus(po.status)}</span>
          </div>
          {po.amos && (
            <button
              type="button"
              onClick={() => copy(po.amos, 'AMOS #')}
              className="font-mono-code mt-0.5 inline-flex items-center gap-1 text-[12px] hover:underline"
              style={{ color: 'var(--ink-3)' }}
            >
              AMOS {po.amos}
              <Copy className="h-3 w-3 opacity-60" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {currentIdx >= 0 && (
            <>
              <button
                type="button"
                disabled={currentIdx <= 0}
                onClick={() => openInspector(visibleKeys[currentIdx - 1])}
                className="flex h-7 w-7 items-center justify-center rounded-md border disabled:opacity-35"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-2)' }}
                title="Previous PO (↑)"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={currentIdx >= visibleKeys.length - 1}
                onClick={() => openInspector(visibleKeys[currentIdx + 1])}
                className="flex h-7 w-7 items-center justify-center rounded-md border disabled:opacity-35"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-2)' }}
                title="Next PO (↓)"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => openInspector(null)}
            className="flex h-7 w-7 items-center justify-center rounded-md border"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-2)' }}
            title="Close inspector (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
        {/* Title & Amount */}
        <div>
          <h3 className="text-[14.5px] font-bold leading-snug" style={{ color: 'var(--ink)' }}>
            {po.title || '(Untitled order)'}
          </h3>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="text-[12.5px]" style={{ color: 'var(--ink-2)' }}>
              {shipName(po.vessel)} · {po.supplier || 'No supplier'}
            </span>
            <span className="font-mono-code text-[16px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {formatUsd(po.isVoid ? po.void : po.live, true)}
            </span>
          </div>
          {typeof po.amosCost === 'number' && po.amosCost > 0 && (
            <div className="mt-0.5 text-right text-[11.5px] italic" style={{ color: 'var(--ink-3)' }}>
              AMOS est: {po.amosCurrency && po.amosCurrency !== 'USD' ? `${po.amosCurrency} ` : '$'}
              {po.amosCost.toLocaleString()}
            </div>
          )}
        </div>

        {/* 5-Step Workflow Stepper */}
        <div
          className="rounded-xl border p-3"
          style={{ background: 'var(--canvas)', borderColor: 'var(--border)' }}
        >
          <div className="mb-2 text-[11px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-3)' }}>
            Procurement Workflow {po.isVoid ? '· Cancelled' : ''}
          </div>
          <div className="grid grid-cols-5 gap-1">
            {steps.map((s, idx) => (
              <div key={s.label} className="flex flex-col items-center text-center">
                <div
                  className="flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-bold"
                  style={{
                    background: s.done
                      ? 'var(--st-green-bg)'
                      : s.active
                      ? 'var(--accent-soft)'
                      : 'var(--surface)',
                    borderColor: s.done
                      ? 'var(--st-green-bd)'
                      : s.active
                      ? 'var(--accent)'
                      : 'var(--border-strong)',
                    color: s.done
                      ? 'var(--st-green-fg)'
                      : s.active
                      ? 'var(--accent)'
                      : 'var(--ink-3)',
                  }}
                >
                  {s.done ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
                </div>
                <span className="mt-1 text-[10.5px] font-semibold" style={{ color: 'var(--ink-2)' }}>
                  {s.label}
                </span>
                {s.date && (
                  <span className="font-mono-code text-[9.5px]" style={{ color: 'var(--ink-3)' }}>
                    {formatDateShort(s.date)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Warnings: Past Due, AMOS diff, Org mix, Replacement links */}
        {(po.lateAny || po.amosDiff.length > 0 || po.orgMix.length > 0 || po.replacedByKeys.length > 0 || po.replacesKeys.length > 0) && (
          <div className="space-y-1.5">
            {po.lateAny && (
              <div
                className="flex items-start gap-2 rounded-lg border px-3 py-2 text-[12px]"
                style={{
                  background: 'var(--st-amber-bg)',
                  borderColor: 'var(--st-amber-bd)',
                  color: 'var(--st-amber-fg)',
                }}
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  <strong>{po.lateAny.days} days past due</strong> (due {formatDateShort(po.lateAny.due)})
                </span>
              </div>
            )}

            {po.amosDiff.map((d, i) => (
              <div
                key={i}
                className="rounded-lg border px-3 py-2 text-[12px]"
                style={{
                  background: 'var(--st-violet-bg)',
                  borderColor: 'var(--st-violet-bd)',
                  color: 'var(--st-violet-fg)',
                }}
              >
                {d.text}
              </div>
            ))}

            {po.orgMix.map((m, i) => (
              <div
                key={i}
                className="rounded-lg border px-3 py-2 text-[12px]"
                style={{
                  background: 'var(--st-red-bg)',
                  borderColor: 'var(--st-red-bd)',
                  color: 'var(--st-red-fg)',
                }}
              >
                <strong className="font-mono-code">{m.acct}</strong>: {m.why}
              </div>
            ))}

            {po.replacedByKeys.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px]"
                style={{
                  background: 'var(--st-green-bg)',
                  borderColor: 'var(--st-green-bd)',
                  color: 'var(--st-green-fg)',
                }}
              >
                <span>Replaced by:</span>
                {po.replacedByKeys.map((k) => {
                  const rep = rows.find((x) => x.key === k);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => openInspector(k)}
                      className="font-mono-code inline-flex items-center gap-1 font-bold underline"
                    >
                      {rep?.po || k}
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  );
                })}
              </div>
            )}

            {po.replacesKeys.length > 0 && (
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-lg border px-3 py-2 text-[12px]"
                style={{
                  background: 'var(--surface-2)',
                  borderColor: 'var(--border)',
                  color: 'var(--ink-2)',
                }}
              >
                <span>Replaces cancelled PO:</span>
                {po.replacesKeys.map((k) => {
                  const old = rows.find((x) => x.key === k);
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => openInspector(k)}
                      className="font-mono-code inline-flex items-center gap-1 font-bold underline"
                    >
                      {old?.po || k}
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Property Grid */}
        <div
          className="grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-xl border p-3 text-[12px]"
          style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
        >
          <Prop label="Order Date" value={formatDateShort(po.date)} mono />
          <Prop label="ETA / Need By" value={formatDateShort(po.eta)} mono />
          <Prop label="Requisition #" value={po.req || '—'} mono />
          <Prop label="AMOS Status" value={po.amosStatus || '—'} />
          <Prop label="Requisitioner" value={po.requester || '—'} />
          <Prop label="Buyer" value={po.buyer || '—'} />
          {po.lg?.approver && <Prop label="Final Approver" value={po.lg.approver} />}
          {po.lg?.project && <Prop label="Project #" value={po.lg.project} mono />}
          {po.lg?.promised && <Prop label="Promised Date" value={formatDateShort(po.lg.promised)} mono />}
          {po.lg?.port && <Prop label="Port" value={po.lg.port} />}
          {po.lg?.invoice && <Prop label="Invoice #" value={po.lg.invoice} mono />}
          <Prop label="Order Owner" value={po.owner} />
          {po.priority && <Prop label="Priority" value={po.priority} />}
        </div>

        {/* Line Items */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[11.5px] font-bold tracking-wider uppercase" style={{ color: 'var(--ink-3)' }}>
              Line Items ({po.items.length})
            </span>
          </div>
          <div className="space-y-2">
            {po.items.map((it) => {
              const nat = naturalOfAccount(it.a);
              const desc = accountDescription(nat, structure);
              const isVoid = statusGroup(it.st) === 'void';
              const lTone = statusTone(it.st);
              return (
                <div
                  key={`${it.n}-${it.a}-${it.no}`}
                  className="rounded-xl border p-2.5 text-[12px]"
                  style={{
                    borderColor: 'var(--border)',
                    background: isVoid ? 'var(--surface-2)' : 'var(--surface)',
                    opacity: isVoid ? 0.72 : 1,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-code text-[11px] font-bold" style={{ color: 'var(--ink-3)' }}>
                          #{it.n}
                        </span>
                        <span className={`st-pill st-${lTone} !px-1.5 !py-0 !text-[10px]`}>
                          {formatStatus(it.st)}
                        </span>
                        {it.lt && (
                          <span className="text-[10.5px]" style={{ color: 'var(--ink-3)' }}>
                            {it.lt}
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-1 font-medium leading-snug ${isVoid ? 'line-through' : ''}`}
                        style={{ color: 'var(--ink)' }}
                      >
                        {it.d || '(No description)'}
                      </p>
                    </div>
                    <span className="font-mono-code shrink-0 font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {formatUsd(it.usd, true)}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]" style={{ color: 'var(--ink-3)' }}>
                    {it.no && (
                      <span className="font-mono-code">Item: {it.no}</span>
                    )}
                    {it.mk && (
                      <span className="font-mono-code">Maker: {it.mk}</span>
                    )}
                    {it.q != null && (
                      <span className="tabular-nums">
                        Qty: {it.q} {it.u}
                        {it.rq != null ? ` (${it.rq} rec)` : ''}
                      </span>
                    )}
                    {it.et && <span>ETA: {formatDateShort(it.et)}</span>}
                    {it.rd && <span>Rec: {formatDateShort(it.rd)}</span>}
                  </div>

                  {it.a && (
                    <div
                      className="mt-1.5 truncate border-t pt-1 font-mono-code text-[10.5px]"
                      style={{ borderColor: 'var(--border)', color: 'var(--ink-3)' }}
                      title={`${it.a}${desc ? ` — ${desc}` : ''}`}
                    >
                      {it.a}
                      {desc ? ` · ${desc}` : ''}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};

const Prop: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="min-w-0">
    <div className="text-[10.5px] font-semibold uppercase" style={{ color: 'var(--ink-3)' }}>
      {label}
    </div>
    <div
      className={`truncate font-medium ${mono ? 'font-mono-code' : ''}`}
      style={{ color: 'var(--ink)' }}
      title={value}
    >
      {value}
    </div>
  </div>
);
