import React, { useEffect, useState } from 'react';
import { Braces, Github, History, MessageSquare, ShieldCheck, X } from 'lucide-react';
import { ABOUT_INFO } from '../constants/about';

type ActivePanel = 'license' | 'notes' | 'faq' | null;

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);

  useEffect(() => {
    if (!open) {
      setActivePanel(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const togglePanel = (panel: Exclude<ActivePanel, null>) => {
    setActivePanel((prev) => (prev === panel ? null : panel));
  };

  const actionButtonClass = (active: boolean) =>
    `h-11 px-4 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? 'border-blue-500/70 bg-blue-50/70 dark:bg-blue-950/35 text-blue-700 dark:text-blue-300'
        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
          <h2
            id="about-modal-title"
            className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            About {ABOUT_INFO.appName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About dialog"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-7 py-6 space-y-5">
          {/* App Identity */}
          <div className="text-center space-y-2.5">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-slate-950 dark:bg-slate-100 flex items-center justify-center shadow-sm">
              <Braces className="w-8 h-8 text-white dark:text-slate-950" aria-hidden="true" />
            </div>
            <div className="space-y-0.5">
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {ABOUT_INFO.appName}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Version {ABOUT_INFO.version} · {ABOUT_INFO.editionLabel}
              </p>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
              {ABOUT_INFO.tagline}
            </p>
          </div>

          {/* 2x2 Action Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={ABOUT_INFO.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={actionButtonClass(false)}
            >
              <Github className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>GitHub Repository</span>
            </a>

            <button
              type="button"
              onClick={() => togglePanel('license')}
              aria-expanded={activePanel === 'license'}
              className={actionButtonClass(activePanel === 'license')}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{ABOUT_INFO.licenseName}</span>
            </button>

            <button
              type="button"
              onClick={() => togglePanel('notes')}
              aria-expanded={activePanel === 'notes'}
              className={actionButtonClass(activePanel === 'notes')}
            >
              <History className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{activePanel === 'notes' ? 'Hide Release Notes' : 'Show Release Notes'}</span>
            </button>

            <button
              type="button"
              onClick={() => togglePanel('faq')}
              aria-expanded={activePanel === 'faq'}
              className={actionButtonClass(activePanel === 'faq')}
            >
              <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>FAQ</span>
            </button>
          </div>

          {/* Expandable inline section */}
          {activePanel === 'notes' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3 text-xs text-slate-700 dark:text-slate-300">
              {ABOUT_INFO.releaseNotes.map((entry) => (
                <div key={entry.version} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      v{entry.version}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {entry.date}
                    </span>
                  </div>
                  <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                    {entry.highlights.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {activePanel === 'faq' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3 text-xs">
              {ABOUT_INFO.faq.map((item) => (
                <div key={item.question} className="space-y-1">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {item.question}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.answer}
                  </p>
                </div>
              ))}
            </div>
          )}

          {activePanel === 'license' && (
            <pre className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 text-[11px] font-mono leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-words">
              {ABOUT_INFO.licenseText}
            </pre>
          )}

          {/* Developer credit */}
          <p className="text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 pt-1">
            Developed and maintained by{' '}
            <a
              href={ABOUT_INFO.developerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              {ABOUT_INFO.developerName}
            </a>
            .
          </p>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 flex items-center justify-center border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-lg text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
