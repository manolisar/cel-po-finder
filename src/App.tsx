import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, Upload, X } from 'lucide-react';
import { AppHeader } from './components/AppHeader';
import { Sidebar } from './components/Sidebar';
import { ScopeBar } from './components/ScopeBar';
import { CommandPalette } from './components/CommandPalette';
import { BulkActionPill } from './components/BulkActionPill';
import { EmptyStartScreen } from './components/EmptyStartScreen';
import { AboutModal } from './components/AboutModal';
import { ViewErrorBoundary } from './components/ViewErrorBoundary';
import { OrgWorkspaceView } from './views/OrgWorkspaceView';
import { OpexGmoView } from './views/OpexGmoView';
import { AccountCheckView } from './views/AccountCheckView';
import { CancelledTreeView } from './views/CancelledTreeView';
import { AccountStructureView } from './views/AccountStructureView';
import { usePoStore } from './store/usePoStore';
import { STATUS_PENDING_GROUP, formatDateShort, formatStatus, shipName } from './parsers/helpers';
import type { OrderAreaKey } from './types/po';

const ORDER_AREAS = new Set<string>([
  'o3017',
  'o3021',
  'o3031',
  'o3033',
  'o3036',
  'o3213',
  'o90',
  'capital',
  'others',
]);

export const App: React.FC = () => {
  const {
    rows,
    area,
    workspaceTab,
    subFilter,
    selectedShips,
    dateRange,
    query,
    selectedAccounts,
    selectedStatuses,
    owner,
    amosStatus,
    drill,
    sidebarCollapsed,
    setSidebarCollapsed,
    loading,
    loadingLabel,
    loadError,
    clearLoadError,
    toast,
    showToast,
    importFiles,
    syncSavedFolder,
  } = usePoStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const exporterRef = useRef<(() => void) | null>(null);
  const dragDepthRef = useRef(0);
  const [globalDragging, setGlobalDragging] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const registerExporter = useCallback((fn: (() => void) | null) => {
    exporterRef.current = fn;
  }, []);

  // Global drag-and-drop import anywhere in the window (Item 17)
  useEffect(() => {
    const isFileDrag = (e: DragEvent) =>
      Boolean(e.dataTransfer?.types && Array.from(e.dataTransfer.types).includes('Files'));

    const onDragEnter = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setGlobalDragging(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setGlobalDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setGlobalDragging(false);
      const files = Array.from(e.dataTransfer?.files || []).filter((f) =>
        /\.(xlsx|xls|xlsm|xlsb|csv)$/i.test(f.name)
      );
      if (files.length) void importFiles(files);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [importFiles]);

  // Check for previously connected PO_Data folder handle on startup (silent check)
  useEffect(() => {
    void syncSavedFolder(true);
  }, [syncSavedFolder]);

  // Auto-collapse sidebar below 1400px unless the user explicitly persisted a preference
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1399px)');
    const onChange = (e: MediaQueryListEvent) => {
      try {
        if (localStorage.getItem('poFinderSidebarCollapsed') === null) {
          setSidebarCollapsed(e.matches, false);
        }
      } catch {
        setSidebarCollapsed(e.matches, false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setSidebarCollapsed]);

  const handleImportClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length) {
      void importFiles(files);
    }
    e.target.value = '';
  };

  const handleExportCurrent = useCallback(() => {
    if (exporterRef.current) {
      exporterRef.current();
      return;
    }
    showToast('Switch to an Orders or Tool view to export');
  }, [showToast]);

  const hasData = rows.length > 0;
  const maxWorkspaceWidth = sidebarCollapsed ? 1640 : 1520;
  const isOrdersTableView =
    hasData && ORDER_AREAS.has(area) && workspaceTab === 'orders';

  const printScopeSummary = (() => {
    const parts: string[] = [];
    parts.push(
      selectedShips.length
        ? `Ships: ${selectedShips.map(shipName).join(', ')}`
        : 'Ships: All fleet'
    );
    const periodStr =
      dateRange.preset === 'custom'
        ? `${dateRange.from ? formatDateShort(dateRange.from) : 'Start'} – ${dateRange.to ? formatDateShort(dateRange.to) : 'Present'}`
        : dateRange.preset === 'all'
        ? 'All dates'
        : dateRange.preset.toUpperCase();
    parts.push(`Period: ${periodStr}`);
    if (ORDER_AREAS.has(area) && subFilter !== 'main') parts.push(`Sub-filter: ${subFilter}`);
    if (drill) parts.push(`Drill: ${drill.label}`);
    if (query.trim()) parts.push(`Search: “${query.trim()}”`);
    if (selectedAccounts.length) parts.push(`Accounts: ${selectedAccounts.join(', ')}`);
    if (selectedStatuses.length) {
      parts.push(
        `Statuses: ${
          selectedStatuses.includes(STATUS_PENDING_GROUP)
            ? 'All pending'
            : selectedStatuses.map(formatStatus).join(', ')
        }`
      );
    }
    if (owner) parts.push(`Owner: ${owner}`);
    if (amosStatus) parts.push(`AMOS: ${amosStatus}`);
    return parts.join(' · ');
  })();

  return (
    <div className="app-shell flex h-screen flex-col overflow-hidden">
      {/* Hidden Excel File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".xlsx,.xls,.xlsm,.xlsb,.csv"
        className="hidden"
        onChange={handleFileChange}
      />

      <AppHeader
        onImportClick={handleImportClick}
        onExportCurrent={handleExportCurrent}
      />

      {/* Floating Sidebar + Centered Workspace */}
      <div className="app-body flex min-h-0 flex-1 gap-2.5 p-2.5">
        <Sidebar onOpenAbout={() => setAboutOpen(true)} />

        <main
          className={
            isOrdersTableView
              ? 'app-main print-full mx-auto flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden'
              : 'app-main print-full mx-auto min-h-0 min-w-0 flex-1 space-y-2.5 overflow-y-auto pb-16'
          }
          style={{ maxWidth: maxWorkspaceWidth }}
        >
          {/* Print-only Context Header (Item 15) */}
          <div
            className="hidden border-b pb-2 print:block"
            style={{ borderColor: 'var(--border)' }}
          >
            <div className="flex items-baseline justify-between gap-4">
              <strong className="text-[14px]">CEL PO Finder — Summary Printout</strong>
              <span className="text-[11px]" style={{ color: 'var(--ink-3)' }}>
                Printed {new Date().toLocaleDateString()} {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <div className="mt-0.5 text-[11.5px]" style={{ color: 'var(--ink-2)' }}>
              {printScopeSummary}
            </div>
          </div>

          {/* Visible sync/parsing progress and errors once data is loaded */}
          {hasData && loading && (
            <div
              role="status"
              className="no-print flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[12.5px] font-medium"
              style={{
                background: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent)',
              }}
            >
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              <span>{loadingLabel || 'Syncing local Excel files…'}</span>
            </div>
          )}

          {hasData && loadError && (
            <div
              role="alert"
              className="no-print flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px]"
              style={{
                background: 'var(--st-red-bg)',
                borderColor: 'var(--st-red-bd)',
                color: 'var(--st-red-fg)',
              }}
            >
              <div className="flex min-w-0 items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="truncate font-medium">Sync error: {loadError}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss sync error"
                onClick={clearLoadError}
                className="shrink-0 rounded p-0.5 hover:opacity-75"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {hasData && area !== 'structure' && <ScopeBar />}

          <ViewErrorBoundary key={area} viewName={area}>
            {!hasData && area !== 'structure' ? (
              <EmptyStartScreen
                onImportClick={handleImportClick}
                onOpenAbout={() => setAboutOpen(true)}
              />
            ) : area === 'structure' ? (
              <AccountStructureView />
            ) : area === 'gmo' ? (
              <OpexGmoView onRegisterExporter={registerExporter} />
            ) : area === 'acheck' ? (
              <AccountCheckView onRegisterExporter={registerExporter} />
            ) : area === 'cancelled' ? (
              <CancelledTreeView onRegisterExporter={registerExporter} />
            ) : ORDER_AREAS.has(area) ? (
              <OrgWorkspaceView
                area={area as OrderAreaKey}
                onRegisterExporter={registerExporter}
              />
            ) : null}
          </ViewErrorBoundary>
        </main>
      </div>

      {/* Global Drag-and-Drop Overlay (Item 17) */}
      {globalDragging && (
        <div
          className="no-print pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]"
        >
          <div
            className="studio-popover flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-8 py-6 text-center"
            style={{ borderColor: 'var(--accent)', color: 'var(--ink)' }}
          >
            <Upload className="h-7 w-7" style={{ color: 'var(--accent)' }} />
            <div className="text-[15px] font-bold">Drop Excel exports to load locally</div>
            <div className="text-[12px]" style={{ color: 'var(--ink-2)' }}>
              Supports HUB-1018, HUB-1019, AMOS Order Report, and ORACLE_ACCOUNTS (.xlsx / .csv)
            </div>
          </div>
        </div>
      )}

      {/* Floating Bottom Selection Pill */}
      <BulkActionPill />

      {/* Ctrl+K / ⌘K Quick Command Palette */}
      <CommandPalette
        onExportCurrent={handleExportCurrent}
        onOpenAbout={() => setAboutOpen(true)}
      />

      {/* About & Credits Modal */}
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-4 bottom-5 z-50 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold text-white shadow-lg"
          style={{ background: 'var(--navy)' }}
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
