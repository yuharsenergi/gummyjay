import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Header, ViewMode } from './components/Header';
import { Toolbar } from './components/Toolbar';
import { JsonCodeEditor } from './components/JsonCodeEditor';
import { JsonTreeView } from './components/JsonTreeView';
import { StatusBar } from './components/StatusBar';
import { JSON_SAMPLES } from './data/samples';
import {
  FoldRange,
  IndentOption,
  JsonValue,
  beautifyJson,
  computeJsonStats,
  formatAndSortJson,
  getIndentString,
  minifyJson,
  sanitizeFilename,
  validateJson,
} from './utils/jsonEngine';

const STORAGE_KEYS = {
  content: 'json-workbench:content',
  theme: 'json-workbench:theme',
  indent: 'json-workbench:indent',
  filename: 'json-workbench:filename',
} as const;

const MAX_HISTORY = 50;

function readInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore storage errors
  }
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

function readInitialContent(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.content);
    if (saved !== null) return saved;
  } catch {
    // ignore
  }
  return JSON_SAMPLES[0].content;
}

function readInitialIndent(): IndentOption {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.indent);
    if (saved === '4') return 4;
    if (saved === 'tab') return 'tab';
  } catch {
    // ignore
  }
  return 2;
}

function readInitialFilename(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.filename);
    if (saved) return saved;
  } catch {
    // ignore
  }
  return JSON_SAMPLES[0].filename;
}

