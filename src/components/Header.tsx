import React, { useEffect, useRef, useState } from 'react';
import {
  Braces,
  ChevronDown,
  Download,
  FolderOutput,
  Info,
  Link2,
  Moon,
  PanelLeft,
  Save,
  Settings,
  Sun,
} from 'lucide-react';

export type ViewMode = 'split' | 'code' | 'tree' | 'compare';

interface HeaderProps {
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onSaveLocal: () => void;
  onExportDisk: () => void;
  onExportCollection: () => void;
  onSendToUrl: () => void;
  onOpenAbout: () => void;
  onOpenSettings: () => void;
  canExport: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  viewMode,
  onViewModeChange,
  isDark,
  onToggleTheme,
  sidebarOpen,
  onToggleSidebar,
  onSaveLocal,
  onExportDisk,
  onExportCollection,
  onSendToUrl,
  onOpenAbout,
  onOpenSettings,
  canExport,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const itemClass =
    'w-full px-3 py-2 flex items-center gap-2.5 text-xs font-medium text-left text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer';

  return (
    <header className="h-14 px-2 sm:px-6 flex items-center justify-between gap-1.5 sm:gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
      {/* Zone 1: Sidebar toggle + Brand wordmark */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label={sidebarOpen ? 'Collapse collections sidebar' : 'Expand collections sidebar'}
          aria-pressed={sidebarOpen}
          title={sidebarOpen ? 'Hide collections' : 'Show collections'}
          className={`h-8 w-8 inline-flex items-center justify-center rounded-md transition-colors cursor-pointer shrink-0 ${
            sidebarOpen
              ? 'bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <PanelLeft className="w-4 h-4" aria-hidden="true" />
        </button>
        <Braces className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 dark:text-blue-400 shrink-0 hidden sm:block" aria-hidden="true" />
        <h1 className="text-[13px] sm:text-[16px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          <span className="sm:hidden">JSON</span>
          <span className="hidden sm:inline">JSON Workbench</span>
        </h1>
      </div>

      {/* Zone 2: View mode segmented control */}
      <nav aria-label="Editor layout" className="flex items-center p-0.5 sm:p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 shrink-0">
        {(['code', 'split', 'tree', 'compare'] as ViewMode[]).map((mode) => {
          const isActive = viewMode === mode;
          const label =
            mode === 'code'
              ? 'Code'
              : mode === 'split'
                ? 'Split'
                : mode === 'tree'
                  ? 'Tree'
                  : 'Compare';
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onViewModeChange(mode)}
              aria-pressed={isActive}
              className={`px-2 sm:px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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

      {/* Zone 3: About + Theme toggle (sm+) + Save & Share + Settings */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenAbout}
          aria-label="About JSON Workbench"
          title="About JSON Workbench"
          className="h-8 w-8 sm:h-9 lg:w-auto lg:px-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden lg:inline">About</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Save and share options"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="h-8 sm:h-9 px-2 sm:px-3.5 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Save &amp; Share</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-90" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Save and share menu"
              className="absolute right-0 mt-1.5 w-48 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-40"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onSaveLocal();
                }}
                className={itemClass}
              >
                <Save className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                <span>Save locally</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={!canExport}
                onClick={() => {
                  setMenuOpen(false);
                  onExportDisk();
                }}
                className={itemClass}
              >
                <Download className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                <span>Save to disk</span>
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-slate-800" role="separator" />

              <button
                type="button"
                role="menuitem"
                disabled={!canExport}
                onClick={() => {
                  setMenuOpen(false);
                  onSendToUrl();
                }}
                className={itemClass}
              >
                <Link2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                <span>Send to URL</span>
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-slate-800" role="separator" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onExportCollection();
                }}
                className={itemClass}
              >
                <FolderOutput className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                <span>Export collection…</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          title="Settings"
          className="h-8 w-8 sm:h-9 sm:w-9 inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
};
