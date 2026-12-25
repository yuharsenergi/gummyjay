import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlignLeft,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Copy,
  Save,
  Upload,
} from 'lucide-react';
import { JsonCodeEditor } from './JsonCodeEditor';
import {
  IndentOption,
  beautifyJson,
  validateJson,
} from '../utils/jsonEngine';
import {
  DiffStatus,
  diffJsonValues,
  formatDiffValue,
  summarizeDiff,
} from '../utils/jsonDiff';

interface JsonCompareViewProps {
  leftContent: string;
  rightContent: string;
  leftFilename: string;
  rightFilename: string;
  leftDirty: boolean;
  rightDirty: boolean;
  leftSavedNotice: string | null;
  rightSavedNotice: string | null;
  indent: IndentOption;
  onLeftChange: (next: string) => void;
  onRightChange: (next: string) => void;
  onLeftUpload: (file: File) => void;
  onRightUpload: (file: File) => void;
  onLeftSave: () => void;
  onRightSave: () => void;
  onSwap: () => void;
  onLoadFromCode: () => void;
}

function getStatusText(status: DiffStatus): string {
  switch (status) {
    case 'added':
      return 'Added';
    case 'removed':
      return 'Removed';
    case 'modified':
      return 'Changed';
    case 'unchanged':
      return 'Same';
  }
}

function getRowClass(status: DiffStatus): string {
  switch (status) {
    case 'added':
      return 'bg-emerald-50/75 dark:bg-emerald-950/35';
    case 'removed':
      return 'bg-rose-50/75 dark:bg-rose-950/35';
    case 'modified':
      return 'bg-amber-50/75 dark:bg-amber-950/30';
    default:
      return 'bg-white dark:bg-slate-950';
  }
}

