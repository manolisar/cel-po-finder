import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Database,
  Download,
  FolderSync,
  Moon,
  Printer,
  Search,
  Sun,
  Trash2,
  Unlink,
  Upload,
  AlertTriangle,
  ShieldCheck,
} from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { supportsDirectoryPicker } from '../parsers/folderSync';

const IS_MAC =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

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
    disconnectFolder,
    clearData,
    structureSource,
  } = usePoStore();

  const [statusOpen, setStatusOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const popRef = useRef<HTMLDivElement>(null);
  const canPickFolder = supportsDirectoryPicker();

  useEffect(() => {
    if (!statusOpen) {
      setConfirmClear(false);
      return;
    }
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

  const dataAgeDays = useMemo(() => {
    const timestamps = sources.map((s) => s.modified).filter((m) => m > 0);
    if (!timestamps.length) return null;
    const newest = Math.max(...timestamps);
    const days = Math.floor((Date.now() - newest) / 86_400_000);
    return days >= 0 ? days : 0;
  }, [sources]);

  const amosOnlyCount = useMemo(
    () => rows.reduce((n, r) => n + (r.amosOnly ? 1 : 0), 0),
    [rows]
  );

  return (
    <header
      className="no-print studio-header z-30 flex h-[48px] shrink-0 items-center justify-between gap-3 px-3.5"
    >
      {/* Left: Brand Identity */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="h-7 w-7 shrink-0 overflow-hidden rounded-lg shadow-xs">
          <img src="./favicon.svg" alt="" className="h-7 w-7" />
        </div>
        <div className="flex items-baseline gap-2 truncate">
          <span className="text-[14.5px] font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
            CEL PO Finder
          </span>
          <span
            className="hidden rounded-full px-1.5 py-0.5 text-[11px] font-medium sm:inline-flex"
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
        className="studio-inset group flex h-8 w-full max-w-[420px] items-center justify-between gap-2 rounded-lg border px-2.5 text-left text-[12.5px] transition-colors"
        style={{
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
          className="font-mono-code hidden shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium sm:inline-block"
          style={{
            background: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--ink-2)',
          }}
        >
          {IS_MAC ? '⌘K' : 'Ctrl K'}
        </kbd>
      </button>

      {/* Right: Data age + status popover + actions */}
      <div className="flex shrink-0 items-center gap-1.5">
        {hasData && dataAgeDays !== null && dataAgeDays >= 3 && (
          <span
            className="hidden items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium lg:inline-flex"
            style={{
              background: dataAgeDays >= 7 ? 'var(--st-amber-bg)' : 'var(--surface-2)',
              borderColor: dataAgeDays >= 7 ? 'var(--st-amber-bd)' : 'var(--border)',
              color: dataAgeDays >= 7 ? 'var(--st-amber-fg)' : 'var(--ink-2)',
            }}
            title={`Newest loaded Excel file was modified ${dataAgeDays} days ago`}
          >
            <Clock className="h-3 w-3" />
            Data {dataAgeDays}d old
          </span>
        )}

        {/* Data Status Popover */}
        <div className="relative" ref={popRef}>
          <button
            type="button"
            aria-label="Local data status"
            aria-expanded={statusOpen}
            onClick={() => setStatusOpen((v) => !v)}
            className="flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors"
            style={{
              background: hasData ? 'var(--surface)' : 'var(--surface-2)',
              borderColor: warnings.length ? 'var(--st-amber-bd)' : 'var(--border)',
              color: 'var(--ink-2)',
            }}
          >
            {warnings.length > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5" style={{ color: 'var(--st-amber-fg)' }} />
            ) : hasData ? (
              <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--st-green-fg)' }} />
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
                <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                  Local Data Status
                </span>
                <span
                  className="inline-flex items-center gap-1 text-[12px] font-medium"
                  style={{ color: 'var(--st-green-fg)' }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  100% client-side
                </span>
              </div>

              {folderName && (
                <div
                  className="mb-2.5 flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[12px]"
                  style={{ background: 'var(--surface-2)' }}
                >
                  <div className="min-w-0 truncate">
                    Folder: <strong className="font-mono-code">{folderName}</strong>
                    {syncTimeLabel && (
                      <span className="ml-1.5 text-[11px]" style={{ color: 'var(--ink-3)' }}>
                        · {syncTimeLabel}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void disconnectFolder();
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors hover:opacity-80"
                    style={{ background: 'var(--surface)', color: 'var(--ink-2)' }}
                    title="Disconnect saved PO_Data folder handle"
                  >
                    <Unlink className="h-3 w-3" />
                    Disconnect
                  </button>
                </div>
              )}

              {/* Reconciliation summary */}
              {hasData && (
                <div
                  className="mb-2.5 grid grid-cols-2 gap-1.5 rounded-lg border p-2 text-[11px]"
                  style={{ background: 'var(--canvas)', borderColor: 'var(--border)', color: 'var(--ink-2)' }}
                >
                  <div>
                    Loaded: <strong className="tabular-nums" style={{ color: 'var(--ink)' }}>{rows.length.toLocaleString()}</strong> POs
                  </div>
                  <div>
                    Files: <strong className="tabular-nums" style={{ color: 'var(--ink)' }}>{sources.length}</strong>
                  </div>
                  <div>
                    Food 121101 dropped: <strong className="tabular-nums" style={{ color: 'var(--ink)' }}>{foodDropped.lines.toLocaleString()}</strong> lines
                  </div>
                  <div>
                    AMOS-only: <strong className="tabular-nums" style={{ color: 'var(--ink)' }}>{amosOnlyCount.toLocaleString()}</strong>
                  </div>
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
                {hasData && !confirmClear && (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors hover:opacity-85"
                    style={{
                      background: 'var(--st-red-bg)',
                      borderColor: 'var(--st-red-bd)',
                      color: 'var(--st-red-fg)',
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
                {hasData && confirmClear && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        clearData();
                        setConfirmClear(false);
                        setStatusOpen(false);
                      }}
                      className="rounded-lg border px-2 py-1.5 text-[12px] font-semibold text-white"
                      style={{ background: 'var(--st-red-fg)', borderColor: 'var(--st-red-fg)' }}
                    >
                      Confirm clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="rounded-lg border px-2 py-1.5 text-[12px] font-medium"
                      style={{ borderColor: 'var(--border)', color: 'var(--ink-2)' }}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Folder Sync or Import (primary only before data is loaded — D17) */}
        {canPickFolder ? (
          <button
            type="button"
            disabled={loading}
            onClick={() => (folderName ? syncSavedFolder(false) : pickAndSyncFolder())}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold transition-colors disabled:opacity-50 ${
              hasData ? 'studio-btn-3d' : 'studio-btn-primary text-white'
            }`}
            style={
              hasData
                ? {
                    background: 'var(--surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--ink)',
                  }
                : {
                    background: 'var(--accent-solid)',
                    borderColor: 'var(--accent-solid)',
                    color: '#FFFFFF',
                  }
            }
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
            className="flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold transition-colors disabled:opacity-50"
            style={
              hasData
                ? {
                    background: 'var(--surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--ink)',
                  }
                : {
                    background: 'var(--accent-solid)',
                    borderColor: 'var(--accent-solid)',
                    color: '#FFFFFF',
                  }
            }
          >
            <Upload className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Import Excel</span>
          </button>
        )}

        {hasData && (
          <>
            <button
              type="button"
              aria-label="Export current view to Excel"
              onClick={onExportCurrent}
              className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors"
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
              aria-label="Print summary"
              onClick={() => window.print()}
              className="hidden h-8 w-8 items-center justify-center rounded-lg border transition-colors sm:flex"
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
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={toggleTheme}
          className="flex h-8 w-8 items-center justify-center rounded-lg border transition-colors"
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
