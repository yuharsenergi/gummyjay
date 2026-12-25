import React from 'react';
import {
  AlignLeft,
  ArrowDownAZ,
  Check,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Minimize2,
  Redo2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { IndentOption } from '../utils/jsonEngine';

interface ToolbarProps {
  indent: IndentOption;
  onIndentChange: (indent: IndentOption) => void;
  isValid: boolean;
  isEmpty: boolean;
  copied: boolean;
  canUndo: boolean;
  canRedo: boolean;
  hasFoldableBlocks: boolean;
  onBeautify: () => void;
  onMinify: () => void;
  onSortKeys: () => void;
  onCollapseAll: () => void;
  onExpandAll: () => void;
  onCopy: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  indent,
  onIndentChange,
  isValid,
  isEmpty,
  copied,
  canUndo,
  canRedo,
  hasFoldableBlocks,
  onBeautify,
  onMinify,
  onSortKeys,
  onCollapseAll,
  onExpandAll,
  onCopy,
  onUndo,
  onRedo,
  onClear,
}) => {
  const btnBase =
    'h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  const btnGhost =
    'text-slate-700 dark:text-slate-200 hover:bg-slate-200/75 dark:hover:bg-slate-800';
  const iconBtn =
    'h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/75 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0';

  return (
    <div className="px-2.5 sm:px-4 py-1.5 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 shrink-0 overflow-x-auto no-scrollbar">
      {/* Single merged toolbar row: formatting, folding, samples, undo/redo, copy, clear */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onBeautify}
          disabled={!isValid}
          title="Format and indent JSON"
          className={`${btnBase} bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-400 dark:hover:border-blue-500`}
        >
          <AlignLeft className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
          <span>Beautify</span>
        </button>

        <button
          type="button"
          onClick={onMinify}
          disabled={!isValid}
          title="Shorten JSON to a single compact line"
          className={`${btnBase} ${btnGhost}`}
        >
          <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Minify</span>
        </button>

        <button
          type="button"
          onClick={onSortKeys}
          disabled={!isValid}
          title="Sort object keys alphabetically"
          aria-label="Sort keys"
          className={`${btnBase} ${btnGhost}`}
        >
          <ArrowDownAZ className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">Sort keys</span>
        </button>

        <button
          type="button"
          onClick={onCollapseAll}
          disabled={!hasFoldableBlocks}
          title="Collapse all code blocks"
          aria-label="Collapse all code blocks"
          className={`${btnBase} ${btnGhost}`}
        >
          <ChevronsDownUp className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden xl:inline">Collapse</span>
        </button>

        <button
          type="button"
          onClick={onExpandAll}
          disabled={!hasFoldableBlocks}
          title="Expand all code blocks"
          aria-label="Expand all code blocks"
          className={`${btnBase} ${btnGhost}`}
        >
          <ChevronsUpDown className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden xl:inline">Expand</span>
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 shrink-0" aria-hidden="true" />

        <label className="inline-flex items-center shrink-0">
          <span className="sr-only">Indentation</span>
          <select
            aria-label="Indentation size"
            value={String(indent)}
            onChange={(e) => {
              const val = e.target.value;
              onIndentChange(val === 'tab' ? 'tab' : (Number(val) as 2 | 4));
            }}
            className="h-8 px-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
          >
            <option value="2">2 spaces</option>
            <option value="4">4 spaces</option>
            <option value="tab">Tab</option>
          </select>
        </label>
      </div>

      {/* History, copy & clear aligned on the same single row */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className={iconBtn}
        >
          <Undo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
          className={iconBtn}
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onCopy}
          disabled={isEmpty}
          title="Copy JSON"
          aria-label={copied ? 'Copied JSON' : 'Copy JSON'}
          className={`${btnBase} ${btnGhost}`}
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          ) : (
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
        </button>

        <button
          type="button"
          onClick={onClear}
          disabled={isEmpty}
          title="Clear editor"
          aria-label="Clear editor"
          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
