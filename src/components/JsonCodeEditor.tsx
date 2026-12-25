import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import { ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import {
  FoldRange,
  IndentOption,
  JsonToken,
  computeFoldRanges,
  getHiddenLines,
  tokenizeJsonLine,
} from '../utils/jsonEngine';

interface JsonCodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  indent: IndentOption;
  errorLine: number | null;
  errorMessage: string | null;
  errorIsEmpty: boolean;
  jumpToErrorTick: number;
  collapsedLines: Set<number>;
  onToggleFold: (lineIndex: number) => void;
  onUnfoldAllAndEdit: () => void;
  onFoldRangesChange?: (ranges: Map<number, FoldRange>) => void;
  onCursorChange?: (line: number, column: number) => void;
}

function getTokenClass(type: JsonToken['type']): string {
  switch (type) {
    case 'key':
      return 'text-sky-700 dark:text-sky-300 font-medium';
    case 'string':
      return 'text-emerald-700 dark:text-emerald-300';
    case 'number':
      return 'text-amber-700 dark:text-amber-300';
    case 'boolean':
      return 'text-violet-700 dark:text-violet-300 font-medium';
    case 'null':
      return 'text-rose-600 dark:text-rose-400 italic';
    case 'punctuation':
      return 'text-slate-500 dark:text-slate-400';
    default:
      return '';
  }
}

function renderHighlightedTokens(line: string, lineIndex: number) {
  if (line.length === 0) return ' ';
  const tokens = tokenizeJsonLine(line);
  return tokens.map((tok, idx) =>
    tok.type === 'whitespace' ? (
      <span key={`${lineIndex}-${idx}`}>{tok.value}</span>
    ) : (
      <span key={`${lineIndex}-${idx}`} className={getTokenClass(tok.type)}>
        {tok.value}
      </span>
    ),
  );
}

