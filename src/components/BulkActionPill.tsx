import React from 'react';
import { Copy, Download, X } from 'lucide-react';
import { usePoStore } from '../store/usePoStore';
import { exportPosToExcel } from '../engines/excelExport';
import { formatUsd } from '../parsers/helpers';

export const BulkActionPill: React.FC = () => {
  const { rows, selectedKeys, clearSelection, structure, showToast } = usePoStore();

  if (!selectedKeys.length) return null;

  const selSet = new Set(selectedKeys);
  const selectedPos = rows.filter((r) => selSet.has(r.key));
  const totalUsd = selectedPos.reduce((s, r) => s + (r.isVoid ? r.void : r.live), 0);

  const copyList = (values: string[], label: string) => {
    const clean = [...new Set(values.filter(Boolean))];
    if (!clean.length) {
      showToast(`No ${label} in selection`);
      return;
    }
    navigator.clipboard?.writeText(clean.join('\n')).then(
      () => showToast(`Copied ${clean.length} ${label}`),
      () => showToast(`Prepared ${clean.length} ${label}`)
    );
  };

  return (
    <div className="no-print fixed bottom-5 left-1/2 z-40 -translate-x-1/2">
      <div
        className="studio-popover flex items-center gap-2 rounded-full px-4 py-2 text-[12.5px]"
        style={{
          background: 'var(--navy)',
          color: '#FFFFFF',
          borderColor: 'rgba(255,255,255,0.16)',
        }}
      >
        <span className="font-mono-code font-bold tabular-nums">
          {selectedPos.length} selected
        </span>
        <span className="opacity-50">·</span>
        <span className="font-mono-code tabular-nums text-sky-300">
          {formatUsd(totalUsd)}
        </span>
        <span className="opacity-30">|</span>

        <button
          type="button"
          onClick={() =>
            exportPosToExcel(
              selectedPos,
              structure,
              `CEL_PO_Finder_Selected_${selectedPos.length}.xlsx`
            )
          }
          className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2.5 py-1 font-semibold transition-colors hover:bg-white/22"
        >
          <Download className="h-3.5 w-3.5" />
          Export selected
        </button>

        <button
          type="button"
          onClick={() => copyList(selectedPos.map((r) => r.po), 'PO #s')}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-medium transition-colors hover:bg-white/20"
        >
          <Copy className="h-3.5 w-3.5" />
          Copy PO #s
        </button>

        <button
          type="button"
          onClick={() => copyList(selectedPos.map((r) => r.amos), 'AMOS #s')}
          className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-medium transition-colors hover:bg-white/20"
        >
          <Copy className="h-3.5 w-3.5" />
          Copy AMOS #s
        </button>

        <button
          type="button"
          onClick={clearSelection}
          className="ml-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/10 hover:bg-white/25"
          title="Clear selection"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
