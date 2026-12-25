import React, { useEffect } from 'react';
import { Plus, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import {
  HttpHeader,
  countActiveHeaders,
  createDefaultHeaders,
  createHeaderId,
} from '../utils/httpRequest';

interface HeadersModalProps {
  open: boolean;
  sessionName: string;
  headers: HttpHeader[];
  onChange: (nextHeaders: HttpHeader[]) => void;
  onClose: () => void;
}

const COMMON_HEADER_KEYS = [
  'Content-Type',
  'Authorization',
  'Accept',
  'X-API-Key',
  'X-Request-Id',
  'X-Client-Version',
  'Cache-Control',
  'User-Agent',
];

export const HeadersModal: React.FC<HeadersModalProps> = ({
  open,
  sessionName,
  headers,
  onChange,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeCount = countActiveHeaders(headers);

  const handleUpdate = (id: string, patch: Partial<HttpHeader>) => {
    onChange(headers.map((h) => (h.id === id ? { ...h, ...patch } : h)));
  };

  const handleAdd = () => {
    onChange([...headers, { id: createHeaderId(), key: '', value: '', enabled: true }]);
  };

  const handleRemove = (id: string) => {
    onChange(headers.filter((h) => h.id !== id));
  };

  const handleReset = () => {
    onChange(createDefaultHeaders());
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="headers-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-4 sm:px-5 py-3.5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="headers-modal-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                HTTP Request Headers
              </h2>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                {sessionName} · {activeCount} active
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close headers editor"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <datalist id="common-http-header-keys">
          {COMMON_HEADER_KEYS.map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>

        <div className="px-4 sm:px-5 py-4 overflow-y-auto space-y-2.5 flex-1">
          {headers.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
              No custom headers configured for this tab.
            </div>
          ) : (
            <div className="space-y-2">
              <div className="hidden sm:grid sm:grid-cols-[24px_1fr_1fr_32px] gap-2 px-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span aria-hidden="true" />
                <span>Header name</span>
                <span>Value</span>
                <span aria-hidden="true" />
              </div>

              {headers.map((header) => (
                <div
                  key={header.id}
                  className="grid grid-cols-[24px_1fr_32px] sm:grid-cols-[24px_1fr_1fr_32px] items-center gap-2"
                >
                  <input
                    type="checkbox"
                    checked={header.enabled}
                    onChange={(e) => handleUpdate(header.id, { enabled: e.target.checked })}
                    aria-label={`Enable header ${header.key || 'untitled'}`}
                    className="h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />

                  <input
                    type="text"
                    list="common-http-header-keys"
                    value={header.key}
                    onChange={(e) => handleUpdate(header.id, { key: e.target.value })}
                    placeholder="Header name (e.g. Authorization)"
                    aria-label="Header name"
                    className={`h-8 px-2.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 ${
                      !header.enabled ? 'opacity-50' : ''
                    }`}
                  />

                  <input
                    type="text"
                    value={header.value}
                    onChange={(e) => handleUpdate(header.id, { value: e.target.value })}
                    placeholder="Value (e.g. Bearer token)"
                    aria-label="Header value"
                    className={`col-start-2 sm:col-start-auto h-8 px-2.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 ${
                      !header.enabled ? 'opacity-50' : ''
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => handleRemove(header.id)}
                    aria-label={`Delete header ${header.key || 'untitled'}`}
                    title="Delete header"
                    className="row-start-1 col-start-3 sm:row-start-auto sm:col-start-auto h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleAdd}
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 hover:bg-blue-100 dark:hover:bg-blue-950/70 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add header</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset defaults</span>
            </button>
          </div>

          <p className="pt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Headers are saved per tab in your browser. Standard forbidden browser headers (such as Host or Origin) are controlled by the browser itself.
          </p>
        </div>

        <div className="px-4 sm:px-5 py-3 flex justify-end border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-4 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
