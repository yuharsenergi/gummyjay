import dns from 'node:dns/promises';
import net from 'node:net';

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const MAX_REQUEST_BODY_BYTES = 5 * 1024 * 1024;
const MAX_RESPONSE_BODY_BYTES = 5 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 20_000;

const BLOCKED_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'content-length',
  'transfer-encoding',
  'keep-alive',
  'upgrade',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'origin',
  'referer',
]);

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata.internal',
  'metadata',
]);

function normalizeIpv4(ip) {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return null;
  }
  return parts;
}

export function isMetadataAddress(ip) {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase();
  if (net.isIPv4(clean)) {
    const p = normalizeIpv4(clean);
    if (!p) return true;
    // 169.254.0.0/16 (AWS/GCP/Azure link-local metadata)
    return p[0] === 169 && p[1] === 254;
  }
  if (net.isIPv6(clean)) {
    if (clean.startsWith('::ffff:')) {
      return isMetadataAddress(clean.slice(7));
    }
    return clean.startsWith('fe80:') || clean === 'fe80::';
  }
  return false;
}

export function isPrivateOrLoopbackAddress(ip) {
  const clean = ip.replace(/^\[|\]$/g, '').toLowerCase();
  if (net.isIPv4(clean)) {
    const p = normalizeIpv4(clean);
    if (!p) return true;
    const [a, b] = p;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8
    if (a === 169 && b === 254) return true; // 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean.startsWith('::ffff:')) {
      return isPrivateOrLoopbackAddress(clean.slice(7));
    }
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // ULA fc00::/7
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // link-local fe80::/10
    }
    return false;
  }
  return false;
}

function parseAllowedHosts(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
}

function isHostAllowlisted(hostname, allowedHosts) {
  if (allowedHosts.length === 0) return false;
  const lower = hostname.toLowerCase();
  return allowedHosts.some((entry) => {
    if (entry.startsWith('*.')) {
      const suffix = entry.slice(1); // ".example.com"
      return lower.endsWith(suffix) && lower.length > suffix.length;
    }
    return lower === entry;
  });
}

export async function validateProxyTarget(rawUrl, options = {}) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { ok: false, error: 'Target URL is required.' };
  }

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Invalid target URL.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// URLs are allowed.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname) {
    return { ok: false, error: 'URL is missing a hostname.' };
  }

  const allowedHosts = parseAllowedHosts(
    options.allowedHosts ?? process.env.PROXY_ALLOWED_HOSTS ?? '',
  );
  const allowPrivate =
    options.allowPrivate ??
    String(process.env.ALLOW_PRIVATE_PROXY_TARGETS || '').toLowerCase() === 'true';

  if (allowedHosts.length > 0 && !isHostAllowlisted(hostname, allowedHosts)) {
    return {
      ok: false,
      error: `Host "${hostname}" is not in PROXY_ALLOWED_HOSTS.`,
    };
  }

  // Always block cloud metadata hostnames and link-local metadata IPs
  if (
    hostname === 'metadata.google.internal' ||
    hostname === 'metadata.internal' ||
    hostname === 'metadata'
  ) {
    return { ok: false, error: 'Metadata addresses are blocked for security.' };
  }

  if (!allowPrivate && BLOCKED_HOSTNAMES.has(hostname)) {
    return {
      ok: false,
      error:
        'Loopback hostnames are blocked by default. Set ALLOW_PRIVATE_PROXY_TARGETS=true for internal staging APIs.',
    };
  }

  if (net.isIP(hostname)) {
    if (isMetadataAddress(hostname)) {
      return { ok: false, error: 'Link-local metadata addresses are blocked for security.' };
    }
    if (!allowPrivate && isPrivateOrLoopbackAddress(hostname)) {
      return {
        ok: false,
        error:
          'Private or loopback IP addresses are blocked by default. Set ALLOW_PRIVATE_PROXY_TARGETS=true for internal staging APIs.',
      };
    }
    return { ok: true, url: parsed.toString() };
  }

  // Resolve DNS records to guard against hostnames pointing to blocked IPs
  const lookupFn = options.lookupFn ?? dns.lookup;
  try {
    const records = await lookupFn(hostname, { all: true, verbatim: true });
    for (const rec of records) {
      if (isMetadataAddress(rec.address)) {
        return { ok: false, error: 'Target resolves to a blocked metadata address.' };
      }
      if (!allowPrivate && isPrivateOrLoopbackAddress(rec.address)) {
        return {
          ok: false,
          error:
            'Target resolves to a private or loopback IP. Set ALLOW_PRIVATE_PROXY_TARGETS=true for internal staging APIs.',
        };
      }
    }
  } catch {
    return { ok: false, error: `Could not resolve hostname "${hostname}".` };
  }

  return { ok: true, url: parsed.toString() };
}

