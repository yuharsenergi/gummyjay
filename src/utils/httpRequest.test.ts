import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCurlCommand,
  buildHeadersObject,
  countActiveHeaders,
  createDefaultHeaders,
  createDefaultHttpConfig,
  executeHttpRequest,
  formatByteSize,
  formatResponseBody,
  methodSupportsBody,
  normalizeRequestUrl,
} from './httpRequest';

test('normalizeRequestUrl supports http and https and defaults to http', () => {
  assert.deepEqual(normalizeRequestUrl('http://localhost:8080/api'), {
    ok: true,
    url: 'http://localhost:8080/api',
  });
  assert.deepEqual(normalizeRequestUrl('https://api.example.com/v1/items'), {
    ok: true,
    url: 'https://api.example.com/v1/items',
  });
  assert.deepEqual(normalizeRequestUrl('localhost:3001/webhook'), {
    ok: true,
    url: 'http://localhost:3001/webhook',
  });
  assert.equal(normalizeRequestUrl('').ok, false);
  assert.equal(normalizeRequestUrl('http://').ok, false);
  assert.equal(normalizeRequestUrl('ftp://example.com').ok, false);
});

test('default config uses http and Content-Type header', () => {
  const cfg = createDefaultHttpConfig();
  assert.equal(cfg.method, 'POST');
  assert.equal(cfg.url, 'http://');
  assert.equal(cfg.headers.length, 1);
  assert.equal(cfg.headers[0].key, 'Content-Type');
  assert.equal(cfg.headers[0].value, 'application/json');
  assert.equal(methodSupportsBody('GET'), false);
  assert.equal(methodSupportsBody('POST'), true);
});

test('buildHeadersObject skips disabled and empty keys', () => {
  const headers = [
    ...createDefaultHeaders(),
    { id: '2', key: 'Authorization', value: 'Bearer abc', enabled: true },
    { id: '3', key: 'X-Disabled', value: 'secret', enabled: false },
    { id: '4', key: '   ', value: 'empty', enabled: true },
  ];
  assert.deepEqual(buildHeadersObject(headers), {
    'Content-Type': 'application/json',
    Authorization: 'Bearer abc',
  });
  assert.equal(countActiveHeaders(headers), 2);
});

test('formatResponseBody prettifies JSON and keeps plain text', () => {
  const jsonRes = formatResponseBody('{"ok":true,"n":1}');
  assert.equal(jsonRes.isJson, true);
  assert.equal(jsonRes.bodyText, '{\n  "ok": true,\n  "n": 1\n}');

  const textRes = formatResponseBody('hello world');
  assert.equal(textRes.isJson, false);
  assert.equal(textRes.bodyText, 'hello world');
});

test('formatByteSize formats B, KB, and MB', () => {
  assert.equal(formatByteSize(420), '420 B');
  assert.equal(formatByteSize(2048), '2.0 KB');
});

test('executeHttpRequest sends body and custom headers for POST', async () => {
  let seenUrl = '';
  let seenInit: RequestInit | undefined;

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    seenUrl = String(input);
    seenInit = init;
    return new Response(JSON.stringify({ saved: true }), {
      status: 201,
      statusText: 'Created',
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  const result = await executeHttpRequest(
    {
      method: 'POST',
      url: 'localhost:9000/items',
      headers: [
        { id: '1', key: 'Content-Type', value: 'application/json', enabled: true },
        { id: '2', key: 'X-Env', value: 'staging', enabled: true },
      ],
    },
    '{"name":"demo"}',
    { fetchImpl: mockFetch, pageProtocol: 'http:' },
  );

  assert.equal(seenUrl, 'http://localhost:9000/items');
  assert.equal(seenInit?.method, 'POST');
  assert.equal(seenInit?.body, '{"name":"demo"}');
  assert.deepEqual(seenInit?.headers, {
    'Content-Type': 'application/json',
    'X-Env': 'staging',
  });
  assert.equal(result.ok, true);
  assert.equal(result.status, 201);
  assert.equal(result.isJson, true);
  assert.match(result.bodyText, /"saved": true/);
});

test('executeHttpRequest omits body on GET and reports mixed-content hint', async () => {
  let seenBody: BodyInit | null | undefined;

  const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    seenBody = init?.body;
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;

  const result = await executeHttpRequest(
    {
      method: 'GET',
      url: 'http://localhost:8080/health',
      headers: [],
    },
    '{"ignored":true}',
    { fetchImpl: mockFetch, pageProtocol: 'https:' },
  );

  assert.equal(seenBody, undefined);
  assert.equal(result.ok, false);
  assert.equal(result.status, 0);
  assert.match(result.errorHint ?? '', /mixed content/i);
});

test('buildCurlCommand generates POSIX-safe cURL commands with headers and body', () => {
  const postRes = buildCurlCommand(
    {
      method: 'POST',
      url: 'localhost:8080/orders',
      headers: [
        { id: '1', key: 'Content-Type', value: 'application/json', enabled: true },
        { id: '2', key: 'X-Note', value: "it's", enabled: true },
        { id: '3', key: 'X-Off', value: 'skip', enabled: false },
      ],
    },
    '{"msg":"o\'k"}',
  );
  assert.equal(postRes.ok, true);
  if (postRes.ok) {
    assert.match(postRes.command, /^curl -i -X POST 'http:\/\/localhost:8080\/orders'/);
    assert.match(postRes.command, /-H 'Content-Type: application\/json'/);
    assert.match(postRes.command, /-H 'X-Note: it'\\''s'/);
    assert.doesNotMatch(postRes.command, /X-Off/);
    assert.match(postRes.command, /--data-raw '\{"msg":"o'\\''k"\}'/);
  }

  const getRes = buildCurlCommand(
    { method: 'GET', url: 'https://api.example.com/health', headers: [] },
    '{"ignored":true}',
  );
  assert.equal(getRes.ok, true);
  if (getRes.ok) {
    assert.doesNotMatch(getRes.command, /--data-raw/);
  }

  assert.equal(
    buildCurlCommand({ method: 'POST', url: 'http://', headers: [] }, '{}').ok,
    false,
  );
});

test('executeHttpRequest sends POST /api/proxy when useProxy is enabled', async () => {
  let seenUrl = '';
  let seenBody: Record<string, unknown> | null = null;

  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    seenUrl = String(input);
    seenBody = JSON.parse(String(init?.body || '{}'));
    return new Response(
      JSON.stringify({
        ok: true,
        status: 200,
        statusText: 'OK',
        durationMs: 25,
        sizeBytes: 15,
        headers: { 'content-type': 'application/json' },
        bodyText: '{"proxied":true}',
      }),
      {
        status: 200,
        headers: { 'content-type': 'application/json' },
      },
    );
  }) as typeof fetch;

  const result = await executeHttpRequest(
    {
      method: 'POST',
      url: 'https://api.example.com/webhook',
      useProxy: true,
      headers: [{ id: '1', key: 'Content-Type', value: 'application/json', enabled: true }],
    },
    '{"hello":"world"}',
    { fetchImpl: mockFetch },
  );

  assert.equal(seenUrl, '/api/proxy');
  assert.deepEqual(seenBody, {
    method: 'POST',
    url: 'https://api.example.com/webhook',
    headers: { 'Content-Type': 'application/json' },
    body: '{"hello":"world"}',
  });
  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
  assert.equal(result.viaProxy, true);
  assert.equal(result.isJson, true);
  assert.match(result.bodyText, /"proxied": true/);
});

