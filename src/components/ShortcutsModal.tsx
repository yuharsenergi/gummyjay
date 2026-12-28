import React, { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_ITEMS: { keys: string; description: string }[] = [
  { keys: 'Ctrl / Cmd + F', description: 'Find in JSON editor' },
  { keys: 'Ctrl / Cmd + H', description: 'Find and replace' },
  { keys: 'Ctrl / Cmd + G', description: 'Go to line number' },
  { keys: 'Ctrl / Cmd + S', description: 'Save current tab in browser session' },
  { keys: 'Ctrl / Cmd + Z', description: 'Undo last edit' },
  { keys: 'Ctrl / Cmd + Y', description: 'Redo edit (also Ctrl+Shift+Z)' },
  { keys: 'Alt + ↑ / ↓', description: 'Move line or selection up / down' },
  { keys: 'Shift + Alt + ↑ / ↓', description: 'Duplicate line or selection' },
  { keys: 'Shift + Alt + F', description: 'Format / beautify JSON' },
  { keys: 'Ctrl + Shift + K', description: 'Delete selected line(s)' },
  { keys: 'Tab / Shift + Tab', description: 'Indent / outdent selection' },
  { keys: 'Double-click tab', description: 'Rename JSON or Compare tab' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[85vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-blue-500" aria-hidden="true" />
            <h2
              id="shortcuts-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Keyboard Shortcuts dialog"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          <ul className="divide-y divide-slate-200/80 dark:divide-slate-800">
            {SHORTCUT_ITEMS.map((item) => (
              <li
                key={item.keys}
                className="py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <span className="text-slate-700 dark:text-slate-300">{item.description}</span>
                <kbd className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">
                  {item.keys}
                </kbd>
              </li>
            ))}
          </ul>
        </div>

        <div className="px-5 py-3.5 flex items-center justify-end border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
