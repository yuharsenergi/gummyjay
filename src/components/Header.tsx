import React from 'react';
import { Braces, Download, Moon, Sun } from 'lucide-react';

export type ViewMode = 'split' | 'code' | 'tree';

interface HeaderProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onExport: () => void;
  canExport: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  viewMode,
  onViewModeChange,
  isDark,
  onToggleTheme,
  onExport,
  canExport,
}) => {
  return (
    <header className="h-14 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
      {/* Zone 1: Brand wordmark */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
        <Braces className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
        <h1 className="text-[14px] sm:text-[16px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          <span className="sm:hidden">JSON Editor</span>
          <span className="hidden sm:inline">JSON Workbench</span>
        </h1>
      </div>

      {/* Zone 2: View mode segmented control */}
      <nav aria-label="Editor layout" className="flex items-center p-0.5 sm:p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 shrink-0">
        {(['code', 'split', 'tree'] as ViewMode[]).map((mode) => {
          const isActive = viewMode === mode;
          const label = mode === 'code' ? 'Code' : mode === 'split' ? 'Split' : 'Tree';
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onViewModeChange(mode)}
              aria-pressed={isActive}
              className={`px-2.5 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'split' ? 'hidden md:inline-flex' : 'inline-flex'
              } items-center justify-center ${
                isActive
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Theme toggle + Primary export CTA */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-9 w-9 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onExport}
          disabled={!canExport}
          aria-label="Export JSON"
          title="Export JSON file"
          className="h-9 w-9 sm:w-auto sm:px-3.5 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Export JSON</span>
        </button>
      </div>
    </header>
  );
};
