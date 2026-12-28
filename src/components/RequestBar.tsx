import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  Send,
  SlidersHorizontal,
  Square,
  Terminal,
  X,
} from 'lucide-react';
import {
  HTTP_METHODS,
  HttpMethod,
  HttpRequestConfig,
  HttpResponseResult,
  buildCurlCommand,
  countActiveHeaders,
  executeHttpRequest,
  formatByteSize,
} from '../utils/httpRequest';
import { HeadersModal } from './HeadersModal';

interface RequestBarProps {
  sessionName: string;
  config: HttpRequestConfig;
  bodyContent: string;
  /** Shown only in Compare tabs so users can choose Original or Modified body */
  compareMode?: boolean;
  response: HttpResponseResult | null;
  onConfigChange: (next: HttpRequestConfig) => void;
  onResponseChange: (next: HttpResponseResult | null) => void;
  onLoadResponseIntoEditor?: (jsonText: string) => void;
  loadResponseLabel?: string;
}

function getMethodColorClass(method: HttpMethod): string {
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

function getStatusClass(status: number, ok: boolean): string {
  if (status === 0) return 'text-red-700 dark:text-red-400';
  if (ok || (status >= 200 && status < 300)) return 'text-emerald-700 dark:text-emerald-400';
  if (status >= 300 && status < 400) return 'text-sky-700 dark:text-sky-400';
  if (status >= 400 && status < 500) return 'text-amber-700 dark:text-amber-400';
  return 'text-rose-700 dark:text-rose-400';
}

export const RequestBar: React.FC<RequestBarProps> = ({
  sessionName,
  config,
  bodyContent,
  compareMode = false,
  response,
  onConfigChange,
  onResponseChange,
  onLoadResponseIntoEditor,
  loadResponseLabel = 'Load to editor',
}) => {
  const [headersOpen, setHeadersOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [responseCollapsed, setResponseCollapsed] = useState(false);
  const [copiedResp, setCopiedResp] = useState(false);
  const [copiedCurl, setCopiedCurl] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const activeHeaderCount = countActiveHeaders(config.headers);
  const useProxy = Boolean(config.useProxy);

  const handleSend = async (overrideConfig?: HttpRequestConfig) => {
    if (isSending) {
      abortRef.current?.abort();
      return;
    }

    const activeConfig = overrideConfig ?? config;
    const controller = new AbortController();
    abortRef.current = controller;
    setIsSending(true);
    setResponseCollapsed(false);

    try {
      const result = await executeHttpRequest(activeConfig, bodyContent, {
        signal: controller.signal,
      });
      onResponseChange(result);
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      setIsSending(false);
    }
  };

  const handleToggleProxy = () => {
    onConfigChange({ ...config, useProxy: !useProxy });
  };

  const handleRetryViaProxy = () => {
    const nextConfig: HttpRequestConfig = { ...config, useProxy: true };
    onConfigChange(nextConfig);
    void handleSend(nextConfig);
  };

  const handleCopyCurl = async () => {
    const built = buildCurlCommand(config, bodyContent);
    if (!built.ok) {
      setResponseCollapsed(false);
      onResponseChange({
        ok: false,
        status: 0,
        statusText: 'Invalid URL',
        durationMs: 0,
        sizeBytes: 0,
        bodyText: '',
        isJson: false,
        headers: {},
        error: built.error,
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(built.command);
      setCopiedCurl(true);
      setTimeout(() => setCopiedCurl(false), 1800);
    } catch {
      // Fallback: show generated cURL command in response drawer so user can copy manually
      setResponseCollapsed(false);
      onResponseChange({
        ok: true,
        status: 0,
        statusText: 'cURL Command',
        durationMs: 0,
        sizeBytes: new TextEncoder().encode(built.command).byteLength,
        bodyText: built.command,
        isJson: false,
        headers: {},
      });
    }
  };

  const handleCopyResponse = async () => {
    if (!response?.bodyText) return;
    try {
      await navigator.clipboard.writeText(response.bodyText);
      setCopiedResp(true);
      setTimeout(() => setCopiedResp(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="shrink-0 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
      {/* Single Insomnia-style HTTP request row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        aria-label="HTTP request bar"
        className="px-2.5 sm:px-4 py-1.5 flex flex-wrap sm:flex-nowrap items-center gap-1.5"
      >
        <select
          aria-label="HTTP method"
          value={config.method}
          onChange={(e) =>
            onConfigChange({ ...config, method: e.target.value as HttpMethod })
          }
          className={`h-8 px-2 text-xs font-mono font-semibold rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-blue-500 cursor-pointer shrink-0 ${getMethodColorClass(
            config.method,
          )}`}
        >
          {HTTP_METHODS.map((m) => (
            <option key={m} value={m} className="text-slate-900 dark:text-slate-100">
              {m}
            </option>
          ))}
        </select>

        {compareMode && (
          <select
            aria-label="JSON body source"
            title="Choose which Compare pane JSON is sent as the request body"
            value={config.bodyTarget ?? 'right'}
            onChange={(e) =>
              onConfigChange({
                ...config,
                bodyTarget: e.target.value === 'left' ? 'left' : 'right',
              })
            }
            className="h-8 px-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-500 cursor-pointer shrink-0"
          >
            <option value="right">Modified</option>
            <option value="left">Original</option>
          </select>
        )}

        <input
          type="text"
          value={config.url}
          onChange={(e) => onConfigChange({ ...config, url: e.target.value })}
          placeholder="http://localhost:8080/api"
          aria-label="Target request URL"
          spellCheck={false}
          className="h-8 flex-1 min-w-[140px] px-2.5 text-xs font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
        />

        <div className="flex items-center gap-1.5 shrink-0 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={handleToggleProxy}
            aria-pressed={useProxy}
            aria-label={useProxy ? 'Via proxy enabled (click to send directly)' : 'Send via server proxy to avoid CORS'}
            title={
              useProxy
                ? 'Proxy ON: requests go through /api/proxy (avoids CORS)'
                : 'Proxy OFF: click to send through /api/proxy and avoid CORS'
            }
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              useProxy
                ? 'border-blue-500/70 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Proxy</span>
          </button>

          <button
            type="button"
            onClick={handleCopyCurl}
            aria-label="Copy request as cURL command"
            title="Copy as cURL command (run from your PC terminal with no CORS)"
            className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedCurl ? (
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            ) : (
              <Terminal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
            )}
            <span>{copiedCurl ? 'Copied' : 'cURL'}</span>
          </button>

          <button
            type="button"
            onClick={() => setHeadersOpen(true)}
            aria-label={`Edit HTTP headers (${activeHeaderCount} active)`}
            title="Edit custom HTTP headers"
            className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>Headers</span>
            <span className="font-mono text-[11px] tabular-nums text-blue-600 dark:text-blue-400">
              {activeHeaderCount}
            </span>
          </button>

          <button
            type="submit"
            aria-label={isSending ? 'Cancel HTTP request' : 'Send HTTP request'}
            className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isSending
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isSending ? (
              <>
                <Square className="w-3 h-3 fill-current" aria-hidden="true" />
                <span>Cancel</span>
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Send</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Collapsible HTTP response drawer */}
      {(isSending || response) && (
        <div
          data-testid="http-response-panel"
          className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70"
        >
          <div className="min-h-8 px-3 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-mono tabular-nums min-w-0">
              {isSending ? (
                <span className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-sans">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Sending request…</span>
                </span>
              ) : response ? (
                <>
                  <span className={`font-semibold whitespace-nowrap ${getStatusClass(response.status, response.ok)}`}>
                    {response.status > 0
                      ? `${response.status} ${response.statusText}`
                      : response.statusText}
                  </span>
                  {response.viaProxy && (
                    <>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-blue-600 dark:text-blue-400 whitespace-nowrap font-sans font-medium">
                        via proxy
                      </span>
                    </>
                  )}
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    {response.durationMs} ms
                  </span>
                  {response.status > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {formatByteSize(response.sizeBytes)}
                      </span>
                    </>
                  )}
                </>
              ) : null}
            </div>

            {!isSending && response && (
              <div className="flex items-center gap-1.5 shrink-0">
                {response.isJson && response.bodyText && onLoadResponseIntoEditor && (
                  <button
                    type="button"
                    onClick={() => onLoadResponseIntoEditor(response.bodyText)}
                    className="h-6 px-2 rounded text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-100/70 dark:hover:bg-blue-950/60 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {loadResponseLabel}
                  </button>
                )}

                {response.bodyText && (
                  <button
                    type="button"
                    onClick={handleCopyResponse}
                    aria-label="Copy response body"
                    className="h-6 px-2 inline-flex items-center gap-1 rounded text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {copiedResp ? (
                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedResp ? 'Copied' : 'Copy'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setResponseCollapsed((prev) => !prev)}
                  aria-label={responseCollapsed ? 'Expand response' : 'Collapse response'}
                  className="h-6 w-6 inline-flex items-center justify-center rounded text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {responseCollapsed ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronUp className="w-3.5 h-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onResponseChange(null)}
                  aria-label="Close response panel"
                  className="h-6 w-6 inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {!isSending && response && !responseCollapsed && (
            <div className="px-3 sm:px-4 pb-2.5">
              {response.error ? (
                <div className="flex items-start gap-2 p-2.5 rounded-md bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-800 dark:text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="space-y-1">
                      <p className="font-medium break-words">{response.error}</p>
                      {response.errorHint && (
                        <p className="text-[11px] text-red-700/90 dark:text-red-300/90 leading-relaxed">
                          {response.errorHint}
                        </p>
                      )}
                    </div>
                    {response.status === 0 &&
                      response.statusText === 'Network Error' &&
                      !response.viaProxy && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={handleRetryViaProxy}
                            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded text-[11px] font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
                          >
                            <ArrowRightLeft className="w-3 h-3" aria-hidden="true" />
                            <span>Retry via Proxy</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCopyCurl}
                            className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded text-[11px] font-medium border border-red-200 dark:border-red-800 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                          >
                            <Terminal className="w-3 h-3" aria-hidden="true" />
                            <span>{copiedCurl ? 'Copied cURL' : 'Copy cURL'}</span>
                          </button>
                        </div>
                      )}
                  </div>
                </div>
              ) : (
                <pre className="max-h-44 overflow-auto p-2.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-[11px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                  {response.bodyText || '(Empty response body)'}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      <HeadersModal
        open={headersOpen}
        sessionName={sessionName}
        headers={config.headers}
        onChange={(headers) => onConfigChange({ ...config, headers })}
        onClose={() => setHeadersOpen(false)}
      />
    </div>
  );
};
