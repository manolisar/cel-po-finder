import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { Sidebar } from './components/Sidebar';
import { ScopeBar } from './components/ScopeBar';
import { PoInspector } from './components/PoInspector';
import { CommandPalette } from './components/CommandPalette';
import { BulkActionPill } from './components/BulkActionPill';
import { EmptyStartScreen } from './components/EmptyStartScreen';
import { OrgWorkspaceView } from './views/OrgWorkspaceView';
import { OpexGmoView } from './views/OpexGmoView';
import { AccountCheckView } from './views/AccountCheckView';
import { CancelledTreeView } from './views/CancelledTreeView';
import { AccountStructureView } from './views/AccountStructureView';
import { usePoStore } from './store/usePoStore';
import { exportPosToExcel } from './engines/excelExport';
import type { OrderAreaKey } from './types/po';

const ORDER_AREAS = new Set<string>([
  'o3017',
  'o3021',
  'o3031',
  'o3033',
  'o3036',
  'o3213',
  'capital',
  'others',
]);

export const App: React.FC = () => {
  const {
    rows,
    area,
    sidebarCollapsed,
    structure,
    toast,
    importFiles,
    syncSavedFolder,
  } = usePoStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [visibleKeys, setVisibleKeys] = useState<string[]>([]);
  const [filteredKeys, setFilteredKeys] = useState<string[]>([]);

  // Check for previously connected PO_Data folder handle on startup (silent check)
  useEffect(() => {
    void syncSavedFolder(true);
  }, [syncSavedFolder]);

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
    const keySet = new Set(filteredKeys);
    const list = filteredKeys.length
      ? rows.filter((r) => keySet.has(r.key))
      : rows;
    exportPosToExcel(list, structure, `CEL_PO_Finder_${area}.xlsx`);
  }, [filteredKeys, rows, structure, area]);

  const hasData = rows.length > 0;
  const maxWorkspaceWidth = sidebarCollapsed ? 1640 : 1520;

  return (
    <div className="flex min-h-screen flex-col">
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
      <div className="flex flex-1 gap-3 p-3">
        <Sidebar />

        <main
          className="print-full mx-auto min-w-0 flex-1 space-y-3 pb-16"
          style={{ maxWidth: maxWorkspaceWidth }}
        >
          {hasData && area !== 'structure' && <ScopeBar />}

          {!hasData && area !== 'structure' ? (
            <EmptyStartScreen onImportClick={handleImportClick} />
          ) : area === 'structure' ? (
            <AccountStructureView />
          ) : area === 'gmo' ? (
            <OpexGmoView />
          ) : area === 'acheck' ? (
            <AccountCheckView />
          ) : area === 'cancelled' ? (
            <CancelledTreeView />
          ) : ORDER_AREAS.has(area) ? (
            <OrgWorkspaceView
              area={area as OrderAreaKey}
              onVisibleKeysChange={setVisibleKeys}
              onFilteredPosChange={setFilteredKeys}
            />
          ) : null}
        </main>
      </div>

      {/* Floating Right PO Inspector */}
      <PoInspector visibleKeys={visibleKeys} />

      {/* Floating Bottom Selection Pill */}
      <BulkActionPill />

      {/* Ctrl+K / ⌘K Quick Command Palette */}
      <CommandPalette onExportCurrent={handleExportCurrent} />

      {/* Toast Notification */}
      {toast && (
        <div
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
