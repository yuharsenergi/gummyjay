import test from 'node:test';
import assert from 'node:assert/strict';
import {
  encodeSharePayload,
  decodeSharePayloadFromHash,
  buildShareUrl,
} from './urlShare';

test('encodeSharePayload and decodeSharePayloadFromHash round-trip single JSON with Unicode', async () => {
  const payload = {
    mode: 'single' as const,
    filename: 'staging-config.json',
    content: JSON.stringify(
      {
        service: 'billing-gateway',
        region: 'asia-southeast1',
        greeting: 'Halo Dunia — 日本語',
        flags: { enabled: true, retries: 3 },
      },
      null,
      2,
    ),
  };

  const encoded = await encodeSharePayload(payload, true);
  assert.ok(encoded.hash.startsWith('#data='));
  assert.ok(encoded.length > 0);

  const decoded = await decodeSharePayloadFromHash(encoded.hash);
  assert.ok(decoded !== null);
  assert.equal(decoded.mode, 'single');
  if (decoded.mode === 'single') {
    assert.equal(decoded.filename, 'staging-config.json');
    assert.deepEqual(JSON.parse(decoded.content), JSON.parse(payload.content));
  }
});

test('encodeSharePayload and decodeSharePayloadFromHash round-trip compare payloads', async () => {
  const payload = {
    mode: 'compare' as const,
    leftName: 'staging.json',
    rightName: 'prod.json',
    left: '{"env":"staging","replicas":2}',
    right: '{"env":"prod","replicas":4}',
  };

  const encoded = await encodeSharePayload(payload);
  assert.ok(encoded.hash.startsWith('#compare='));

  const decoded = await decodeSharePayloadFromHash(encoded.hash);
  assert.deepEqual(decoded, payload);
});

test('decodeSharePayloadFromHash safely returns null for empty or corrupted hashes', async () => {
  assert.equal(await decodeSharePayloadFromHash(''), null);
  assert.equal(await decodeSharePayloadFromHash('#other=123'), null);
  assert.equal(await decodeSharePayloadFromHash('#data=z:!!!not-base64!!!'), null);
});

test('buildShareUrl replaces existing hash cleanly without duplicating fragments', () => {
  const url = buildShareUrl('https://staging.example.com/json?view=1#old=abc', '#data=xyz');
  assert.equal(url, 'https://staging.example.com/json?view=1#data=xyz');
});
