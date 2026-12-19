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
  const [noneMode, setNoneMode] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      setNoneMode(false);
      return;
    }
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const hasFilter = filter.trim().length > 0;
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
    if (noneMode) {
      setNoneMode(false);
      onChange(options.length === 1 ? [] : [code]);
      return;
    }
    if (allSelected) {
      // Uncheck one from all -> select everything except this one
      const next = options.map((o) => o.code).filter((c) => c !== code);
      if (next.length === 0) {
        setNoneMode(true);
      } else {
        onChange(next);
      }
      return;
    }
    const next = selSet.has(code)
      ? selected.filter((c) => c !== code)
      : [...selected, code];
    if (next.length === 0) {
      setNoneMode(true);
    } else if (next.length === options.length) {
      onChange([]);
    } else {
      onChange(next);
    }
  };

  const handleSelectAll = () => {
    setNoneMode(false);
    if (!hasFilter) {
      onChange([]);
      return;
    }
    const matching = filtered.map((o) => o.code);
    if (!matching.length) return;
    onChange(matching.length === options.length ? [] : matching);
  };

  const handleClear = () => {
    if (!hasFilter) {
      setNoneMode(true);
      return;
    }
    const current = noneMode
      ? []
      : allSelected
      ? options.map((o) => o.code)
      : selected;
    const matchSet = new Set(filtered.map((o) => o.code));
    const remaining = current.filter((c) => !matchSet.has(c));
    if (remaining.length === 0) {
      setNoneMode(true);
    } else {
      setNoneMode(false);
      onChange(remaining);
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
        className="flex h-8 min-w-[138px] max-w-[190px] items-center justify-between gap-2 rounded-lg border px-2.5 text-[12px] font-medium transition-colors"
        style={{
          background: allSelected ? 'var(--surface)' : 'var(--pill-active-bg)',
          borderColor: allSelected ? 'var(--border)' : 'var(--pill-active-bd)',
          color: allSelected ? 'var(--ink)' : '#FFFFFF',
        }}
      >
        <span className={`truncate text-[12px] ${selected.length === 1 ? 'font-mono-code' : ''}`}>{label}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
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
          <div className="mb-1.5 flex items-center justify-between px-1 text-[12px]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                className="font-semibold hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                {hasFilter ? `Select matching (${filtered.length})` : 'Select all'}
              </button>
              <span style={{ color: 'var(--border-strong)' }}>·</span>
              <button
                type="button"
                onClick={handleClear}
                className="font-medium hover:underline"
                style={{ color: 'var(--ink-3)' }}
              >
                {hasFilter ? 'Clear matching' : 'Deselect all'}
              </button>
            </div>
            <span className="tabular-nums" style={{ color: 'var(--ink-3)' }}>
              {hasFilter ? `${filtered.length} / ${options.length}` : `${options.length} total`}
            </span>
          </div>

          {noneMode && (
            <div
              className="mb-1.5 rounded-lg px-2 py-1 text-[11px]"
              style={{ background: 'var(--surface-2)', color: 'var(--ink-2)' }}
            >
              Pick one or more accounts to filter.
            </div>
          )}

          {/* Options list */}
          <div className="max-h-64 space-y-0.5 overflow-y-auto pr-0.5">
            {filtered.map((opt) => {
              const checked = !noneMode && (allSelected || selSet.has(opt.code));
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
                        setNoneMode(false);
                        onChange([opt.code]);
                        setOpen(false);
                      }}
                      className="rounded px-1.5 py-0.5 text-[11px] font-semibold opacity-45 transition-opacity focus:opacity-100 group-hover:opacity-100"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                    >
                      Only
                    </button>
                    <span className="text-[11px] tabular-nums" style={{ color: 'var(--ink-3)' }}>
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