export const JsonCodeEditor: React.FC<JsonCodeEditorProps> = ({
  value,
  onChange,
  indent,
  errorLine,
  errorMessage,
  errorIsEmpty,
  jumpToErrorTick,
  collapsedLines,
  onToggleFold,
  onUnfoldAllAndEdit,
  onFoldRangesChange,
  onCursorChange,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const [activeLine, setActiveLine] = useState<number>(1);
  const [focusLineAfterUnfold, setFocusLineAfterUnfold] = useState<number | null>(null);

  const lines = useMemo(() => value.split('\n'), [value]);
  const foldRanges = useMemo(() => computeFoldRanges(value), [value]);

  useEffect(() => {
    onFoldRangesChange?.(foldRanges);
  }, [foldRanges, onFoldRangesChange]);

  const hiddenLines = useMemo(
    () => getHiddenLines(foldRanges, collapsedLines),
    [foldRanges, collapsedLines],
  );

  const visibleCollapsedCount = useMemo(() => {
    let count = 0;
    for (const lineIdx of collapsedLines) {
      if (foldRanges.has(lineIdx) && !hiddenLines.has(lineIdx)) {
        count += 1;
      }
    }
    return count;
  }, [collapsedLines, foldRanges, hiddenLines]);

  const hasActiveFolds = visibleCollapsedCount > 0;

  // Restore focus and scroll when unfolding via clicking a folded line body
  useEffect(() => {
    if (!hasActiveFolds && focusLineAfterUnfold !== null && textareaRef.current) {
      const targetLine = focusLineAfterUnfold;
      setFocusLineAfterUnfold(null);
      const lineStarts = value.split('\n');
      let pos = 0;
      for (let i = 0; i < Math.min(targetLine, lineStarts.length); i++) {
        pos += lineStarts[i].length + 1;
      }
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(pos, pos);
      const top = Math.max(0, (targetLine - 3) * 22);
      textareaRef.current.scrollTop = top;
      if (highlightRef.current) highlightRef.current.scrollTop = top;
      if (gutterRef.current) gutterRef.current.scrollTop = top;
      setActiveLine(targetLine + 1);
    }
  }, [hasActiveFolds, focusLineAfterUnfold, value]);

  // Jump to error line when requested
  useEffect(() => {
    if (jumpToErrorTick === 0 || !errorLine) return;
    const targetTop = Math.max(0, (errorLine - 4) * 22);
    if (hasActiveFolds) {
      setFocusLineAfterUnfold(Math.max(0, errorLine - 1));
      onUnfoldAllAndEdit();
      return;
    }
    if (textareaRef.current) {
      textareaRef.current.scrollTop = targetTop;
      if (highlightRef.current) highlightRef.current.scrollTop = targetTop;
      if (gutterRef.current) gutterRef.current.scrollTop = targetTop;
      textareaRef.current.focus();
      const split = value.split('\n');
      let offset = 0;
      for (let i = 0; i < Math.min(errorLine - 1, split.length); i++) {
        offset += split[i].length + 1;
      }
      textareaRef.current.setSelectionRange(offset, offset);
      setActiveLine(errorLine);
    }
  }, [jumpToErrorTick, errorLine, hasActiveFolds, onUnfoldAllAndEdit, value]);

  const updateCursor = useCallback(
    (el: HTMLTextAreaElement) => {
      const caret = el.selectionStart ?? 0;
      const before = el.value.slice(0, caret);
      const line = before.split('\n').length;
      const lastNewline = before.lastIndexOf('\n');
      const column = caret - lastNewline;
      setActiveLine(line);
      onCursorChange?.(line, column);
    },
    [onCursorChange],
  );

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (highlightRef.current) {
      highlightRef.current.scrollTop = scrollTop;
      highlightRef.current.scrollLeft = scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = scrollTop;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const pad = indent === 'tab' ? '\t' : ' '.repeat(indent);

      if (e.shiftKey) {
        // Outdent current line
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        const lineText = value.slice(lineStart, end);
        const removeLen = lineText.startsWith(pad)
          ? pad.length
          : lineText.startsWith('  ')
            ? 2
            : lineText.startsWith('\t')
              ? 1
              : 0;
        if (removeLen > 0) {
          const next = value.slice(0, lineStart) + value.slice(lineStart + removeLen);
          onChange(next);
          requestAnimationFrame(() => {
            el.setSelectionRange(Math.max(lineStart, start - removeLen), Math.max(lineStart, end - removeLen));
          });
        }
        return;
      }

      const next = value.slice(0, start) + pad + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        el.setSelectionRange(start + pad.length, start + pad.length);
      });
    }
  };

  const tabSizeValue = indent === 'tab' ? 4 : indent;

  return (
    <div className="flex flex-col h-full min-h-0 bg-white dark:bg-slate-950">
      {/* Error banner */}
      {errorMessage && !errorIsEmpty && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 px-4 py-2 text-xs bg-red-50 dark:bg-red-950/60 border-b border-red-200 dark:border-red-900/70 text-red-800 dark:text-red-200 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
            <span className="truncate font-mono">{errorMessage}</span>
          </div>
          {errorLine !== null && (
            <button
              type="button"
              onClick={() => {
                setFocusLineAfterUnfold(Math.max(0, errorLine - 1));
                if (hasActiveFolds) {
                  onUnfoldAllAndEdit();
                } else if (textareaRef.current) {
                  const targetTop = Math.max(0, (errorLine - 4) * 22);
                  textareaRef.current.scrollTop = targetTop;
                  if (highlightRef.current) highlightRef.current.scrollTop = targetTop;
                  if (gutterRef.current) gutterRef.current.scrollTop = targetTop;
                  textareaRef.current.focus();
                }
              }}
              className="whitespace-nowrap shrink-0 font-medium underline underline-offset-2 hover:text-red-950 dark:hover:text-white cursor-pointer"
            >
              Line {errorLine}
            </button>
          )}
        </div>
      )}

      {/* Fold notice bar when sections are collapsed */}
      {hasActiveFolds && (
        <div className="flex items-center justify-between gap-3 px-4 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
          <span>
            {visibleCollapsedCount} folded {visibleCollapsedCount === 1 ? 'block' : 'blocks'} — click a collapsed preview or line to edit.
          </span>
          <button
            type="button"
            onClick={onUnfoldAllAndEdit}
            className="whitespace-nowrap shrink-0 font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            Expand all to edit
          </button>
        </div>
      )}

      {/* Main editor surface */}
      <div className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Gutter with line numbers and fold toggles */}
        <div
          ref={gutterRef}
          aria-hidden={false}
          className="w-[68px] shrink-0 overflow-hidden select-none bg-slate-50 dark:bg-slate-900/80 border-r border-slate-200 dark:border-slate-800 py-3"
        >
          {lines.map((_, lineIdx) => {
            if (hiddenLines.has(lineIdx)) return null;
            const range = foldRanges.get(lineIdx);
            const isCollapsed = collapsedLines.has(lineIdx) && Boolean(range);
            const isError = errorLine === lineIdx + 1 && !errorIsEmpty;
            const isActive = !hasActiveFolds && activeLine === lineIdx + 1;

            return (
              <div
                key={lineIdx}
                className={`code-metrics flex items-center justify-end pr-2 pl-1.5 h-[22px] ${
                  isError
                    ? 'bg-red-100/80 dark:bg-red-900/40 text-red-700 dark:text-red-300 font-semibold'
                    : isActive
                      ? 'bg-blue-50/70 dark:bg-blue-950/40 text-slate-900 dark:text-slate-100'
                      : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                <span className="tabular-nums text-[12px] leading-none mr-1">{lineIdx + 1}</span>
                {range ? (
                  <button
                    type="button"
                    onClick={() => onToggleFold(lineIdx)}
                    aria-label={isCollapsed ? `Expand line ${lineIdx + 1}` : `Collapse line ${lineIdx + 1}`}
                    aria-expanded={!isCollapsed}
                    className="w-4 h-4 flex items-center justify-center rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                ) : (
                  <span className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </div>
            );
          })}
        </div>

        {/* Code surface: either live editable overlay (no folds) or interactive folded view */}
        {!hasActiveFolds ? (
          <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
            <pre
              ref={highlightRef}
              aria-hidden="true"
              style={{ tabSize: tabSizeValue }}
              className="code-metrics pointer-events-none absolute inset-0 m-0 py-3 px-4 overflow-hidden whitespace-pre text-slate-900 dark:text-slate-100"
            >
              {lines.map((line, lineIdx) => {
                const isError = errorLine === lineIdx + 1 && !errorIsEmpty;
                const isActive = activeLine === lineIdx + 1;
                return (
                  <div
                    key={lineIdx}
                    className={`h-[22px] min-w-full w-max ${
                      isError
                        ? 'bg-red-100/60 dark:bg-red-900/25'
                        : isActive
                          ? 'bg-slate-100/80 dark:bg-slate-800/40'
                          : ''
                    }`}
                  >
                    {renderHighlightedTokens(line, lineIdx)}
                  </div>
                );
              })}
            </pre>

            <textarea
              ref={textareaRef}
              aria-label="JSON code editor"
              data-testid="json-code-textarea"
              value={value}
              onChange={(e) => {
                onChange(e.target.value);
                updateCursor(e.target);
              }}
              onScroll={handleScroll}
              onKeyDown={handleKeyDown}
              onClick={(e) => updateCursor(e.currentTarget)}
              onKeyUp={(e) => updateCursor(e.currentTarget)}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              style={{ tabSize: tabSizeValue }}
              placeholder='{\n  "key": "value"\n}'
              className="code-metrics code-font relative z-10 w-full h-full m-0 py-3 px-4 resize-none overflow-auto whitespace-pre bg-transparent text-transparent caret-slate-900 dark:caret-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none selection:bg-blue-500/25"
            />
          </div>
        ) : (
          <div
            ref={scrollContainerRef}
            onScroll={(e) => {
              if (gutterRef.current) {
                gutterRef.current.scrollTop = e.currentTarget.scrollTop;
              }
            }}
            data-testid="json-folded-view"
            className="code-metrics flex-1 min-w-0 min-h-0 overflow-auto py-3 px-4 whitespace-pre text-slate-900 dark:text-slate-100"
            style={{ tabSize: tabSizeValue }}
          >
            {lines.map((line, lineIdx) => {
              if (hiddenLines.has(lineIdx)) return null;
              const range = foldRanges.get(lineIdx);
              const isCollapsed = collapsedLines.has(lineIdx) && Boolean(range);
              const isError = errorLine === lineIdx + 1 && !errorIsEmpty;
              const closingText =
                isCollapsed && range
                  ? range.kind === 'object'
                    ? '}'
                    : ']'
                  : '';
              const trailingComma =
                isCollapsed && range && lines[range.endLine]?.trim().endsWith(',') ? ',' : '';

              return (
                <div
                  key={lineIdx}
                  className={`h-[22px] min-w-max flex items-center ${
                    isError ? 'bg-red-100/60 dark:bg-red-900/25' : 'hover:bg-slate-50 dark:hover:bg-slate-900/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (!isCollapsed) {
                        setFocusLineAfterUnfold(lineIdx);
                        onUnfoldAllAndEdit();
                      }
                    }}
                    className={`text-left whitespace-pre ${isCollapsed ? 'cursor-default' : 'cursor-text'}`}
                  >
                    {renderHighlightedTokens(line, lineIdx)}
                  </button>
                  {isCollapsed && range && (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleFold(lineIdx)}
                        className="mx-1.5 inline-flex items-center px-1.5 h-[18px] text-[11px] leading-none font-mono rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                        aria-label={`Unfold ${range.preview} at line ${lineIdx + 1}`}
                      >
                        {range.preview}
                      </button>
                      <span className="text-slate-500 dark:text-slate-400">
                        {closingText}
                        {trailingComma}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
