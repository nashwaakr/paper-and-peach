'use client';
import React from 'react';
import { Undo2, Trash2, Download } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { deleteSelected, exportPng, undoLast } from '@/lib/studioActions';
import { SetupStep } from './SetupStep';
import { Toolbar } from './Toolbar';
import { ToolPanel } from './ToolPanel';
import { StudioCanvas } from './StudioCanvas';

const actionBtn =
  'inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-full border border-[var(--line)] bg-[var(--paper)] text-xs sm:text-sm font-semibold text-[var(--ink)] hover:border-[var(--ink)] transition disabled:opacity-40 disabled:cursor-not-allowed';

function Workspace() {
  const { canvas, hasSelection, canvasConfig, setSetupComplete } = useStudioStore();

  return (
    <div className="flex flex-col lg:flex-row min-h-[75vh] w-full max-w-full rounded-[22px] overflow-hidden border border-[var(--line)] bg-[var(--paper)]">
      <Toolbar />

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex flex-wrap items-center gap-2 px-3 sm:px-5 py-2.5 border-b border-[var(--line)] bg-[var(--surface)]">
          <button
            type="button"
            className={actionBtn}
            onClick={() => setSetupComplete(false)}
          >
            <span className="capitalize">
              {canvasConfig.shape === 'round'
                ? 'Bulat'
                : canvasConfig.shape === 'square'
                  ? 'Kotak'
                  : 'Hati'}
            </span>
            <span>· {canvasConfig.sizeLabel}</span>
          </button>

          <div className="flex-1" />

          <button
            type="button"
            className={actionBtn}
            disabled={!canvas}
            onClick={() => canvas && undoLast(canvas)}
          >
            <Undo2 size={15} aria-hidden="true" />
            <span>Urungkan</span>
          </button>
          <button
            type="button"
            className={actionBtn}
            disabled={!canvas || !hasSelection}
            onClick={() => canvas && deleteSelected(canvas)}
          >
            <Trash2 size={15} aria-hidden="true" />
            <span>Hapus</span>
          </button>
          <button
            type="button"
            className={`${actionBtn} hidden sm:inline-flex`}
            disabled={!canvas}
            onClick={() => canvas && exportPng(canvas)}
          >
            <Download size={15} aria-hidden="true" />
            <span>Unduh PNG</span>
          </button>
        </div>

        <div className="flex-1 w-full max-w-full overflow-auto p-4 sm:p-6 flex justify-center items-center">
          <div className="m-auto">
            <StudioCanvas />
          </div>
        </div>
      </div>

      <ToolPanel />
    </div>
  );
}

export function Studio() {
  const setupComplete = useStudioStore((s) => s.setupComplete);
  return setupComplete ? <Workspace /> : <SetupStep />;
}
