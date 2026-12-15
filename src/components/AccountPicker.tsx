import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface AccountOption {
  code: string;
  desc: string;
  count: number;
}

interface AccountPickerProps {
  options: AccountOption[];
  selected: string[]; // empty = all
  onChange: (next: string[]) => void;
}

export const AccountPicker: React.FC<AccountPickerProps> = ({ options, selected, onChange }) => {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.code.toLowerCase().includes(q) || o.desc.toLowerCase().includes(q)
    );
  }, [options, filter]);

  const allSelected = selected.length === 0;
  const selSet = useMemo(() => new Set(selected), [selected]);

  const toggle = (code: string) => {
    if (allSelected) {
      // Uncheck one from all -> select everything except this one
      const next = options.map((o) => o.code).filter((c) => c !== code);
      onChange(next);
      return;
    }
    const next = selSet.has(code)
      ? selected.filter((c) => c !== code)
      : [...selected, code];
    if (next.length === options.length || next.length === 0) {
      onChange([]);
    } else {
      onChange(next);
    }
  };

  const label = allSelected
    ? 'All accounts'
    : selected.length === 1
    ? `${selected[0]}`
    : `${selected.length} accounts`;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 min-w-[148px] max-w-[200px] items-center justify-between gap-2 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors"
        style={{
          background: allSelected ? 'var(--surface)' : 'var(--accent-soft)',
          borderColor: allSelected ? 'var(--border)' : 'var(--accent-border)',
          color: allSelected ? 'var(--ink)' : 'var(--accent)',
        }}
      >
        <span className="truncate font-mono-code text-[12px]">{label}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
      </button>

      {open && (
        <div className="studio-popover absolute left-0 z-40 mt-1.5 w-[330px] rounded-xl p-2.5">
          {/* Search box */}
          <div
            className="mb-2 flex items-center gap-1.5 rounded-lg border px-2 py-1.5"
            style={{ background: 'var(--canvas)', borderColor: 'var(--border)' }}
          >
            <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--ink-3)' }} />
            <input
              type="text"
              autoFocus
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter accounts…"
              className="w-full bg-transparent text-[12.5px] outline-none"
              style={{ color: 'var(--ink)' }}
            />
          </div>

          {/* Select all / Clear */}
          <div className="mb-1.5 flex items-center justify-between px-1 text-[11.5px]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange([])}
                className="font-semibold hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                Select all
              </button>
              <span style={{ color: 'var(--border-strong)' }}>·</span>
              <button
                type="button"
                onClick={() => onChange(filtered.length ? [filtered[0].code] : [])}
                className="font-medium hover:underline"
                style={{ color: 'var(--ink-3)' }}
              >
                Clear
              </button>
            </div>
            <span className="tabular-nums" style={{ color: 'var(--ink-3)' }}>
              {options.length} total
            </span>
          </div>

          {/* Options list */}
          <div className="max-h-64 space-y-0.5 overflow-y-auto pr-0.5">
            {filtered.map((opt) => {
              const checked = allSelected || selSet.has(opt.code);
              return (
                <div
                  key={opt.code}
                  className="group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12px] transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <button
                    type="button"
                    onClick={() => toggle(opt.code)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                      style={{
                        background: checked ? 'var(--accent)' : 'transparent',
                        borderColor: checked ? 'var(--accent)' : 'var(--border-strong)',
                        color: '#fff',
                      }}
                    >
                      {checked && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span className="font-mono-code shrink-0 font-semibold" style={{ color: 'var(--ink)' }}>
                      {opt.code}
                    </span>
                    <span className="truncate" style={{ color: 'var(--ink-2)' }}>
                      {opt.desc}
                    </span>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onChange([opt.code]);
                        setOpen(false);
                      }}
                      className="hidden rounded px-1.5 py-0.5 text-[10.5px] font-bold group-hover:inline-block"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      Only
                    </button>
                    <span className="font-mono-code text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
                      {opt.count}
                    </span>
                  </div>
                </div>
              );
            })}
            {!filtered.length && (
              <div className="py-4 text-center text-[12px]" style={{ color: 'var(--ink-3)' }}>
                No matching accounts
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
