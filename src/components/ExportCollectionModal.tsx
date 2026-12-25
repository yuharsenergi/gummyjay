import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, FolderOutput, X } from 'lucide-react';
import {
  CollectionExportFormat,
  buildCollectionExport,
  getExportCollectionFilename,
} from '../utils/collectionExport';
import { CodeSession, CompareSession } from '../utils/sessions';

interface ExportCollectionModalProps {
  open: boolean;
  codeSessions: CodeSession[];
  compareSessions: CompareSession[];
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{
  id: CollectionExportFormat;
  label: string;
  description: string;
}> = [
  {
    id: 'postman-v2.1',
    label: 'Postman Collection v2.1',
    description: 'Import directly into Postman (method, URL, headers, raw JSON body).',
  },
  {
    id: 'insomnia-v4',
    label: 'Insomnia Export v4',
    description: 'Import directly into Insomnia workspace folders and requests.',
  },
  {
    id: 'workbench',
    label: 'JSON Workbench Backup',
    description: 'Full lossless backup of all tabs, compare panes, and headers.',
  },
];

export const ExportCollectionModal: React.FC<ExportCollectionModalProps> = ({
  open,
  codeSessions,
  compareSessions,
  onClose,
}) => {
  const [collectionName, setCollectionName] = useState('JSON Workbench Collection');
  const [format, setFormat] = useState<CollectionExportFormat>('postman-v2.1');
  const [includeCompare, setIncludeCompare] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const exportedJson = useMemo(() => {
    if (!open) return '';
    return buildCollectionExport({
      collectionName,
      format,
      includeCompare,
      codeSessions,
      compareSessions,
    });
  }, [open, collectionName, format, includeCompare, codeSessions, compareSessions]);

  const outputFilename = getExportCollectionFilename(collectionName, format);

  if (!open) return null;

  const handleDownload = () => {
    const blob = new Blob([exportedJson], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = outputFilename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-collection-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOutput className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <h2 id="export-collection-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Export Collection
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export collection dialog"
            className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Collection name
            </span>
            <input
              type="text"
              value={collectionName}
              onChange={(e) => setCollectionName(e.target.value)}
              placeholder="JSON Workbench Collection"
              className="w-full h-9 px-3 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
          </label>

          <fieldset className="space-y-2">
            <legend className="text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Export format
            </legend>
            {FORMAT_OPTIONS.map((opt) => {
              const selected = format === opt.id;
              return (
                <label
                  key={opt.id}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border transition-colors cursor-pointer ${
                    selected
                      ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/35'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="collection-format"
                    checked={selected}
                    onChange={() => setFormat(opt.id)}
                    className="mt-0.5 text-blue-600 focus:ring-blue-500"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {opt.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {opt.description}
                    </div>
                  </div>
                </label>
              );
            })}
          </fieldset>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeCompare}
              onChange={(e) => setIncludeCompare(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
            />
            <span>
              Include Compare sessions ({compareSessions.length})
            </span>
          </label>

          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>{codeSessions.length} JSON tabs</span>
            <span aria-hidden="true">·</span>
            <span>{includeCompare ? compareSessions.length : 0} compare tabs</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{outputFilename}</span>
          </div>
        </div>

        <div className="px-5 py-3 flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
          <button
            type="button"
            onClick={handleCopy}
            className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy JSON'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="h-8 px-3.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download .json</span>
          </button>
        </div>
      </div>
    </div>
  );
};
