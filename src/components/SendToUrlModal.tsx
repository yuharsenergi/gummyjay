import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Copy, Link2, X } from 'lucide-react';
import {
  MAX_RECOMMENDED_URL_LENGTH,
  SharePayload,
  buildShareUrl,
  encodeSharePayload,
} from '../utils/urlShare';

interface SendToUrlModalProps {
  open: boolean;
  payload: SharePayload | null;
  onClose: () => void;
}

export const SendToUrlModal: React.FC<SendToUrlModalProps> = ({ open, payload, onClose }) => {
  const [minify, setMinify] = useState(true);
  const [shareUrl, setShareUrl] = useState('');
  const [compressed, setCompressed] = useState(false);
  const [urlLength, setUrlLength] = useState(0);
  const [copied, setCopied] = useState(false);
  const [encodingError, setEncodingError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !payload) return;
    let cancelled = false;
    setEncodingError(null);
    setCopied(false);

    encodeSharePayload(payload, minify)
      .then((res) => {
        if (cancelled) return;
        const fullUrl = buildShareUrl(window.location.href, res.hash);
        setShareUrl(fullUrl);
        setCompressed(res.compressed);
        setUrlLength(fullUrl.length);
      })
      .catch(() => {
        if (cancelled) return;
        setEncodingError('Could not encode this JSON into a URL.');
      });

    return () => {
      cancelled = true;
    };
  }, [open, payload, minify]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !payload) return null;

  const isTooLong = urlLength > MAX_RECOMMENDED_URL_LENGTH;

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.getElementById('share-url-input') as HTMLInputElement | null;
      input?.select();
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="send-url-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Link2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            <h2 id="send-url-title" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Send to URL
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Send to URL dialog"
            className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {payload.mode === 'compare'
              ? 'Both Original and Modified JSON are encoded directly inside the link below so anyone who opens it sees the exact same comparison.'
              : 'Your JSON is compressed directly inside the link fragment (#data=...). Browsers do not send the # fragment to the server, so this works on read-only staging deployments without any database.'}
          </p>

          {payload.mode === 'single' && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={minify}
                onChange={(e) => setMinify(e.target.checked)}
                className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
              />
              <span>Minify JSON to make the URL shorter</span>
            </label>
          )}

          {encodingError ? (
            <p role="alert" className="text-xs text-red-700 dark:text-red-400">
              {encodingError}
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-stretch gap-2">
                <input
                  id="share-url-input"
                  type="text"
                  readOnly
                  aria-label="Shareable URL"
                  value={shareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 min-w-0 h-9 px-3 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy URL</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <span>{urlLength.toLocaleString()} chars</span>
                <span aria-hidden="true">·</span>
                <span>{compressed ? 'Deflate compressed' : 'Base64URL encoded'}</span>
                <span aria-hidden="true">·</span>
                <span>No server upload</span>
              </div>
            </div>
          )}

          {isTooLong && (
            <div className="flex items-start gap-2 p-2.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                This link is quite long and may be truncated by some chat apps or browsers. For large JSON files, download it with <strong>Save to disk</strong> instead.
              </span>
            </div>
          )}
        </div>

        <div className="px-5 py-3 flex justify-end border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
