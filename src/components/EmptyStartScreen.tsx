import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FolderSync,
  Lock,
  Upload,
  BookOpen,
  AlertCircle,
  Info,
} from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { supportsDirectoryPicker } from '../parsers/folderSync';

interface EmptyStartScreenProps {
  onImportClick: () => void;
  onOpenAbout: () => void;
}

export const EmptyStartScreen: React.FC<EmptyStartScreenProps> = ({
  onImportClick,
  onOpenAbout,
}) => {
  const {
    importFiles,
    pickAndSyncFolder,
    syncSavedFolder,
    folderName,
    loading,
    loadingLabel,
    loadError,
    setArea,
    structureSource,
  } = usePoStore();
  const [dragging, setDragging] = useState(false);
  const canPickFolder = supportsDirectoryPicker();

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const dropped = Array.from(e.dataTransfer.files).filter((f) =>
      /\.(xlsx|xls|xlsm|xlsb|csv)$/i.test(f.name)
    );
    if (dropped.length) {
      void importFiles(dropped);
    }
  };

  return (
    <div className="mx-auto max-w-[820px] py-8">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className="studio-panel rounded-xl p-8 transition-colors"
        style={{
          borderColor: dragging ? 'var(--accent)' : 'var(--border)',
          background: dragging ? 'var(--accent-soft)' : 'var(--surface)',
        }}
      >
        <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
            <img src="./favicon.svg" alt="CEL PO Finder" className="h-14 w-14" />
          </div>
          <div>
            <h1 className="text-[22px] font-bold tracking-tight" style={{ color: 'var(--ink)' }}>
              Celebrity Cruises Fleet PO Finder
            </h1>
            <p className="mt-1 text-[13.5px]" style={{ color: 'var(--ink-2)' }}>
              Search, audit, and analyze Oracle <code className="font-mono-code">HUB-1018</code>,{' '}
              <code className="font-mono-code">HUB-1019</code>, and{' '}
              <code className="font-mono-code">AMOS</code> exports directly on your machine.
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {canPickFolder && (
            <button
              type="button"
              disabled={loading}
              onClick={() => (folderName ? syncSavedFolder(false) : pickAndSyncFolder())}
              className="inline-flex h-11 items-center gap-2 rounded-lg px-5 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-92 disabled:opacity-50"
              style={{ background: 'var(--accent-solid)' }}
            >
              <FolderSync className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {loading
                ? loadingLabel
                : folderName
                ? `Sync "${folderName}" folder`
                : 'Connect PO_Data folder…'}
            </button>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={onImportClick}
            className="inline-flex h-11 items-center gap-2 rounded-lg border px-5 text-[13.5px] font-semibold transition-colors"
            style={{
              background: canPickFolder ? 'var(--surface)' : 'var(--accent-solid)',
              borderColor: canPickFolder ? 'var(--border-strong)' : 'var(--accent-solid)',
              color: canPickFolder ? 'var(--ink)' : '#fff',
            }}
          >
            <Upload className="h-4 w-4" />
            Import Excel files…
          </button>

          <button
            type="button"
            onClick={() => setArea('structure')}
            className="inline-flex h-11 items-center gap-2 rounded-lg border px-4 text-[13px] font-medium transition-colors"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-2)' }}
          >
            <BookOpen className="h-4 w-4" />
            Browse Account structure ({structureSource.counts.accounts})
          </button>
        </div>

        <p className="mt-3 text-[12px]" style={{ color: 'var(--ink-3)' }}>
          Or drag and drop multiple <code className="font-mono-code">.xlsx</code> exports anywhere onto this card.
          {!canPickFolder && ' (Your browser uses direct file import instead of folder sync.)'}
        </p>

        {loadError && (
          <div
            className="mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-[12.5px]"
            style={{
              background: 'var(--st-red-bg)',
              borderColor: 'var(--st-red-bd)',
              color: 'var(--st-red-fg)',
            }}
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {/* Supported files & Privacy */}
        <div
          className="mt-6 grid gap-3 border-t pt-5 sm:grid-cols-3"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="rounded-xl p-3" style={{ background: 'var(--canvas)' }}>
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: 'var(--ink)' }}>
              <FileSpreadsheet className="h-4 w-4" style={{ color: 'var(--accent)' }} />
              HUB-1018 & HUB-1019
            </div>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--ink-3)' }}>
              Oracle POs & open Requisitions. Multiple split exports are merged oldest-first; food account 121101 is excluded.
            </p>
          </div>
          <div className="rounded-xl p-3" style={{ background: 'var(--canvas)' }}>
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: 'var(--ink)' }}>
              <FileSpreadsheet className="h-4 w-4" style={{ color: 'var(--st-violet-fg)' }} />
              AMOS Order Report
            </div>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--ink-3)' }}>
              Optional. Adds AMOS status, cost estimate fallback, and flags orders not yet visible in Oracle.
            </p>
          </div>
          <div className="rounded-xl p-3" style={{ background: 'var(--canvas)' }}>
            <div className="flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: 'var(--ink)' }}>
              <Lock className="h-4 w-4" style={{ color: 'var(--st-green-fg)' }} />
              Zero Data Leaves Device
            </div>
            <p className="mt-1 text-[12px]" style={{ color: 'var(--ink-3)' }}>
              Strict <code className="font-mono-code">connect-src &apos;none&apos;</code> CSP. All parsing happens in a local Web Worker.
            </p>
          </div>
        </div>

        <div
          className="mt-5 flex justify-center border-t pt-3.5"
          style={{ borderColor: 'var(--border)' }}
        >
          <button
            type="button"
            onClick={onOpenAbout}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium transition-colors hover:underline"
            style={{ color: 'var(--ink-3)' }}
          >
            <Info className="h-3.5 w-3.5" />
            About CEL PO Finder
          </button>
        </div>
      </div>
    </div>
  );
};
