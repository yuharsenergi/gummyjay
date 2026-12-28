import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Replace,
  Search,
  X,
} from 'lucide-react';
import {
  FoldRange,
  IndentOption,
  JsonToken,
  computeFoldRanges,
  getHiddenLines,
  tokenizeJsonLine,
} from '../utils/jsonEngine';
import {
  deleteSelectedLines,
  duplicateLines,
  findAllMatches,
  getOffsetForLine,
  moveLinesDown,
  moveLinesUp,
  replaceAllMatches,
} from '../utils/editorShortcuts';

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
  onFormatRequest?: () => void;
  findTriggerTick?: number;
  lineHeightPx?: number;
  wordWrap?: boolean;
  showLineNumbers?: boolean;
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
  onFormatRequest,
  findTriggerTick = 0,
  lineHeightPx = 22,
  wordWrap = false,
  showLineNumbers = true,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const findInputRef = useRef<HTMLInputElement | null>(null);
  const gotoInputRef = useRef<HTMLInputElement | null>(null);

  const [activeLine, setActiveLine] = useState<number>(1);
  const [focusLineAfterUnfold, setFocusLineAfterUnfold] = useState<number | null>(null);

  const [findOpen, setFindOpen] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceValue, setReplaceValue] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [currentMatchIdx, setCurrentMatchIdx] = useState(0);

  const [gotoOpen, setGotoOpen] = useState(false);
  const [gotoInput, setGotoInput] = useState('');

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

  const matches = useMemo(
    () => (findOpen && findQuery ? findAllMatches(value, findQuery, caseSensitive) : []),
    [findOpen, findQuery, value, caseSensitive],
  );

  useEffect(() => {
    if (matches.length === 0) {
      setCurrentMatchIdx(0);
    } else if (currentMatchIdx >= matches.length) {
      setCurrentMatchIdx(0);
    }
  }, [matches.length, currentMatchIdx]);

  // Open Find bar from external trigger button (mobile friendly)
  useEffect(() => {
    if (findTriggerTick === 0) return;
    setGotoOpen(false);
    setFindOpen(true);
    if (hasActiveFolds) onUnfoldAllAndEdit();
    requestAnimationFrame(() => findInputRef.current?.focus());
  }, [findTriggerTick, hasActiveFolds, onUnfoldAllAndEdit]);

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
      const top = Math.max(0, (targetLine - 3) * lineHeightPx);
      textareaRef.current.scrollTop = top;
      if (highlightRef.current) highlightRef.current.scrollTop = top;
      if (gutterRef.current) gutterRef.current.scrollTop = top;
      setActiveLine(targetLine + 1);
    }
  }, [hasActiveFolds, focusLineAfterUnfold, value, lineHeightPx]);

  // Jump to error line when requested
  useEffect(() => {
    if (jumpToErrorTick === 0 || !errorLine) return;
    const targetTop = Math.max(0, (errorLine - 4) * lineHeightPx);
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
  }, [jumpToErrorTick, errorLine, hasActiveFolds, onUnfoldAllAndEdit, value, lineHeightPx]);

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

  const selectRangeAndScroll = useCallback(
    (start: number, end: number, focusTextarea = true) => {
      const el = textareaRef.current;
      if (!el) return;
      if (focusTextarea) el.focus();
      el.setSelectionRange(start, end);
      const before = el.value.slice(0, start);
      const lineNum = before.split('\n').length;
      const targetTop = Math.max(0, (lineNum - 4) * lineHeightPx);
      el.scrollTop = targetTop;
      if (highlightRef.current) highlightRef.current.scrollTop = targetTop;
      if (gutterRef.current) gutterRef.current.scrollTop = targetTop;
      setActiveLine(lineNum);
      const lastNewline = before.lastIndexOf('\n');
      onCursorChange?.(lineNum, start - lastNewline);
    },
    [onCursorChange, lineHeightPx],
  );

  const navigateMatch = useCallback(
    (direction: 1 | -1) => {
      if (matches.length === 0) return;
      const nextIdx = (currentMatchIdx + direction + matches.length) % matches.length;
      setCurrentMatchIdx(nextIdx);
      const match = matches[nextIdx];
      selectRangeAndScroll(match.start, match.end, false);
    },
    [matches, currentMatchIdx, selectRangeAndScroll],
  );

  const handleReplaceCurrent = useCallback(() => {
    if (matches.length === 0 || !findQuery) return;
    const match = matches[currentMatchIdx] ?? matches[0];
    const nextText = value.slice(0, match.start) + replaceValue + value.slice(match.end);
    onChange(nextText);
    const nextPos = match.start + replaceValue.length;
    requestAnimationFrame(() => selectRangeAndScroll(nextPos, nextPos, false));
  }, [matches, currentMatchIdx, findQuery, replaceValue, value, onChange, selectRangeAndScroll]);

  const handleReplaceAll = useCallback(() => {
    if (!findQuery) return;
    const res = replaceAllMatches(value, findQuery, replaceValue, caseSensitive);
    if (res.count > 0) {
      onChange(res.text);
      setCurrentMatchIdx(0);
    }
  }, [findQuery, replaceValue, value, caseSensitive, onChange]);

  const handleGotoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number.parseInt(gotoInput, 10);
    if (!Number.isFinite(num) || num < 1) return;
    const offset = getOffsetForLine(value, num);
    setGotoOpen(false);
    setGotoInput('');
    requestAnimationFrame(() => selectRangeAndScroll(offset, offset, true));
  };

  const applyEditResult = (res: { text: string; selStart: number; selEnd: number }, el: HTMLTextAreaElement) => {
    onChange(res.text);
    requestAnimationFrame(() => {
      el.setSelectionRange(res.selStart, res.selEnd);
      updateCursor(el);
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget;
    const mod = e.metaKey || e.ctrlKey;
    const keyLower = e.key.toLowerCase();

    // Ctrl/Cmd + F -> Find
    if (mod && !e.altKey && keyLower === 'f') {
      e.preventDefault();
      const selected = value.slice(el.selectionStart, el.selectionEnd);
      if (selected && !selected.includes('\n')) setFindQuery(selected);
      setGotoOpen(false);
      setFindOpen(true);
      requestAnimationFrame(() => {
        findInputRef.current?.focus();
        findInputRef.current?.select();
      });
      return;
    }

    // Ctrl/Cmd + H -> Find and Replace
    if (mod && !e.altKey && keyLower === 'h') {
      e.preventDefault();
      const selected = value.slice(el.selectionStart, el.selectionEnd);
      if (selected && !selected.includes('\n')) setFindQuery(selected);
      setGotoOpen(false);
      setFindOpen(true);
      setShowReplace(true);
      requestAnimationFrame(() => {
        findInputRef.current?.focus();
        findInputRef.current?.select();
      });
      return;
    }

    // Ctrl/Cmd + G -> Go to line
    if (mod && !e.altKey && keyLower === 'g') {
      e.preventDefault();
      setFindOpen(false);
      setGotoOpen(true);
      setGotoInput(String(activeLine));
      requestAnimationFrame(() => {
        gotoInputRef.current?.focus();
        gotoInputRef.current?.select();
      });
      return;
    }

    // Alt + ArrowUp / ArrowDown -> Move line(s) up/down
    if (e.altKey && !mod && !e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const res =
        e.key === 'ArrowUp'
          ? moveLinesUp(value, el.selectionStart, el.selectionEnd)
          : moveLinesDown(value, el.selectionStart, el.selectionEnd);
      if (res.text !== value) applyEditResult(res, el);
      return;
    }

    // Shift + Alt + ArrowUp / ArrowDown -> Duplicate line(s)
    if (e.altKey && !mod && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const res = duplicateLines(
        value,
        el.selectionStart,
        el.selectionEnd,
        e.key === 'ArrowUp' ? 'up' : 'down',
      );
      applyEditResult(res, el);
      return;
    }

    // Shift + Alt + F -> Format / Beautify JSON
    if (e.altKey && e.shiftKey && !mod && keyLower === 'f') {
      e.preventDefault();
      onFormatRequest?.();
      return;
    }

    // Ctrl/Cmd + Shift + K -> Delete line(s)
    if (mod && e.shiftKey && !e.altKey && keyLower === 'k') {
      e.preventDefault();
      const res = deleteSelectedLines(value, el.selectionStart, el.selectionEnd);
      applyEditResult(res, el);
      return;
    }

    if (e.key === 'Escape') {
      if (findOpen) {
        setFindOpen(false);
        return;
      }
      if (gotoOpen) {
        setGotoOpen(false);
        return;
      }
    }

    if (e.key === 'Tab') {
      e.preventDefault();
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
      {/* Compact Find & Replace bar (Ctrl+F / Ctrl+H) */}
      {findOpen && (
        <div
          role="region"
          aria-label="Find and replace"
          className="px-3 py-1.5 flex flex-col gap-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowReplace((prev) => !prev)}
              aria-label={showReplace ? 'Hide replace' : 'Show replace'}
              aria-expanded={showReplace}
              title="Toggle replace (Ctrl+H)"
              className="h-7 w-7 inline-flex items-center justify-center rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Replace className="w-3.5 h-3.5" />
            </button>

            <div className="relative flex-1 min-w-[140px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                ref={findInputRef}
                type="text"
                aria-label="Find in JSON"
                value={findQuery}
                onChange={(e) => {
                  setFindQuery(e.target.value);
                  setCurrentMatchIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    navigateMatch(e.shiftKey ? -1 : 1);
                  } else if (e.key === 'Escape') {
                    setFindOpen(false);
                    textareaRef.current?.focus();
                  }
                }}
                placeholder="Find..."
                className="w-full h-7 pl-7 pr-12 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none">
                {findQuery ? (matches.length > 0 ? `${currentMatchIdx + 1}/${matches.length}` : '0') : ''}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCaseSensitive((prev) => !prev)}
              aria-pressed={caseSensitive}
              title="Match case"
              className={`h-7 px-2 rounded text-[11px] font-mono font-semibold border transition-colors cursor-pointer shrink-0 ${
                caseSensitive
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Aa
            </button>

            <button
              type="button"
              onClick={() => navigateMatch(-1)}
              disabled={matches.length === 0}
              aria-label="Previous match"
              className="h-7 w-7 inline-flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => navigateMatch(1)}
              disabled={matches.length === 0}
              aria-label="Next match"
              className="h-7 w-7 inline-flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setFindOpen(false);
                textareaRef.current?.focus();
              }}
              aria-label="Close find bar"
              className="h-7 w-7 inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {showReplace && (
            <div className="flex flex-wrap items-center gap-1.5 pl-8">
              <input
                type="text"
                aria-label="Replace with"
                value={replaceValue}
                onChange={(e) => setReplaceValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleReplaceCurrent();
                  } else if (e.key === 'Escape') {
                    setFindOpen(false);
                    textareaRef.current?.focus();
                  }
                }}
                placeholder="Replace with..."
                className="flex-1 min-w-[140px] h-7 px-2 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleReplaceCurrent}
                disabled={matches.length === 0}
                className="h-7 px-2.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Replace
              </button>
              <button
                type="button"
                onClick={handleReplaceAll}
                disabled={matches.length === 0}
                className="h-7 px-2.5 rounded text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Replace all
              </button>
            </div>
          )}
        </div>
      )}

      {/* Compact Go-to-Line bar (Ctrl+G) */}
      {gotoOpen && (
        <form
          onSubmit={handleGotoSubmit}
          aria-label="Go to line"
          className="px-3 py-1.5 flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0 text-xs"
        >
          <label htmlFor="goto-line-input" className="text-slate-600 dark:text-slate-300 whitespace-nowrap">
            Go to line (1–{lines.length}):
          </label>
          <input
            id="goto-line-input"
            ref={gotoInputRef}
            type="number"
            min={1}
            max={lines.length}
            value={gotoInput}
            onChange={(e) => setGotoInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setGotoOpen(false);
                textareaRef.current?.focus();
              }
            }}
            className="w-20 h-7 px-2 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="h-7 px-2.5 rounded font-medium bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          >
            Jump
          </button>
          <button
            type="button"
            onClick={() => {
              setGotoOpen(false);
              textareaRef.current?.focus();
            }}
            aria-label="Close go to line bar"
            className="ml-auto h-7 w-7 inline-flex items-center justify-center rounded text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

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
                  const targetTop = Math.max(0, (errorLine - 4) * lineHeightPx);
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
        {showLineNumbers && !wordWrap && (
          <div
            ref={gutterRef}
            aria-hidden={false}
            data-testid="editor-line-gutter"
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
                  style={{ height: `${lineHeightPx}px` }}
                  className={`code-metrics flex items-center justify-end pr-2 pl-1.5 ${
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
        )}

        {/* Code surface: either live editable overlay (no folds) or interactive folded view */}
        {!hasActiveFolds ? (
          <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
            <pre
              ref={highlightRef}
              aria-hidden="true"
              style={{ tabSize: tabSizeValue }}
              className={`code-metrics pointer-events-none absolute inset-0 m-0 py-3 px-4 overflow-hidden text-slate-900 dark:text-slate-100 ${
                wordWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
              }`}
            >
              {lines.map((line, lineIdx) => {
                const isError = errorLine === lineIdx + 1 && !errorIsEmpty;
                const isActive = activeLine === lineIdx + 1;
                return (
                  <div
                    key={lineIdx}
                    style={wordWrap ? { minHeight: `${lineHeightPx}px` } : { height: `${lineHeightPx}px` }}
                    className={`${wordWrap ? 'w-full' : 'min-w-full w-max'} ${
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
              wrap={wordWrap ? 'soft' : 'off'}
              style={{ tabSize: tabSizeValue }}
              placeholder='{\n  "key": "value"\n}'
              className={`code-metrics code-font relative z-10 w-full h-full m-0 py-3 px-4 resize-none overflow-auto bg-transparent text-transparent caret-slate-900 dark:caret-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none selection:bg-blue-500/25 ${
                wordWrap ? 'whitespace-pre-wrap break-words overflow-x-hidden' : 'whitespace-pre'
              }`}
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
            className={`code-metrics flex-1 min-w-0 min-h-0 overflow-auto py-3 px-4 text-slate-900 dark:text-slate-100 ${
              wordWrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'
            }`}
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
                  style={wordWrap ? { minHeight: `${lineHeightPx}px` } : { height: `${lineHeightPx}px` }}
                  className={`${wordWrap ? 'flex flex-wrap items-center' : 'min-w-max flex items-center'} ${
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
