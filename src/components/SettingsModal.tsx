import React, { useEffect, useState } from 'react';
import {
  Download,
  FileX,
  Keyboard,
  Palette,
  Trash2,
  X,
} from 'lucide-react';
import {
  estimateStorageBytes,
  formatStorageBytes,
} from '../utils/themeSettings';

type ConfirmTarget = 'sessions' | 'all' | null;

interface SettingsModalProps {
  open: boolean;
  totalOpenTabs: number;
  historySnapshotCount: number;
  onOpenThemeSettings: () => void;
  onOpenShortcuts: () => void;
  onDownloadSessionBackup: () => void;
  onClearSessionsOnly: () => void;
  onResetAllData: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  totalOpenTabs,
  historySnapshotCount,
  onOpenThemeSettings,
  onOpenShortcuts,
  onDownloadSessionBackup,
  onClearSessionsOnly,
  onResetAllData,
  onClose,
}) => {
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [cacheBytes, setCacheBytes] = useState<number>(0);

  useEffect(() => {
    if (!open) {
      setConfirmTarget(null);
      setFeedback(null);
      return;
    }
    setCacheBytes(estimateStorageBytes('json-workbench:'));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleConfirmClearSessions = () => {
    onClearSessionsOnly();
    setConfirmTarget(null);
    setFeedback('Saved tabs and history cleared. Your theme was kept.');
    setTimeout(() => setCacheBytes(estimateStorageBytes('json-workbench:')), 50);
  };

  const handleConfirmResetAll = () => {
    onResetAllData();
    setConfirmTarget(null);
    setFeedback('All browser data and theme settings were reset to defaults.');
    setTimeout(() => setCacheBytes(estimateStorageBytes('json-workbench:')), 50);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 pt-5 pb-4 flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2
              id="settings-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100 leading-tight"
            >
              Settings
            </h2>
            <p className="mt-1 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400">
              Manage your local browser session and preferences.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings dialog"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-4">
          {/* Quick action buttons: Theme & Font / Shortcuts */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenThemeSettings}
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Palette className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span className="truncate">Theme &amp; Font</span>
            </button>
            <button
              type="button"
              onClick={onOpenShortcuts}
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Keyboard className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" aria-hidden="true" />
              <span className="truncate">Shortcuts</span>
            </button>
          </div>

          {feedback && (
            <p
              role="status"
              className="px-3 py-2 rounded-xl text-xs bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300"
            >
              {feedback}
            </p>
          )}

          {/* Browser Session Data Card */}
          <section className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/45 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Browser Session Data
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {formatStorageBytes(cacheBytes)}
              </span>
            </div>

            <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400 leading-snug">
              <span className="min-w-0">
                {totalOpenTabs} open {totalOpenTabs === 1 ? 'tab' : 'tabs'}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="min-w-0">
                {historySnapshotCount} backup {historySnapshotCount === 1 ? 'snapshot' : 'snapshots'}
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="min-w-0">Auto-save live</span>
            </div>

            <button
              type="button"
              onClick={() => {
                onDownloadSessionBackup();
                setFeedback('Downloaded local session backup JSON.');
              }}
              className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Download Session Backup (JSON)</span>
            </button>
          </section>

          {/* Clear Session Cache Card */}
          <section className="p-4 rounded-xl border border-rose-300/80 dark:border-rose-900/70 bg-rose-50/60 dark:bg-rose-950/25 space-y-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
                Clear Session Cache
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300/90 leading-relaxed">
                Remove only saved tabs &amp; history while keeping your theme, or reset everything back to defaults.
              </p>
            </div>

            <div className="space-y-2.5">
              {/* Button 1: Clear Data Only */}
              {confirmTarget === 'sessions' ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmClearSessions}
                    className="h-10 px-3 rounded-xl text-xs sm:text-sm font-medium bg-amber-600 hover:bg-amber-700 text-white transition-colors cursor-pointer"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmTarget(null)}
                    className="h-10 px-3 rounded-xl text-xs sm:text-sm font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setConfirmTarget('sessions');
                  }}
                  className="w-full h-10 px-3.5 rounded-xl border border-amber-500/80 bg-transparent hover:bg-amber-500/10 text-xs sm:text-sm font-medium text-amber-700 dark:text-amber-400 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <FileX className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Clear Data Only</span>
                </button>
              )}

              {/* Button 2: Reset All & Clear Cache */}
              {confirmTarget === 'all' ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleConfirmResetAll}
                    className="h-10 px-3 rounded-xl text-xs sm:text-sm font-medium bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
                  >
                    Confirm Reset All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmTarget(null)}
                    className="h-10 px-3 rounded-xl text-xs sm:text-sm font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setConfirmTarget('all');
                  }}
                  className="w-full h-10 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs sm:text-sm font-medium text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Reset All &amp; Clear Cache</span>
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 flex items-center justify-end border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