export default function App() {
  const [content, setContent] = useState<string>(readInitialContent);
  const [history, setHistory] = useState<string[]>([readInitialContent()]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  const [isDark, setIsDark] = useState<boolean>(readInitialTheme);
  const [indent, setIndent] = useState<IndentOption>(readInitialIndent);
  const [filename, setFilename] = useState<string>(readInitialFilename);
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'code' : 'split',
  );

  const [splitPercent, setSplitPercent] = useState<number>(52);
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [cursorLine, setCursorLine] = useState<number>(1);
  const [cursorColumn, setCursorColumn] = useState<number>(1);
  const [jumpToErrorTick, setJumpToErrorTick] = useState<number>(0);

  const [collapsedLines, setCollapsedLines] = useState<Set<number>>(() => new Set());
  const foldRangesRef = useRef<Map<number, FoldRange>>(new Map());
  const [hasFoldableBlocks, setHasFoldableBlocks] = useState<boolean>(true);
  const workspaceRef = useRef<HTMLElement | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Persist editor content, indent, filename
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.content, content);
    } catch {
      // ignore
    }
  }, [content]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.indent, String(indent));
    } catch {
      // ignore
    }
  }, [indent]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.filename, filename);
    } catch {
      // ignore
    }
  }, [filename]);

  // Keep split mode from being stuck on narrow viewports
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 768 && viewMode === 'split') {
        setViewMode('code');
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [viewMode]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 2200);
  }, []);

  const commitChange = useCallback(
    (next: string, resetFolds = false) => {
      setContent(next);
      if (resetFolds) {
        setCollapsedLines(new Set());
      }
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        if (sliced[sliced.length - 1] === next) return prev;
        const appended = [...sliced, next];
        if (appended.length > MAX_HISTORY) {
          appended.shift();
          return appended;
        }
        return appended;
      });
      setHistoryIndex((prev) => {
        const nextIdx = prev + 1;
        return Math.min(nextIdx, MAX_HISTORY - 1);
      });
    },
    [historyIndex],
  );

  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const prevIdx = historyIndex - 1;
    setHistoryIndex(prevIdx);
    setContent(history[prevIdx]);
    setCollapsedLines(new Set());
  }, [history, historyIndex]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setContent(history[nextIdx]);
    setCollapsedLines(new Set());
  }, [history, historyIndex]);

  // Global Undo/Redo shortcuts when not actively handled
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        // Avoid interfering with tree inline inputs
        if (document.activeElement instanceof HTMLInputElement) return;
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
        if (document.activeElement instanceof HTMLInputElement) return;
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const validation = useMemo(() => validateJson(content), [content]);
  const parsed = validation.ok ? validation.value : null;
  const stats = useMemo(() => computeJsonStats(content, parsed), [content, parsed]);

  // Resizable split drag handler
  useEffect(() => {
    if (!isDraggingSplit) return;
    const onMove = (e: MouseEvent) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.max(25, Math.min(75, pct)));
    };
    const onUp = () => setIsDraggingSplit(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDraggingSplit]);

  const handleBeautify = () => {
    if (!validation.ok) return;
    commitChange(beautifyJson(content, indent), true);
    showNotice('Formatted JSON');
  };

  const handleMinify = () => {
    if (!validation.ok) return;
    commitChange(minifyJson(content), true);
    showNotice('Minified to single line');
  };

  const handleSortKeys = () => {
    if (!validation.ok) return;
    commitChange(formatAndSortJson(content, indent), true);
    showNotice('Sorted keys alphabetically');
  };

  const handleCollapseAll = () => {
    const keys = Array.from(foldRangesRef.current.keys());
    if (keys.length === 0) return;
    // Collapse all non-root foldable blocks so top-level structure stays immediately readable
    const nested = keys.filter((k) => k > 0);
    setCollapsedLines(new Set(nested.length > 0 ? nested : keys));
  };

  const handleExpandAll = () => {
    setCollapsedLines(new Set());
  };

  const handleToggleFold = (lineIndex: number) => {
    setCollapsedLines((prev) => {
      const next = new Set(prev);
      if (next.has(lineIndex)) {
        next.delete(lineIndex);
      } else {
        next.add(lineIndex);
      }
      return next;
    });
  };

  const handleFoldRangesChange = useCallback((ranges: Map<number, FoldRange>) => {
    foldRangesRef.current = ranges;
    setHasFoldableBlocks(ranges.size > 0);
  }, []);

  const handleUpdateFromTree = (nextValue: JsonValue) => {
    const formatted = JSON.stringify(nextValue, null, getIndentString(indent));
    commitChange(formatted, false);
  };

  const handleCopy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showNotice('Clipboard access unavailable');
    }
  };

  const handleExport = () => {
    if (!content.trim()) return;
    const safeName = sanitizeFilename(filename);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice(`Exported ${safeName}`);
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      commitChange(text, true);
      setFilename(sanitizeFilename(file.name));
      showNotice(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleSelectSample = (sampleId: string) => {
    const sample = JSON_SAMPLES.find((s) => s.id === sampleId);
    if (!sample) return;
    commitChange(sample.content, true);
    setFilename(sample.filename);
    showNotice(`Loaded ${sample.label}`);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleImportFile(file);
    }
  };

  const showCode = viewMode === 'code' || viewMode === 'split';
  const showTree = viewMode === 'tree' || viewMode === 'split';

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={handleDrop}
      className="h-screen w-full flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      <Header
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onExport={handleExport}
        canExport={content.trim().length > 0}
      />

      <Toolbar
        filename={filename}
        onFilenameChange={setFilename}
        indent={indent}
        onIndentChange={setIndent}
        isValid={validation.ok}
        isEmpty={content.trim().length === 0}
        copied={copied}
        canUndo={historyIndex > 0}
        canRedo={historyIndex < history.length - 1}
        hasFoldableBlocks={hasFoldableBlocks}
        onBeautify={handleBeautify}
        onMinify={handleMinify}
        onSortKeys={handleSortKeys}
        onCollapseAll={handleCollapseAll}
        onExpandAll={handleExpandAll}
        onCopy={handleCopy}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={() => commitChange('', true)}
        onImportFile={handleImportFile}
        onSelectSample={handleSelectSample}
      />

      {/* Main split workspace */}
      <main ref={workspaceRef} className="relative flex-1 min-h-0 flex overflow-hidden">
        {showCode && (
          <section
            aria-label="JSON code editor pane"
            style={viewMode === 'split' ? { width: `${splitPercent}%` } : undefined}
            className={`h-full min-h-0 min-w-0 flex flex-col ${
              viewMode === 'split' ? 'shrink-0' : 'flex-1'
            }`}
          >
            <div className="h-8 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-[12px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
              <span>Code</span>
              {notice && (
                <span role="status" className="text-blue-600 dark:text-blue-400 font-normal">
                  {notice}
                </span>
              )}
            </div>
            <div className="flex-1 min-h-0">
              <JsonCodeEditor
                value={content}
                onChange={(next) => commitChange(next, false)}
                indent={indent}
                errorLine={validation.ok ? null : validation.line}
                errorMessage={validation.ok ? null : validation.message}
                errorIsEmpty={!validation.ok && validation.isEmpty}
                jumpToErrorTick={jumpToErrorTick}
                collapsedLines={collapsedLines}
                onToggleFold={handleToggleFold}
                onUnfoldAllAndEdit={handleExpandAll}
                onFoldRangesChange={handleFoldRangesChange}
                onCursorChange={(line, col) => {
                  setCursorLine(line);
                  setCursorColumn(col);
                }}
              />
            </div>
          </section>
        )}

        {/* Resizable divider */}
        {viewMode === 'split' && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize code and tree panes"
            onMouseDown={(e) => {
              e.preventDefault();
              setIsDraggingSplit(true);
            }}
            className={`w-1 shrink-0 cursor-col-resize bg-slate-200 dark:bg-slate-800 hover:bg-blue-500 dark:hover:bg-blue-500 transition-colors ${
              isDraggingSplit ? 'bg-blue-500 dark:bg-blue-500' : ''
            }`}
          />
        )}

        {showTree && (
          <section
            aria-label="JSON tree view pane"
            className="flex-1 h-full min-h-0 min-w-0 flex flex-col"
          >
            <div className="h-8 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-[12px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
              <span>Tree view</span>
              <span className="font-normal text-slate-400 dark:text-slate-500 hidden sm:inline">
                Double-click values to edit
              </span>
            </div>
            <div className="flex-1 min-h-0">
              <JsonTreeView
                parsed={parsed}
                errorMessage={validation.ok ? null : validation.message}
                errorIsEmpty={!validation.ok && validation.isEmpty}
                onUpdateRoot={handleUpdateFromTree}
                onLoadSample={() => handleSelectSample(JSON_SAMPLES[0].id)}
              />
            </div>
          </section>
        )}

        {/* Drag-and-drop file overlay */}
        {isDraggingFile && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-blue-600/10 dark:bg-blue-500/15 backdrop-blur-[1px] border-2 border-dashed border-blue-500 pointer-events-none">
            <div className="px-6 py-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100">
              Drop a .json file to open it
            </div>
          </div>
        )}
      </main>

      <StatusBar
        isValid={validation.ok}
        isEmpty={!validation.ok && validation.isEmpty}
        errorLine={validation.ok ? null : validation.line}
        errorColumn={validation.ok ? null : validation.column}
        cursorLine={cursorLine}
        cursorColumn={cursorColumn}
        stats={stats}
        onJumpToError={() => {
          if (viewMode === 'tree') setViewMode('code');
          setJumpToErrorTick((t) => t + 1);
        }}
      />
    </div>
  );
}
