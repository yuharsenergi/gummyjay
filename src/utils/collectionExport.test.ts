import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCollectionExport,
  getExportCollectionFilename,
  importCollectionFromJson,
} from './collectionExport';
import { createCodeSession, createCompareSession } from './sessions';

const sampleCode = [
  createCodeSession({
    id: 'c1',
    name: 'users.json',
    content: '{"name":"Alice"}',
    http: {
      method: 'POST',
      url: 'http://localhost:8080/api/users?dryRun=1',
      headers: [
        { id: 'h1', key: 'Content-Type', value: 'application/json', enabled: true },
        { id: 'h2', key: 'X-Disabled', value: 'off', enabled: false },
      ],
    },
  }),
];

const sampleCompare = [
  createCompareSession({
    id: 'cmp1',
    name: 'Config Diff',
    leftName: 'staging.json',
    rightName: 'prod.json',
    leftContent: '{"env":"staging"}',
    rightContent: '{"env":"prod"}',
  }),
];

test('exports valid Postman v2.1 collection and round-trips via import', () => {
  const out = buildCollectionExport({
    collectionName: 'Staging APIs',
    format: 'postman-v2.1',
    includeCompare: true,
    codeSessions: sampleCode,
    compareSessions: sampleCompare,
  });

  const parsed = JSON.parse(out);
  assert.equal(parsed.info.name, 'Staging APIs');
  assert.equal(
    parsed.info.schema,
    'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  );
  assert.equal(parsed.item.length, 2);
  assert.equal(parsed.item[0].request.method, 'POST');
  assert.equal(parsed.item[0].request.url.port, '8080');
  assert.deepEqual(parsed.item[0].request.url.path, ['api', 'users']);
  assert.equal(parsed.item[0].request.header[1].disabled, true);

  const imported = importCollectionFromJson(out);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.sourceLabel, 'Postman');
    assert.equal(imported.codeSessions.length, 3);
    assert.equal(imported.codeSessions[0].content, '{"name":"Alice"}');
    assert.equal(imported.codeSessions[0].http.headers[1].enabled, false);
  }
});

test('exports valid Insomnia v4 collection and round-trips via import', () => {
  const out = buildCollectionExport({
    collectionName: 'Local APIs',
    format: 'insomnia-v4',
    includeCompare: true,
    codeSessions: sampleCode,
    compareSessions: sampleCompare,
  });

  const parsed = JSON.parse(out);
  assert.equal(parsed._type, 'export');
  assert.equal(parsed.__export_format, 4);
  const requests = parsed.resources.filter((r: { _type: string }) => r._type === 'request');
  assert.equal(requests.length, 2);
  assert.equal(requests[0].method, 'POST');
  assert.equal(requests[0].body.mimeType, 'application/json');

  const imported = importCollectionFromJson(out);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.sourceLabel, 'Insomnia');
    assert.equal(imported.codeSessions.length, 2);
    assert.equal(imported.codeSessions[0].name, 'users.json');
  }
});

test('exports native JSON Workbench collection and filenames match format', () => {
  const out = buildCollectionExport({
    collectionName: 'My Backup',
    format: 'workbench',
    includeCompare: true,
    codeSessions: sampleCode,
    compareSessions: sampleCompare,
  });

  const imported = importCollectionFromJson(out);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.sourceLabel, 'JSON Workbench');
    assert.equal(imported.codeSessions.length, 1);
    assert.equal(imported.compareSessions.length, 1);
  }

  assert.equal(
    getExportCollectionFilename('My Backup', 'postman-v2.1'),
    'my-backup.postman_collection.json',
  );
  assert.equal(
    getExportCollectionFilename('My Backup', 'insomnia-v4'),
    'my-backup.insomnia_v4.json',
  );
});

test('importCollectionFromJson rejects invalid or unrecognized payloads', () => {
  assert.equal(importCollectionFromJson('{bad json').ok, false);
  assert.equal(importCollectionFromJson('{"hello":"world"}').ok, false);
});
