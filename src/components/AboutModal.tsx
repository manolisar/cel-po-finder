import React, { useEffect, useRef } from 'react';
import {
  ClipboardCheck,
  Layers,
  Lock,
  PieChart,
  Sparkles,
  X,
} from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

const HIGHLIGHTS = [
  {
    icon: Layers,
    colorVar: 'var(--accent)',
    title: 'Unified Fleet Procurement',
    body: 'Merges split Oracle HUB-1018 POs, HUB-1019 open requisitions, and shipboard AMOS reports across every org, ship, and CapEx project — complete with inline 5-step order timelines and instant ⌘K search.',
  },
  {
    icon: PieChart,
    colorVar: 'var(--st-violet-fg)',
    title: 'OpEx GMO & Refurbishment',
    body: 'Separates operational spend between GMO and Refurbishment, tracking drydock share, monthly or quarterly delivery stages, ship rankings, and top suppliers.',
  },
  {
    icon: ClipboardCheck,
    colorVar: 'var(--st-amber-fg)',
    title: 'Account & Cancelled Audits',
    body: 'Flags likely Marine or misrouted orders inside Hotel Technical with locally saved review verdicts, and matches cancelled POs against recreated fleet replacements.',
  },
  {
    icon: Lock,
    colorVar: 'var(--st-green-fg)',
    title: '100% Local & Private',
    body: 'Runs entirely inside your browser Web Worker under a strict connect-src none policy. Excel files stay on your machine and nothing is ever uploaded.',
  },
] as const;

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === 'Tab') {
        const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        );
        if (focusables && focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onMouseDown={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-modal-title"
        className="studio-popover max-h-[88vh] w-full max-w-[580px] overflow-y-auto rounded-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl shadow-xs">
              <img src="./favicon.svg" alt="" className="h-11 w-11" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="about-modal-title"
                  className="text-[16px] font-bold tracking-tight"
                  style={{ color: 'var(--ink)' }}
                >
                  CEL PO Finder
                </h2>
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                  style={{ background: 'var(--surface-2)', color: 'var(--ink-3)' }}
                >
                  v4.0
                </span>
              </div>
              <p className="mt-0.5 text-[12.5px]" style={{ color: 'var(--ink-3)' }}>
                Celebrity Cruises Fleet Purchase Order, Requisition &amp; AMOS Workspace
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            aria-label="Close About dialog"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors hover:opacity-80"
            style={{
              background: 'var(--surface)',
              borderColor: 'var(--border)',
              color: 'var(--ink-2)',
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Short Story */}
        <div className="space-y-4 px-5 py-4">
          <div className="space-y-2 text-[13px] leading-relaxed" style={{ color: 'var(--ink-2)' }}>
            <p>
              Keeping a fleet moving means tracking thousands of spare parts, drydock services, and
              shipboard requests across disconnected worlds — Oracle{' '}
              <code className="font-mono-code text-[12px]">HUB-1018</code> Purchase Orders,{' '}
              <code className="font-mono-code text-[12px]">HUB-1019</code> Requisitions, and{' '}
              <code className="font-mono-code text-[12px]">AMOS</code> Order Reports. Answering a
              simple question like <em>&ldquo;Was this cancelled order recreated?&rdquo;</em> or{' '}
              <em>&ldquo;Which shipboard requests are still waiting on Oracle?&rdquo;</em> used to
              mean wrestling with massive spreadsheets, VLOOKUPs, and manual cross-checks.
            </p>
            <p>
              <strong style={{ color: 'var(--ink)' }}>CEL PO Finder</strong> was built to turn
              those raw exports into one calm, fast, offline command center. Point it at your local{' '}
              <code className="font-mono-code text-[12px]">PO_Data</code> folder (or drop in your
              Excel files), and in seconds every line is deduplicated, mapped to its Celebrity ship
              and org, decoded against the Chart of Accounts, and ready to inspect, audit, or
              export.
            </p>
          </div>

          {/* Key Capabilities */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border p-3"
                  style={{
                    background: 'var(--canvas)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div
                    className="flex items-center gap-1.5 text-[12.5px] font-semibold"
                    style={{ color: 'var(--ink)' }}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: item.colorVar }} />
                    {item.title}
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed" style={{ color: 'var(--ink-3)' }}>
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Credits */}
          <div
            className="rounded-xl border px-4 py-3.5"
            style={{
              background: 'var(--accent-soft)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <div
              className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider uppercase"
              style={{ color: 'var(--accent)' }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Credits
            </div>
            <div className="mt-1.5 text-[13px]" style={{ color: 'var(--ink-2)' }}>
              <span className="font-medium" style={{ color: 'var(--ink-3)' }}>
                Created by:{' '}
              </span>
              <strong className="font-semibold" style={{ color: 'var(--ink)' }}>
                Emmanouil Archontakis &amp; Theologos Raptopoulos + AI
              </strong>
            </div>
            <p className="mt-1 text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
              Crafted for the Celebrity Cruises Fleet Technical &amp; Marine Operations teams.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between gap-3 border-t px-5 py-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <span className="text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
            Press <kbd className="font-mono-code rounded border px-1 py-0.5 text-[10.5px]" style={{ borderColor: 'var(--border-strong)' }}>ESC</kbd> to close
          </span>
          <button
            type="button"
            onClick={onClose}
            className="studio-btn-primary rounded-lg px-4 py-1.5 text-[12.5px] font-semibold text-white"
            style={{ background: 'var(--accent-solid)' }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