function sanitizeHeaders(inputHeaders) {
  const result = {};
  if (!inputHeaders || typeof inputHeaders !== 'object' || Array.isArray(inputHeaders)) {
    return result;
  }
  for (const [rawKey, rawVal] of Object.entries(inputHeaders)) {
    const key = String(rawKey).trim();
    if (!key) continue;
    const lower = key.toLowerCase();
    if (BLOCKED_REQUEST_HEADERS.has(lower)) continue;
    if (/[\r\n]/.test(key)) continue;
    const value = String(rawVal ?? '').replace(/[\r\n]/g, '');
    result[key] = value;
  }
  return result;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(JSON.parse(text));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

async function readResponseTextLimited(response, maxBytes) {
  if (!response.body) {
    const text = await response.text();
    const bytes = Buffer.byteLength(text, 'utf8');
    if (bytes > maxBytes) {
      throw new Error('RESPONSE_TOO_LARGE');
    }
    return { text, sizeBytes: bytes };
  }

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('RESPONSE_TOO_LARGE');
    }
    chunks.push(Buffer.from(value));
  }

  return {
    text: Buffer.concat(chunks).toString('utf8'),
    sizeBytes: total,
  };
}

export async function handleProxyRequest(req, res, options = {}) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed. Use POST /api/proxy.' });
    return;
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendJson(res, 415, { ok: false, error: 'Content-Type must be application/json.' });
    return;
  }

  let payload;
  try {
    payload = await readJsonBody(req, MAX_REQUEST_BODY_BYTES);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 413, { ok: false, error: 'Request payload exceeds 5 MB limit.' });
    } else {
      sendJson(res, 400, { ok: false, error: 'Invalid JSON request body.' });
    }
    return;
  }

  const method = String(payload?.method || '').toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    sendJson(res, 400, { ok: false, error: `Unsupported HTTP method "${method}".` });
    return;
  }

  const validation = await validateProxyTarget(payload?.url, options);
  if (!validation.ok) {
    sendJson(res, 400, {
      ok: false,
      status: 0,
      statusText: 'Blocked by Proxy',
      durationMs: 0,
      sizeBytes: 0,
      headers: {},
      bodyText: '',
      error: validation.error,
      errorHint:
        'For internal staging APIs, configure PROXY_ALLOWED_HOSTS and ALLOW_PRIVATE_PROXY_TARGETS=true on the proxy service.',
    });
    return;
  }

  const headers = sanitizeHeaders(payload?.headers);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? REQUEST_TIMEOUT_MS);

  const fetchImpl = options.fetchImpl ?? fetch;
  const startedAt = Date.now();

  try {
    const init = {
      method,
      headers,
      redirect: 'manual',
      signal: controller.signal,
    };

    if (method !== 'GET' && typeof payload?.body === 'string' && payload.body.length > 0) {
      init.body = payload.body;
    }

    const upstream = await fetchImpl(validation.url, init);
    const { text, sizeBytes } = await readResponseTextLimited(upstream, MAX_RESPONSE_BODY_BYTES);
    const durationMs = Math.max(1, Date.now() - startedAt);

    const responseHeaders = {};
    upstream.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    sendJson(res, 200, {
      ok: upstream.ok,
      status: upstream.status,
      statusText: upstream.statusText || (upstream.ok ? 'OK' : 'Error'),
      durationMs,
      sizeBytes,
      headers: responseHeaders,
      bodyText: text,
    });
  } catch (err) {
    const durationMs = Math.max(1, Date.now() - startedAt);
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const isTooLarge = err instanceof Error && err.message === 'RESPONSE_TOO_LARGE';

    sendJson(res, 200, {
      ok: false,
      status: 0,
      statusText: isAbort ? 'Timeout' : isTooLarge ? 'Response Too Large' : 'Proxy Error',
      durationMs,
      sizeBytes: 0,
      headers: {},
      bodyText: '',
      error: isAbort
        ? 'Proxy request timed out after 20 seconds.'
        : isTooLarge
          ? 'Target response exceeds the 5 MB proxy limit.'
          : err instanceof Error
            ? err.message
            : 'Proxy failed to reach the target URL.',
      errorHint:
        'Check that the target host is reachable from the server/container network and that any TLS certificate is trusted.',
    });
  } finally {
    clearTimeout(timeoutId);
  }
}
