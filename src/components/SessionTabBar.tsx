import React, { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';

export interface SessionTabItem {
  id: string;
  name: string;
  dirty?: boolean;
}

interface SessionTabBarProps {
  tabs: SessionTabItem[];
  activeId: string;
  ariaLabel: string;
  addButtonLabel: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onClose: (id: string) => void;
  onRename: (id: string, nextName: string) => void;
}

export const SessionTabBar: React.FC<SessionTabBarProps> = ({
  tabs,
  activeId,
  ariaLabel,
  addButtonLabel,
  onSelect,
  onAdd,
  onClose,
  onRename,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });

  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  const startRename = (tab: SessionTabItem) => {
    setEditingId(tab.id);
    setDraftName(tab.name);
  };

  const handleTabClick = (tab: SessionTabItem) => {
    const now = Date.now();
    const isSameTab = lastTapRef.current.id === tab.id;
    const isDoubleTap = isSameTab && now - lastTapRef.current.time < 350;

    if (isDoubleTap && tab.id === activeId) {
      lastTapRef.current = { id: '', time: 0 };
      startRename(tab);
      return;
    }

    lastTapRef.current = { id: tab.id, time: now };
    onSelect(tab.id);
  };

  const commitRename = () => {
    if (!editingId) return;
    const trimmed = draftName.trim();
    if (trimmed) {
      onRename(editingId, trimmed);
    }
    setEditingId(null);
  };

  return (
    <div className="h-9 px-2 sm:px-4 flex items-end gap-1 border-b border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900 shrink-0 overflow-x-auto no-scrollbar">
      <div role="tablist" aria-label={ariaLabel} className="flex items-end gap-1 min-w-0">
        {tabs.map((tab) => {
          const isActive = tab.id === activeId;
          const isEditing = editingId === tab.id;

          return (
            <div
              key={tab.id}
              className={`group relative flex items-center h-8 rounded-t-md border-x border-t text-xs transition-colors shrink-0 max-w-[200px] ${
                isActive
                  ? 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium -mb-px pb-px z-10'
                  : 'bg-slate-200/50 dark:bg-slate-800/50 border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-200/90 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-0 right-0 h-[2px] rounded-t-md bg-blue-600 dark:bg-blue-500"
                />
              )}

              {isEditing ? (
                <input
                  ref={inputRef}
                  type="text"
                  aria-label="Rename tab"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      commitRename();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      setEditingId(null);
                    }
                  }}
                  className="h-6 w-28 sm:w-36 mx-1.5 px-1.5 text-xs font-mono rounded border border-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleTabClick(tab)}
                  onDoubleClick={() => startRename(tab)}
                  title={`${tab.name} (double-tap / double-click to rename)`}
                  className="h-full pl-2.5 pr-1 flex items-center gap-1.5 min-w-0 cursor-pointer focus:outline-none"
                >
                  {tab.dirty && (
                    <span
                      aria-label="Unsaved changes"
                      className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                    />
                  )}
                  <span className="truncate font-mono text-[11px] sm:text-xs">{tab.name}</span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(tab.id);
                }}
                aria-label={`Close ${tab.name}`}
                title={`Close ${tab.name}`}
                className="h-5 w-5 mr-1 inline-flex items-center justify-center rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onAdd}
        aria-label={addButtonLabel}
        title={addButtonLabel}
        className="h-7 w-7 mb-0.5 inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};
