import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  handleProxyRequest,
  isMetadataAddress,
  isPrivateOrLoopbackAddress,
  validateProxyTarget,
} from './proxy-handler.mjs';

test('isMetadataAddress and isPrivateOrLoopbackAddress classify sensitive IPs', () => {
  assert.equal(isMetadataAddress('169.254.169.254'), true);
  assert.equal(isMetadataAddress('::ffff:169.254.169.254'), true);
  assert.equal(isMetadataAddress('8.8.8.8'), false);

  assert.equal(isPrivateOrLoopbackAddress('127.0.0.1'), true);
  assert.equal(isPrivateOrLoopbackAddress('10.0.1.5'), true);
  assert.equal(isPrivateOrLoopbackAddress('172.16.0.1'), true);
  assert.equal(isPrivateOrLoopbackAddress('192.168.1.20'), true);
  assert.equal(isPrivateOrLoopbackAddress('::1'), true);
  assert.equal(isPrivateOrLoopbackAddress('93.184.216.34'), false);
});

test('validateProxyTarget blocks disallowed schemes, metadata, loopback, and private IPs by default', async () => {
  assert.equal((await validateProxyTarget('file:///etc/passwd')).ok, false);
  assert.equal((await validateProxyTarget('http://user:pass@example.com')).ok, false);
  assert.equal((await validateProxyTarget('http://169.254.169.254/latest/meta-data')).ok, false);
  assert.equal((await validateProxyTarget('http://metadata.google.internal')).ok, false);
  assert.equal((await validateProxyTarget('http://localhost:8080/api')).ok, false);
  assert.equal((await validateProxyTarget('http://127.0.0.1:8080/api')).ok, false);
  assert.equal((await validateProxyTarget('http://10.0.0.8/api')).ok, false);
  assert.equal((await validateProxyTarget('http://192.168.1.10/api')).ok, false);

  // Explicit opt-in allows private staging IPs while still blocking metadata
  assert.equal(
    (await validateProxyTarget('http://10.0.0.8/api', { allowPrivate: true })).ok,
    true,
  );
  assert.equal(
    (await validateProxyTarget('http://169.254.169.254/latest', { allowPrivate: true })).ok,
    false,
  );

  // Allowlist check
  assert.equal(
    (
      await validateProxyTarget('https://blocked.example.net/api', {
        allowedHosts: 'api.example.com,*.staging.example.com',
        lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
      })
    ).ok,
    false,
  );
  assert.equal(
    (
      await validateProxyTarget('https://foo.staging.example.com/api', {
        allowedHosts: 'api.example.com,*.staging.example.com',
        lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
      })
    ).ok,
    true,
  );
});

function createMockReq(method, headers, bodyObj) {
  const req = new EventEmitter();
  req.method = method;
  req.headers = headers;
  req.destroy = () => {};
  queueMicrotask(() => {
    if (bodyObj !== undefined) {
      req.emit('data', Buffer.from(typeof bodyObj === 'string' ? bodyObj : JSON.stringify(bodyObj)));
    }
    req.emit('end');
  });
  return req;
}

function createMockRes() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    writeHead(code, hdrs) {
      this.statusCode = code;
      this.headers = hdrs;
    },
    end(chunk) {
      this.body = String(chunk || '');
    },
  };
}

test('handleProxyRequest forwards valid POST requests and strips hop-by-hop headers', async () => {
  let seenUrl = '';
  let seenInit = null;

  const req = createMockReq(
    'POST',
    { 'content-type': 'application/json' },
    {
      method: 'POST',
      url: 'https://api.example.com/orders',
      headers: {
        'Content-Type': 'application/json',
        Host: 'evil.example',
        'X-Trace': '123',
      },
      body: '{"id":42}',
    },
  );
  const res = createMockRes();

  await handleProxyRequest(req, res, {
    lookupFn: async () => [{ address: '93.184.216.34', family: 4 }],
    fetchImpl: async (url, init) => {
      seenUrl = url;
      seenInit = init;
      return new Response(JSON.stringify({ ok: true }), {
        status: 201,
        statusText: 'Created',
        headers: { 'content-type': 'application/json' },
      });
    },
  });

  assert.equal(res.statusCode, 200);
  const parsed = JSON.parse(res.body);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.status, 201);
  assert.equal(seenUrl, 'https://api.example.com/orders');
  assert.equal(seenInit.headers.Host, undefined);
  assert.equal(seenInit.headers['X-Trace'], '123');
  assert.equal(seenInit.redirect, 'manual');
});
