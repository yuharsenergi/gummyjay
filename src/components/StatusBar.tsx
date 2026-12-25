import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { JsonStats, formatBytes } from '../utils/jsonEngine';

interface StatusBarProps {
  isValid: boolean;
  isEmpty: boolean;
  errorLine: number | null;
  errorColumn: number | null;
  cursorLine: number;
  cursorColumn: number;
  stats: JsonStats;
  onJumpToError: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  isValid,
  isEmpty,
  errorLine,
  errorColumn,
  cursorLine,
  cursorColumn,
  stats,
  onJumpToError,
}) => {
  return (
    <footer className="h-8 px-4 sm:px-6 flex items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-[12px] text-slate-600 dark:text-slate-400 shrink-0 overflow-x-auto">
      <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
        {isValid ? (
          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Valid JSON</span>
          </span>
        ) : isEmpty ? (
          <span className="text-slate-500 dark:text-slate-400">Empty document</span>
        ) : (
          <button
            type="button"
            onClick={onJumpToError}
            className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400 font-medium hover:underline cursor-pointer"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Invalid JSON
              {errorLine !== null ? ` (Ln ${errorLine}, Col ${errorColumn ?? 1})` : ''}
            </span>
          </button>
        )}

        <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
          ·
        </span>
        <span className="font-mono tabular-nums">
          Ln {cursorLine}, Col {cursorColumn}
        </span>
      </div>

      <div className="flex items-center gap-2 font-mono tabular-nums whitespace-nowrap shrink-0 text-slate-500 dark:text-slate-400">
        <span>{stats.lines} {stats.lines === 1 ? 'line' : 'lines'}</span>
        <span aria-hidden="true">·</span>
        <span>{formatBytes(stats.bytes)}</span>
        {stats.keys !== null && (
          <>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">
              {stats.keys} {stats.keys === 1 ? 'key' : 'keys'}
            </span>
          </>
        )}
        {stats.depth !== null && (
          <>
            <span aria-hidden="true" className="hidden md:inline">·</span>
            <span className="hidden md:inline">Depth {stats.depth}</span>
          </>
        )}
      </div>
    </footer>
  );
};
