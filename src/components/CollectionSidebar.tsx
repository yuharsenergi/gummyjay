import React, { useMemo, useRef, useState } from 'react';
import {
  FileJson,
  FolderOutput,
  GitCompare,
  History,
  PanelLeftClose,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { CodeSession, CompareSession } from '../utils/sessions';
import { HttpMethod } from '../utils/httpRequest';
import { JsonSample } from '../data/samples';

interface CollectionSidebarProps {
  open: boolean;
  isCompareView: boolean;
  codeSessions: CodeSession[];
  activeCodeId: string;
  compareSessions: CompareSession[];
  activeCompareId: string;
  samples: JsonSample[];
  lastCachedAt: number | null;
  hasBackupSnapshot: boolean;
  importNotice: { ok: boolean; text: string } | null;
  onClose: () => void;
  onSelectCodeSession: (id: string) => void;
  onAddCodeSession: () => void;
  onDeleteCodeSession: (id: string) => void;
  onSelectCompareSession: (id: string) => void;
  onAddCompareSession: () => void;
  onDeleteCompareSession: (id: string) => void;
  onOpenSample: (sampleId: string) => void;
  onImportCollectionFile: (file: File) => void;
  onOpenExportModal: () => void;
  onRestoreBackup: () => void;
}

function getMethodBadgeTextClass(method: HttpMethod): string {
  switch (method) {
    case 'POST':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'PUT':
      return 'text-amber-700 dark:text-amber-400';
    case 'PATCH':
      return 'text-violet-700 dark:text-violet-400';
    case 'DELETE':
      return 'text-rose-700 dark:text-rose-400';
    case 'GET':
      return 'text-sky-700 dark:text-sky-400';
  }
}

function getShortMethod(method: HttpMethod): string {
  if (method === 'DELETE') return 'DEL';
  if (method === 'PATCH') return 'PTCH';
  return method;
}

function formatCacheTime(ts: number | null): string {
  if (!ts) return 'Ready';
  try {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return 'Saved';
  }
}

export const CollectionSidebar: React.FC<CollectionSidebarProps> = ({
  open,
  isCompareView,
  codeSessions,
  activeCodeId,
  compareSessions,
  activeCompareId,
  samples,
  lastCachedAt,
  hasBackupSnapshot,
  importNotice,
  onClose,
  onSelectCodeSession,
  onAddCodeSession,
  onDeleteCodeSession,
  onSelectCompareSession,
  onAddCompareSession,
  onDeleteCompareSession,
  onOpenSample,
  onImportCollectionFile,
  onOpenExportModal,
  onRestoreBackup,
}) => {
  const [filter, setFilter] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const normalizedFilter = filter.trim().toLowerCase();

  const filteredCode = useMemo(
    () =>
      normalizedFilter
        ? codeSessions.filter(
            (s) =>
              s.name.toLowerCase().includes(normalizedFilter) ||
              s.http.url.toLowerCase().includes(normalizedFilter),
          )
        : codeSessions,
    [codeSessions, normalizedFilter],
  );

  const filteredCompare = useMemo(
    () =>
      normalizedFilter
        ? compareSessions.filter(
            (s) =>
              s.name.toLowerCase().includes(normalizedFilter) ||
              s.leftName.toLowerCase().includes(normalizedFilter) ||
              s.rightName.toLowerCase().includes(normalizedFilter),
          )
        : compareSessions,
    [compareSessions, normalizedFilter],
  );

  const filteredSamples = useMemo(
    () =>
      normalizedFilter
        ? samples.filter(
            (s) =>
              s.label.toLowerCase().includes(normalizedFilter) ||
              s.filename.toLowerCase().includes(normalizedFilter),
          )
        : samples,
    [samples, normalizedFilter],
  );

  if (!open) return null;

  const sidebarContent = (
    <aside
      aria-label="JSON collections sidebar"
      className="w-64 md:w-60 h-full flex flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0 select-none"
    >
      {/* Sidebar header */}
      <div className="h-9 px-3 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Collections
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse collections sidebar"
          title="Collapse sidebar"
          className="h-6 w-6 inline-flex items-center justify-center rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <PanelLeftClose className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Filter input */}
      <div className="px-2.5 py-2 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
        <label className="relative flex items-center">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter sessions..."
            aria-label="Filter collection sessions"
            className="w-full h-7 pl-7 pr-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />
        </label>
      </div>

      {/* Scrollable session lists */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-4">
        {/* Code + Tree JSON Sessions */}
        <section aria-label="JSON files">
          <div className="px-1.5 mb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              JSON Files ({filteredCode.length})
            </span>
            <button
              type="button"
              onClick={onAddCodeSession}
              aria-label="Add JSON session from sidebar"
              title="New JSON tab"
              className="h-5 w-5 inline-flex items-center justify-center rounded text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {filteredCode.length === 0 ? (
            <p className="px-2 py-1.5 text-[11px] text-slate-400">No matching files</p>
          ) : (
            <ul className="space-y-0.5">
              {filteredCode.map((session) => {
                const isActive = !isCompareView && session.id === activeCodeId;
                const isDirty = session.content !== session.savedContent;

                return (
                  <li key={session.id} className="group flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onSelectCodeSession(session.id)}
                      className={`flex-1 min-w-0 h-8 px-2 rounded-md flex items-center gap-2 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 font-medium'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <span
                        className={`w-8 text-[9px] font-mono font-bold tracking-tight shrink-0 ${getMethodBadgeTextClass(
                          session.http.method,
                        )}`}
                      >
                        {getShortMethod(session.http.method)}
                      </span>
                      <span className="truncate font-mono text-[11px] flex-1">{session.name}</span>
                      {isDirty && (
                        <span
                          aria-label="Unsaved"
                          className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCodeSession(session.id)}
                      aria-label={`Remove ${session.name}`}
                      title={`Close ${session.name}`}
                      className="h-6 w-6 inline-flex items-center justify-center rounded text-slate-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-all shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Compare Sessions */}
        <section aria-label="Compare sessions">
          <div className="px-1.5 mb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Compare ({filteredCompare.length})
            </span>
            <button
              type="button"
              onClick={onAddCompareSession}
              aria-label="Add compare session from sidebar"
              title="New compare tab"
              className="h-5 w-5 inline-flex items-center justify-center rounded text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {filteredCompare.length === 0 ? (
            <p className="px-2 py-1.5 text-[11px] text-slate-400">No matching compares</p>
          ) : (
            <ul className="space-y-0.5">
              {filteredCompare.map((session) => {
                const isActive = isCompareView && session.id === activeCompareId;
                const isDirty =
                  session.leftContent !== session.leftSaved ||
                  session.rightContent !== session.rightSaved;

                return (
                  <li key={session.id} className="group flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onSelectCompareSession(session.id)}
                      className={`flex-1 min-w-0 h-8 px-2 rounded-md flex items-center gap-2 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 font-medium'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <GitCompare
                        className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate font-mono text-[11px] flex-1">{session.name}</span>
                      {isDirty && (
                        <span
                          aria-label="Unsaved"
                          className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCompareSession(session.id)}
                      aria-label={`Remove ${session.name}`}
                      title={`Close ${session.name}`}
                      className="h-6 w-6 inline-flex items-center justify-center rounded text-slate-400 opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-all shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Built-in JSON Samples */}
        <section aria-label="Sample JSON templates">
          <div className="px-1.5 mb-1 flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Samples ({filteredSamples.length})
            </span>
          </div>

          {filteredSamples.length === 0 ? (
            <p className="px-2 py-1.5 text-[11px] text-slate-400">No matching samples</p>
          ) : (
            <ul className="space-y-0.5">
              {filteredSamples.map((sample) => (
                <li key={sample.id}>
                  <button
                    type="button"
                    onClick={() => onOpenSample(sample.id)}
                    title={`Open ${sample.filename} in a new tab`}
                    className="w-full h-8 px-2 rounded-md flex items-center gap-2 text-left text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                  >
                    <FileJson
                      className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate text-[11px] flex-1">{sample.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom collection actions + browser cache status */}
      <div className="p-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0 bg-white/60 dark:bg-slate-950/40">
        {importNotice && (
          <p
            role="status"
            className={`text-[11px] leading-snug ${
              importNotice.ok
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-red-700 dark:text-red-400'
            }`}
          >
            {importNotice.text}
          </p>
        )}

        <input
          ref={importInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Import collection JSON file"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportCollectionFile(file);
              e.target.value = '';
            }
          }}
        />

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title="Import Postman v2.1, Insomnia v4, or Workbench collection"
            className="h-8 px-2 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import</span>
          </button>

          <button
            type="button"
            onClick={onOpenExportModal}
            title="Export collection as Postman, Insomnia, or Workbench JSON"
            className="h-8 px-2 inline-flex items-center justify-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <FolderOutput className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>Export</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-slate-500 dark:text-slate-400 pt-0.5">
          <span className="truncate">Cached · {formatCacheTime(lastCachedAt)}</span>
          {hasBackupSnapshot && (
            <button
              type="button"
              onClick={onRestoreBackup}
              aria-label="Restore previous cached session"
              title="Restore last backup before tab close"
              className="inline-flex items-center gap-1 font-sans text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
            >
              <History className="w-3 h-3" aria-hidden="true" />
              <span>Restore</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop inline collapsible rail */}
      <div className="hidden md:flex h-full min-h-0 shrink-0">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      <div className="md:hidden fixed inset-0 z-40 flex">
        <div
          className="fixed inset-0 bg-slate-950/45 backdrop-blur-[1px]"
          onClick={onClose}
          aria-hidden="true"
        />
        <div className="relative z-10 h-full shadow-xl">{sidebarContent}</div>
      </div>
    </>
  );
};
