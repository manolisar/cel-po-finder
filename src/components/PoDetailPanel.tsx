import React from 'react';
import {
  AlertTriangle,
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

interface PoDetailPanelProps {
  po: PoRecord;
  onClose?: () => void;
  onNavigatePo?: (key: string) => void;
  banner?: { label: string; tone?: 'green' | 'blue' | 'amber' };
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

export const PoDetailPanel: React.FC<PoDetailPanelProps> = ({
  po,
  onClose,
  onNavigatePo,
  banner,
}) => {
  const { rows, structure, showToast, focusPo } = usePoStore();
  const steps = buildWorkflowSteps(po);
  const tone = statusTone(po.status);

  const navigate = (key: string) => {
    if (onNavigatePo) onNavigatePo(key);
    else focusPo(key);
  };

  const copy = (e: React.MouseEvent, txt: string, label: string) => {
    e.stopPropagation();
    if (!txt) return;
    navigator.clipboard?.writeText(txt).then(
      () => showToast(`Copied ${label}: ${txt}`),
      () => showToast(`${label}: ${txt}`)
    );
  };

  const hasAlerts =
    Boolean(po.lateAny) ||
    po.amosDiff.length > 0 ||
    po.orgMix.length > 0 ||
    po.replacedByKeys.length > 0 ||
    po.replacesKeys.length > 0;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="studio-inset cursor-default border-t px-4 py-3.5 text-[12.5px]"
      style={{
        borderColor: 'var(--border)',
      }}
    >
      {/* Optional context banner (e.g., Replacement PO inline preview) */}
      {banner && (
        <div
          className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-[12px] font-semibold"
          style={{
            background: `var(--st-${banner.tone || 'green'}-bg)`,
            borderColor: `var(--st-${banner.tone || 'green'}-bd)`,
            color: `var(--st-${banner.tone || 'green'}-fg)`,
          }}
        >
          <span>{banner.label}</span>
          <button
            type="button"
            onClick={() => focusPo(po.key)}
            className="inline-flex items-center gap-1 underline"
          >
            Open in Purchase orders
            <ExternalLink className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Top Action & Summary Strip */}
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={(e) => copy(e, po.po, 'Oracle PO #')}
              className="font-mono-code inline-flex items-center gap-1 text-[13.5px] font-bold hover:underline"
              style={{ color: 'var(--ink)' }}
              title="Copy Oracle PO #"
            >
              {po.po}
              <Copy className="h-3 w-3 opacity-60" />
            </button>
            {po.amos && (
              <button
                type="button"
                onClick={(e) => copy(e, po.amos, 'AMOS #')}
                className="font-mono-code inline-flex items-center gap-1 text-[12px] hover:underline"
                style={{ color: 'var(--ink-2)' }}
                title="Copy AMOS #"
              >
                AMOS {po.amos}
                <Copy className="h-3 w-3 opacity-60" />
              </button>
            )}
            <span className={`st-pill st-${tone}`} title={formatStatus(po.status)}>
              <span className="st-pill-text">{formatStatus(po.status)}</span>
            </span>
            <span className="text-[12px]" style={{ color: 'var(--ink-3)' }}>
              {shipName(po.vessel)} · {po.supplier || 'No supplier'}
            </span>
          </div>
          {po.desc && po.desc !== po.title && (
            <p className="mt-1 text-[12px]" style={{ color: 'var(--ink-2)' }}>
              {po.desc}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <div className="font-mono-code text-[14.5px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
              {formatUsd(po.isVoid ? po.void : po.live, true)}
            </div>
            {typeof po.amosCost === 'number' && po.amosCost > 0 && (
              <div className="text-[11px] italic" style={{ color: 'var(--ink-3)' }}>
                AMOS est: {po.amosCurrency && po.amosCurrency !== 'USD' ? `${po.amosCurrency} ` : '$'}
                {po.amosCost.toLocaleString()}
              </div>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-md border transition-colors hover:opacity-80"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--ink-2)',
              }}
              title="Collapse details (Esc)"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main 2-column info row: Workflow & Alerts + Metadata Grid */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Left: 5-Step Workflow Stepper + Alerts */}
        <div className="space-y-2.5 lg:col-span-5">
          <div
            className="studio-panel rounded-xl p-3"
          >
            <div
              className="mb-2 text-[10.5px] font-bold tracking-wider uppercase"
              style={{ color: 'var(--ink-3)' }}
            >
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
                        : 'var(--canvas)',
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

          {hasAlerts && (
            <div className="space-y-1.5">
              {po.lateAny && (
                <div
                  className="flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-[12px]"
                  style={{
                    background: 'var(--st-amber-bg)',
                    borderColor: 'var(--st-amber-bd)',
                    color: 'var(--st-amber-fg)',
                  }}
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    <strong>{po.lateAny.days} days past due</strong> (due {formatDateShort(po.lateAny.due)})
                  </span>
                </div>
              )}

              {po.amosDiff.map((d, i) => (
                <div
                  key={i}
                  className="rounded-lg border px-2.5 py-1.5 text-[12px]"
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
                  className="rounded-lg border px-2.5 py-1.5 text-[12px]"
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
                  className="flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px]"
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
                        onClick={() => navigate(k)}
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
                  className="flex flex-wrap items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px]"
                  style={{
                    background: 'var(--surface)',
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
                        onClick={() => navigate(k)}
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
        </div>

        {/* Right: Property Grid */}
        <div
          className="studio-panel grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl p-3 text-[12px] sm:grid-cols-3 lg:col-span-7"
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
      </div>

      {/* Line Items Table */}
      <div
        className="studio-panel mt-3 overflow-hidden rounded-xl"
      >
        <div
          className="flex items-center justify-between border-b px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase"
          style={{ background: 'var(--surface-2)', borderColor: 'var(--border)', color: 'var(--ink-3)' }}
        >
          <span>Line Items ({po.items.length})</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--ink-3)' }}>
                <th className="w-10 px-2.5 py-1.5 text-left font-semibold">#</th>
                <th className="w-44 px-2 py-1.5 text-left font-semibold">Status</th>
                <th className="px-2 py-1.5 text-left font-semibold">Description / Part & Maker Ref</th>
                <th className="w-28 px-2 py-1.5 text-left font-semibold">Qty / Rec</th>
                <th className="w-28 px-2 py-1.5 text-left font-semibold">ETA / Rec</th>
                <th className="w-56 px-2 py-1.5 text-left font-semibold">Chart of Account</th>
                <th className="w-24 px-3 py-1.5 text-right font-semibold">USD</th>
              </tr>
            </thead>
            <tbody>
              {po.items.map((it) => {
                const nat = naturalOfAccount(it.a);
                const desc = accountDescription(nat, structure);
                const isVoid = statusGroup(it.st) === 'void';
                const lTone = statusTone(it.st);
                return (
                  <tr
                    key={`${it.n}-${it.a}-${it.no}`}
                    className="border-t align-top"
                    style={{
                      borderColor: 'var(--border)',
                      background: isVoid ? 'var(--surface-2)' : 'transparent',
                      opacity: isVoid ? 0.72 : 1,
                    }}
                  >
                    <td className="px-2.5 py-2 font-mono-code font-bold" style={{ color: 'var(--ink-3)' }}>
                      {it.n}
                    </td>
                    <td className="max-w-[176px] overflow-hidden px-2 py-2">
                      <span
                        className={`st-pill st-${lTone} !px-2 !py-0.5 !text-[10.5px]`}
                        title={formatStatus(it.st)}
                      >
                        <span className="st-pill-text">{formatStatus(it.st)}</span>
                      </span>
                      {it.lt && (
                        <div className="mt-0.5 truncate text-[10.5px]" style={{ color: 'var(--ink-3)' }}>
                          {it.lt}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-2">
                      <div
                        className={`font-medium leading-snug ${isVoid ? 'line-through' : ''}`}
                        style={{ color: 'var(--ink)' }}
                      >
                        {it.d || '(No description)'}
                      </div>
                      {(it.no || it.mk) && (
                        <div className="mt-0.5 flex flex-wrap gap-x-3 font-mono-code text-[11px]" style={{ color: 'var(--ink-3)' }}>
                          {it.no && <span>Item: {it.no}</span>}
                          {it.mk && <span>Maker: {it.mk}</span>}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-2 font-mono-code text-[11.5px] tabular-nums" style={{ color: 'var(--ink-2)' }}>
                      {it.q != null ? (
                        <div>
                          {it.q} {it.u}
                          {it.rq != null && (
                            <div className="text-[10.5px]" style={{ color: 'var(--ink-3)' }}>
                              {it.rq} rec
                            </div>
                          )}
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-2 py-2 font-mono-code text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
                      {it.et && <div>ETA {formatDateShort(it.et)}</div>}
                      {it.rd && <div>Rec {formatDateShort(it.rd)}</div>}
                      {!it.et && !it.rd && '—'}
                    </td>
                    <td className="px-2 py-2" title={desc ? `${it.a} — ${desc}` : it.a}>
                      <div className="font-mono-code text-[11px]" style={{ color: 'var(--ink-2)' }}>
                        {it.a || '—'}
                      </div>
                      {desc && (
                        <div className="truncate text-[11px]" style={{ color: 'var(--ink-3)' }}>
                          {desc}
                        </div>
                      )}
                    </td>
                    <td
                      className="px-3 py-2 text-right font-mono-code font-bold tabular-nums"
                      style={{ color: 'var(--ink)' }}
                    >
                      {formatUsd(it.usd, true)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const Prop: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="min-w-0">
    <div className="text-[10px] font-semibold uppercase" style={{ color: 'var(--ink-3)' }}>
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
