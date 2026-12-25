export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export const HTTP_METHODS: HttpMethod[] = ['POST', 'PUT', 'PATCH', 'DELETE', 'GET'];

export interface HttpHeader {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface HttpRequestConfig {
  method: HttpMethod;
  url: string;
  headers: HttpHeader[];
  /** Used in Compare tabs to select which JSON pane is sent as body */
  bodyTarget?: 'left' | 'right';
}

export interface HttpResponseResult {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  sizeBytes: number;
  bodyText: string;
  isJson: boolean;
  headers: Record<string, string>;
  error?: string;
  errorHint?: string;
}

export function createHeaderId(): string {
  return `hdr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultHeaders(): HttpHeader[] {
  return [
    {
      id: 'hdr-default-content-type',
      key: 'Content-Type',
      value: 'application/json',
      enabled: true,
    },
  ];
}

export function createDefaultHttpConfig(bodyTarget?: 'left' | 'right'): HttpRequestConfig {
  const base: HttpRequestConfig = {
    method: 'POST',
    url: 'http://',
    headers: createDefaultHeaders(),
  };
  if (bodyTarget) {
    base.bodyTarget = bodyTarget;
  }
  return base;
}

export function methodSupportsBody(method: HttpMethod): boolean {
  return method !== 'GET';
}

export function normalizeRequestUrl(
  raw: string,
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'http://' || trimmed === 'https://') {
    return { ok: false, error: 'Enter a target URL (e.g. http://localhost:8080/api).' };
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed);
  const candidate = hasScheme ? trimmed : `http://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { ok: false, error: 'Only http:// and https:// URLs are supported.' };
    }
    if (!parsed.hostname) {
      return { ok: false, error: 'URL is missing a hostname.' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }
}

export function buildHeadersObject(headers: HttpHeader[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const h of headers) {
    if (!h.enabled) continue;
    const key = h.key.trim();
    if (!key) continue;
    result[key] = h.value;
  }
  return result;
}

export function countActiveHeaders(headers: HttpHeader[]): number {
  return headers.filter((h) => h.enabled && h.key.trim().length > 0).length;
}

export function formatResponseBody(rawText: string): { bodyText: string; isJson: boolean } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { bodyText: '', isJson: false };
  }
  try {
    const parsed = JSON.parse(trimmed);
    return {
      bodyText: JSON.stringify(parsed, null, 2),
      isJson: true,
    };
  } catch {
    return { bodyText: rawText, isJson: false };
  }
}

export function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function executeHttpRequest(
  config: HttpRequestConfig,
  bodyContent: string,
  options?: {
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
    pageProtocol?: string;
  },
): Promise<HttpResponseResult> {
  const normalized = normalizeRequestUrl(config.url);
  if (!normalized.ok) {
    return {
      ok: false,
      status: 0,
      statusText: 'Invalid URL',
      durationMs: 0,
      sizeBytes: 0,
      bodyText: '',
      isJson: false,
      headers: {},
      error: normalized.error,
    };
  }

  const fetchFn = options?.fetchImpl ?? fetch;
  const pageProtocol =
    options?.pageProtocol ?? (typeof window !== 'undefined' ? window.location.protocol : 'http:');

  const requestHeaders = buildHeadersObject(config.headers);
  const init: RequestInit = {
    method: config.method,
    headers: requestHeaders,
    signal: options?.signal,
  };

  if (methodSupportsBody(config.method) && bodyContent.length > 0) {
    init.body = bodyContent;
  }

  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  try {
    const response = await fetchFn(normalized.url, init);
    const rawText = await response.text();
    const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const { bodyText, isJson } = formatResponseBody(rawText);
    const sizeBytes = new TextEncoder().encode(rawText).byteLength;

    const respHeaders: Record<string, string> = {};
    response.headers.forEach((value, key) => {
      respHeaders[key] = value;
    });

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText || (response.ok ? 'OK' : 'Error'),
      durationMs: Math.max(1, Math.round(endedAt - startedAt)),
      sizeBytes,
      bodyText,
      isJson,
      headers: respHeaders,
    };
  } catch (err) {
    const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const durationMs = Math.max(1, Math.round(endedAt - startedAt));
    const isAbort = err instanceof DOMException && err.name === 'AbortError';

    if (isAbort) {
      return {
        ok: false,
        status: 0,
        statusText: 'Cancelled',
        durationMs,
        sizeBytes: 0,
        bodyText: '',
        isJson: false,
        headers: {},
        error: 'Request was cancelled.',
      };
    }

    const targetIsHttp = normalized.url.startsWith('http://');
    const isMixedContent = pageProtocol === 'https:' && targetIsHttp;

    const errorHint = isMixedContent
      ? 'This page is served over HTTPS, so browsers block plain HTTP requests (mixed content). Use https:// or run the editor locally on http://.'
      : 'Check that the server is running, reachable, and allows browser CORS requests for this origin and custom headers.';

    return {
      ok: false,
      status: 0,
      statusText: 'Network Error',
      durationMs,
      sizeBytes: 0,
      bodyText: '',
      isJson: false,
      headers: {},
      error: err instanceof Error ? err.message : 'Failed to fetch target URL.',
      errorHint,
    };
  }
}
