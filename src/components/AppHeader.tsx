import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FolderSync,
  Moon,
  Printer,
  Search,
  Sun,
  Trash2,
  Upload,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { supportsDirectoryPicker } from '../parsers/folderSync';

interface AppHeaderProps {
  onImportClick: () => void;
  onExportCurrent: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ onImportClick, onExportCurrent }) => {
  const {
    rows,
    sources,
    warnings,
    foodDropped,
    folderName,
    lastSyncedAt,
    loading,
    theme,
    toggleTheme,
    setCmdkOpen,
    pickAndSyncFolder,
    syncSavedFolder,
    clearData,
    structureSource,
  } = usePoStore();

  const [statusOpen, setStatusOpen] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const canPickFolder = supportsDirectoryPicker();

  useEffect(() => {
    if (!statusOpen) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setStatusOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [statusOpen]);

  const hasData = rows.length > 0;
  const syncTimeLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <header
      className="no-print sticky top-0 z-30 flex h-[54px] items-center justify-between gap-3 border-b px-4"
      style={{
        background: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      {/* Left: Brand Identity */}
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg shadow-xs">
          <img src="./favicon.svg" alt="" className="h-8 w-8" />
        </div>
        <div className="flex items-baseline gap-2 truncate">
          <span className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
            CEL PO Finder
          </span>
          <span
            className="hidden rounded-full px-2 py-0.5 text-[11px] font-semibold sm:inline-flex"
            style={{
              background: 'var(--surface-2)',
              color: 'var(--ink-3)',
            }}
          >
            v4.0
          </span>
        </div>
      </div>

      {/* Center: Ctrl+K Quick Command Trigger */}
      <button
        type="button"
        onClick={() => setCmdkOpen(true)}
        className="group flex h-9 w-full max-w-[420px] items-center justify-between gap-2 rounded-lg border px-3 text-left text-[13px] transition-colors"
        style={{
          background: 'var(--canvas)',
          borderColor: 'var(--border)',
          color: 'var(--ink-3)',
        }}
        title="Open Quick Command Palette (Ctrl+K / ⌘K)"
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <Search className="h-3.5 w-3.5 shrink-0 opacity-75" />
          <span className="truncate">Jump to PO #, AMOS #, org, or action…</span>
        </span>
        <kbd
          className="font-mono-code hidden shrink-0 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold sm:inline-block"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--ink-2)',
          }}
        >
          ⌘K
        </kbd>
      </button>

      {/* Right: Data status popover + actions */}
      <div className="flex shrink-0 items-center gap-1.5">
        {/* Data Status Popover */}
        <div className="relative" ref={popRef}>
          <button
            type="button"
            onClick={() => setStatusOpen((v) => !v)}
            className="flex h-9 items-center gap-2 rounded-lg border px-2.5 text-[12.5px] font-medium transition-colors"
            style={{
              background: hasData ? 'var(--surface)' : 'var(--surface-2)',
              borderColor: warnings.length ? 'var(--st-amber-bd)' : 'var(--border)',
              color: 'var(--ink-2)',
            }}
          >
            {warnings.length > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
            ) : hasData ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Database className="h-3.5 w-3.5 opacity-65" />
            )}
            <span className="hidden tabular-nums md:inline">
              {hasData ? `${rows.length.toLocaleString()} POs` : 'No data'}
            </span>
          </button>

          {statusOpen && (
            <div className="studio-popover absolute right-0 mt-2 w-[340px] rounded-xl p-3.5 text-[12.5px]">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold" style={{ color: 'var(--ink)' }}>
                  Local Data Status
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  100% client-side
                </span>
              </div>

              {folderName && (
                <div
                  className="mb-2.5 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[12px]"
                  style={{ background: 'var(--surface-2)' }}
                >
                  <span className="truncate">
                    Folder: <strong className="font-mono-code">{folderName}</strong>
                  </span>
                  {syncTimeLabel && (
                    <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                      {syncTimeLabel}
                    </span>
                  )}
                </div>
              )}

              {sources.length > 0 ? (
                <ul className="mb-2.5 max-h-44 space-y-1.5 overflow-auto">
                  {sources.map((s) => (
                    <li
                      key={`${s.name}-${s.modified}`}
                      className="flex items-center justify-between gap-2 rounded-md border px-2 py-1"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium" style={{ color: 'var(--ink)' }}>
                          {s.name}
                        </div>
                        <div className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                          {s.kind.toUpperCase()} · {s.rows.toLocaleString()} rows
                        </div>
                      </div>
                      {s.truncated && (
                        <span className="st-pill st-amber shrink-0">150k cap</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mb-2.5 text-[12px]" style={{ color: 'var(--ink-3)' }}>
                  Import HUB-1018, HUB-1019, and AMOS Excel exports locally. Nothing is ever uploaded.
                </p>
              )}

              {foodDropped.lines > 0 && (
                <div className="mb-2 text-[11.5px]" style={{ color: 'var(--ink-3)' }}>
                  Excluded food account <code>121101</code>: {foodDropped.lines.toLocaleString()} lines
                  {foodDropped.pos ? ` (${foodDropped.pos} food-only POs)` : ''}.
                </div>
              )}

              <div
                className="mb-2.5 border-t pt-2 text-[11.5px]"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-3)' }}
              >
                Account structure:{' '}
                <strong style={{ color: 'var(--ink-2)' }}>{structureSource.name}</strong> (
                {structureSource.counts.accounts} accounts, {structureSource.counts.ships} ships)
              </div>

              {warnings.length > 0 && (
                <div
                  className="mb-2.5 max-h-28 space-y-1 overflow-auto rounded-lg border p-2 text-[11.5px]"
                  style={{
                    background: 'var(--st-amber-bg)',
                    borderColor: 'var(--st-amber-bd)',
                    color: 'var(--st-amber-fg)',
                  }}
                >
                  {warnings.map((w, i) => (
                    <div key={i}>• {w}</div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setStatusOpen(false);
                    onImportClick();
                  }}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--ink)' }}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import Excel…
                </button>
                {hasData && (
                  <button
                    type="button"
                    onClick={() => {
                      clearData();
                      setStatusOpen(false);
                    }}
                    className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    style={{ borderColor: 'var(--st-red-bd)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Folder Sync or Import */}
        {canPickFolder ? (
          <button
            type="button"
            disabled={loading}
            onClick={() => (folderName ? syncSavedFolder(false) : pickAndSyncFolder())}
            className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold text-white transition-colors disabled:opacity-50"
            style={{ background: 'var(--accent)' }}
            title={folderName ? `Sync "${folderName}" folder` : 'Connect local PO_Data folder'}
          >
            <FolderSync className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{folderName ? 'Sync' : 'Sync folder'}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={loading}
            onClick={onImportClick}
            className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold text-white transition-colors disabled:opacity-50"
            style={{ background: 'var(--accent)' }}
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Import Excel</span>
          </button>
        )}

        {hasData && (
          <>
            <button
              type="button"
              onClick={onExportCurrent}
              className="flex h-9 w-9 items-center justify-center rounded-lg border transition-colors"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--ink-2)',
              }}
              title="Export current view to Excel"
            >
              <Download className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden h-9 w-9 items-center justify-center rounded-lg border transition-colors sm:flex"
              style={{
                background: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--ink-2)',
              }}
              title="Print summary (A4 landscape)"
            >
              <Printer className="h-4 w-4" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg border transition-colors"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--ink-2)',
          }}
          title={theme === 'dark' ? 'Switch to Day light theme' : 'Switch to Night watch dark theme'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
};