function getStatusTextClass(status: DiffStatus): string {
  switch (status) {
    case 'added':
      return 'text-emerald-700 dark:text-emerald-400 font-medium';
    case 'removed':
      return 'text-rose-700 dark:text-rose-400 font-medium';
    case 'modified':
      return 'text-amber-700 dark:text-amber-400 font-medium';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

export const JsonCompareView: React.FC<JsonCompareViewProps> = ({
  leftContent,
  rightContent,
  leftFilename,
  rightFilename,
  leftDirty,
  rightDirty,
  leftSavedNotice,
  rightSavedNotice,
  indent,
  onLeftChange,
  onRightChange,
  onLeftUpload,
  onRightUpload,
  onLeftSave,
  onRightSave,
  onSwap,
  onLoadFromCode,
}) => {
  const leftFileInputRef = useRef<HTMLInputElement | null>(null);
  const rightFileInputRef = useRef<HTMLInputElement | null>(null);

  const [leftCollapsed, setLeftCollapsed] = useState<Set<number>>(() => new Set());
  const [rightCollapsed, setRightCollapsed] = useState<Set<number>>(() => new Set());
  const [leftJumpTick, setLeftJumpTick] = useState(0);
  const [rightJumpTick, setRightJumpTick] = useState(0);
  const [showUnchanged, setShowUnchanged] = useState(false);

  const leftValidation = useMemo(() => validateJson(leftContent), [leftContent]);
  const rightValidation = useMemo(() => validateJson(rightContent), [rightContent]);

  const diffEntries = useMemo(() => {
    if (!leftValidation.ok || !rightValidation.ok) return [];
    return diffJsonValues(leftValidation.value, rightValidation.value);
  }, [leftValidation, rightValidation]);

  const summary = useMemo(() => summarizeDiff(diffEntries), [diffEntries]);

  const visibleEntries = useMemo(
    () => (showUnchanged ? diffEntries : diffEntries.filter((e) => e.status !== 'unchanged')),
    [diffEntries, showUnchanged],
  );

  const handleBeautifyBoth = () => {
    if (leftValidation.ok) {
      onLeftChange(beautifyJson(leftContent, indent));
      setLeftCollapsed(new Set());
    }
    if (rightValidation.ok) {
      onRightChange(beautifyJson(rightContent, indent));
      setRightCollapsed(new Set());
    }
  };

  const toggleFold = (
    setter: React.Dispatch<React.SetStateAction<Set<number>>>,
    lineIdx: number,
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(lineIdx)) {
        next.delete(lineIdx);
      } else {
        next.add(lineIdx);
      }
      return next;
    });
  };

  const canCompare = leftValidation.ok && rightValidation.ok;
  const headerActionBtn =
    'h-7 px-2 inline-flex items-center gap-1 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Compare action strip */}
      <div className="px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={onSwap}
            title="Swap original and modified JSON"
            className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Swap</span>
          </button>

          <button
            type="button"
            onClick={handleBeautifyBoth}
            disabled={!leftValidation.ok && !rightValidation.ok}
            title="Format both JSON panes"
            className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/75 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Beautify both</span>
          </button>

          <button
            type="button"
            onClick={onLoadFromCode}
            title="Copy current Code tab content into Original pane"
            className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/75 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Use Code tab</span>
          </button>
        </div>

        {/* Unboxed diff summary + filter toggle */}
        <div className="flex items-center gap-3 text-xs shrink-0">
          {canCompare ? (
            <div className="flex items-center gap-2 font-mono tabular-nums whitespace-nowrap">
              <span className="text-emerald-700 dark:text-emerald-400">+{summary.added} added</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-rose-700 dark:text-rose-400">-{summary.removed} removed</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
              <span className="text-amber-700 dark:text-amber-400">~{summary.modified} changed</span>
            </div>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">Fix syntax errors to diff</span>
          )}

          <button
            type="button"
            onClick={() => setShowUnchanged((prev) => !prev)}
            aria-pressed={showUnchanged}
            className={`h-7 px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
              showUnchanged
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {showUnchanged ? 'All fields' : 'Differences only'}
          </button>
        </div>
      </div>

      {/* Main stacked scroll container on mobile, split editor + diff panel on desktop */}
      <div className="flex-1 min-h-0 flex flex-col overflow-auto lg:overflow-hidden">
        {/* Dual editable JSON panes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 lg:flex-1 lg:min-h-[260px] shrink-0 lg:shrink border-b border-slate-200 dark:border-slate-800 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {/* Left pane */}
          <section
            aria-label="Original JSON pane"
            className="flex flex-col h-[280px] lg:h-full min-h-0 min-w-0 bg-white dark:bg-slate-950"
          >
            <div className="min-h-10 px-3 py-1.5 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0">
                  Original
                </span>
                <span className="text-xs font-mono text-slate-400 dark:text-slate-500 truncate hidden sm:inline">
                  {leftFilename}
                </span>
                {leftValidation.ok ? (
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-label="Original JSON is valid"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setLeftJumpTick((t) => t + 1)}
                    className="inline-flex items-center gap-1 text-[11px] text-red-600 dark:text-red-400 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ln {leftValidation.line}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {leftSavedNotice ? (
                  <span role="status" className="text-[11px] text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {leftSavedNotice}
                  </span>
                ) : leftDirty ? (
                  <span className="text-[11px] text-amber-700 dark:text-amber-400 whitespace-nowrap">
                    Unsaved
                  </span>
                ) : null}

                <input
                  ref={leftFileInputRef}
                  type="file"
                  accept=".json,application/json,text/plain"
                  aria-label="Upload original JSON file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onLeftUpload(file);
                      setLeftCollapsed(new Set());
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => leftFileInputRef.current?.click()}
                  aria-label="Upload original JSON"
                  className={`${headerActionBtn} text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800`}
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload</span>
                </button>

                <button
                  type="button"
                  onClick={onLeftSave}
                  aria-label="Save original JSON"
                  className={`${headerActionBtn} ${
                    leftDirty
                      ? 'bg-blue-600 text-white hover:bg-blue-700 border border-blue-600'
                      : 'text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {leftSavedNotice ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Save</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0">
              <JsonCodeEditor
                value={leftContent}
                onChange={onLeftChange}
                indent={indent}
                errorLine={leftValidation.ok ? null : leftValidation.line}
                errorMessage={leftValidation.ok ? null : leftValidation.message}
                errorIsEmpty={!leftValidation.ok && leftValidation.isEmpty}
                jumpToErrorTick={leftJumpTick}
                collapsedLines={leftCollapsed}
                onToggleFold={(l) => toggleFold(setLeftCollapsed, l)}
                onUnfoldAllAndEdit={() => setLeftCollapsed(new Set())}
              />
            </div>
          </section>

          {/* Right pane */}
          <section
            aria-label="Modified JSON pane"
            className="flex flex-col h-[280px] lg:h-full min-h-0 min-w-0 bg-white dark:bg-slate-950"
          >
            <div className="min-h-10 px-3 py-1.5 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0">
                  Modified
                </span>
                <span className="text-xs font-mono text-slate-400 dark:text-slate-500 truncate hidden sm:inline">
                  {rightFilename}
                </span>
                {rightValidation.ok ? (
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                    aria-label="Modified JSON is valid"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setRightJumpTick((t) => t + 1)}
                    className="inline-flex items-center gap-1 text-[11px] text-red-600 dark:text-red-400 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ln {rightValidation.line}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {rightSavedNotice ? (
                  <span role="status" className="text-[11px] text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {rightSavedNotice}
                  </span>
                ) : rightDirty ? (
                  <span className="text-[11px] text-amber-700 dark:text-amber-400 whitespace-nowrap">
                    Unsaved
                  </span>
                ) : null}

                <input
                  ref={rightFileInputRef}
                  type="file"
                  accept=".json,application/json,text/plain"
                  aria-label="Upload modified JSON file"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      onRightUpload(file);
                      setRightCollapsed(new Set());
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => rightFileInputRef.current?.click()}
                  aria-label="Upload modified JSON"
                  className={`${headerActionBtn} text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800`}
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload</span>
                </button>

                <button
                  type="button"
                  onClick={onRightSave}
                  aria-label="Save modified JSON"
                  className={`${headerActionBtn} ${
                    rightDirty
                      ? 'bg-blue-600 text-white hover:bg-blue-700 border border-blue-600'
                      : 'text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {rightSavedNotice ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Save</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0">
              <JsonCodeEditor
                value={rightContent}
                onChange={onRightChange}
                indent={indent}
                errorLine={rightValidation.ok ? null : rightValidation.line}
                errorMessage={rightValidation.ok ? null : rightValidation.message}
                errorIsEmpty={!rightValidation.ok && rightValidation.isEmpty}
                jumpToErrorTick={rightJumpTick}
                collapsedLines={rightCollapsed}
                onToggleFold={(l) => toggleFold(setRightCollapsed, l)}
                onUnfoldAllAndEdit={() => setRightCollapsed(new Set())}
              />
            </div>
          </section>
        </div>

        {/* Structural Diff Results Panel */}
        <section
          aria-label="JSON comparison differences"
          data-testid="json-diff-panel"
          className="lg:h-[260px] shrink-0 flex flex-col bg-white dark:bg-slate-950"
        >
          <div className="h-9 px-3 sm:px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 shrink-0">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Comparison results
            </span>
            {canCompare && (
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {visibleEntries.length} {visibleEntries.length === 1 ? 'row' : 'rows'}
              </span>
            )}
          </div>

          {!canCompare ? (
            <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              {!leftValidation.ok && !rightValidation.ok
                ? 'Both Original and Modified JSON have syntax errors. Fix them to view differences.'
                : !leftValidation.ok
                  ? `Original JSON is invalid (${leftValidation.message}).`
                  : !rightValidation.ok
                    ? `Modified JSON is invalid (${rightValidation.message}).`
                    : 'Fix syntax errors to view differences.'}
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="flex-1 flex items-center justify-center p-6 text-center text-xs text-emerald-700 dark:text-emerald-400 gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>No differences found — both JSON documents are identical.</span>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-auto">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 z-10">
                  <tr>
                    <th className="py-2 px-3 sm:px-4 font-medium font-sans w-[34%]">Path</th>
                    <th className="py-2 px-2 font-medium font-sans w-[12%]">Change</th>
                    <th className="py-2 px-3 font-medium font-sans w-[27%]">Original</th>
                    <th className="py-2 px-3 font-medium font-sans w-[27%]">Modified</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {visibleEntries.map((entry) => (
                    <tr key={`${entry.path}-${entry.status}`} className={getRowClass(entry.status)}>
                      <td className="py-2 px-3 sm:px-4 text-sky-700 dark:text-sky-300 break-all align-top">
                        {entry.path}
                      </td>
                      <td className={`py-2 px-2 font-sans whitespace-nowrap align-top ${getStatusTextClass(entry.status)}`}>
                        {getStatusText(entry.status)}
                      </td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-300 break-all align-top">
                        {entry.status === 'removed' || entry.status === 'modified' ? (
                          <span className="text-rose-700 dark:text-rose-300">
                            {formatDiffValue(entry.leftValue)}
                          </span>
                        ) : (
                          formatDiffValue(entry.leftValue)
                        )}
                      </td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-300 break-all align-top">
                        {entry.status === 'added' || entry.status === 'modified' ? (
                          <span className="text-emerald-700 dark:text-emerald-300">
                            {formatDiffValue(entry.rightValue)}
                          </span>
                        ) : (
                          formatDiffValue(entry.rightValue)
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
