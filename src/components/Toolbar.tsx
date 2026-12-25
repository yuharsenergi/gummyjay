import React, { useRef } from 'react';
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
  Upload,
} from 'lucide-react';
import { IndentOption } from '../utils/jsonEngine';
import { JSON_SAMPLES } from '../data/samples';

interface ToolbarProps {
  filename: string;
  onFilenameChange: (name: string) => void;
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
  onImportFile: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  filename,
  onFilenameChange,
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
  onImportFile,
  onSelectSample,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const btnBase =
    'h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
  const btnGhost =
    'text-slate-700 dark:text-slate-200 hover:bg-slate-200/75 dark:hover:bg-slate-800';
  const iconBtn =
    'h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/75 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0';

  return (
    <div className="px-3 sm:px-6 py-1.5 sm:py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 sm:gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 shrink-0">
      {/* Formatting & folding controls */}
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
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
          className={`${btnBase} ${btnGhost}`}
        >
          <ArrowDownAZ className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Sort keys</span>
        </button>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={onCollapseAll}
          disabled={!hasFoldableBlocks}
          title="Collapse all code blocks"
          aria-label="Collapse all code blocks"
          className={`${btnBase} ${btnGhost}`}
        >
          <ChevronsDownUp className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">Collapse</span>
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
          <span className="hidden lg:inline">Expand</span>
        </button>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" aria-hidden="true" />

        <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 shrink-0">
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

      {/* File, sample, history & copy controls */}
      <div className="flex items-center gap-1 overflow-x-auto">
        <label className="inline-flex items-center shrink-0">
          <span className="sr-only">Export filename</span>
          <input
            type="text"
            aria-label="Export filename"
            value={filename}
            onChange={(e) => onFilenameChange(e.target.value)}
            placeholder="data.json"
            className="h-8 w-32 sm:w-40 px-2.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
        </label>

        <select
          aria-label="Load sample JSON"
          value=""
          onChange={(e) => {
            if (e.target.value) {
              onSelectSample(e.target.value);
            }
          }}
          className="h-8 px-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer"
        >
          <option value="">Samples</option>
          {JSON_SAMPLES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportFile(file);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Import JSON file"
          aria-label="Import JSON file"
          className={iconBtn}
        >
          <Upload className="w-4 h-4" />
        </button>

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
