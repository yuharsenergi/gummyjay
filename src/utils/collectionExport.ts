import {
  HttpHeader,
  HttpMethod,
  createDefaultHeaders,
  createHeaderId,
} from './httpRequest';
import {
  CodeSession,
  CompareSession,
  createCodeSession,
  createCompareSession,
} from './sessions';
import { sanitizeFilename } from './jsonEngine';

export type CollectionExportFormat = 'postman-v2.1' | 'insomnia-v4' | 'workbench';

export interface CollectionExportOptions {
  collectionName: string;
  format: CollectionExportFormat;
  includeCompare: boolean;
  codeSessions: CodeSession[];
  compareSessions: CompareSession[];
}

function parseUrlForPostman(rawUrl: string) {
  const trimmed = rawUrl.trim();
  const safeCandidate =
    !trimmed || trimmed === 'http://' || trimmed === 'https://'
      ? 'http://localhost:8080'
      : /^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(trimmed)
        ? trimmed
        : `http://${trimmed}`;

  try {
    const parsed = new URL(safeCandidate);
    const pathSegments = parsed.pathname.split('/').filter(Boolean);
    const query = Array.from(parsed.searchParams.entries()).map(([key, value]) => ({
      key,
      value,
    }));
    const obj: Record<string, unknown> = {
      raw: trimmed || safeCandidate,
      protocol: parsed.protocol.replace(':', ''),
      host: parsed.hostname.split('.'),
      path: pathSegments,
    };
    if (parsed.port) {
      obj.port = parsed.port;
    }
    if (query.length > 0) {
      obj.query = query;
    }
    return obj;
  } catch {
    return { raw: trimmed || 'http://localhost:8080' };
  }
}

function toPostmanItem(
  name: string,
  method: HttpMethod,
  url: string,
  headers: HttpHeader[],
  bodyText: string,
) {
  const request: Record<string, unknown> = {
    method,
    header: headers
      .filter((h) => h.key.trim().length > 0)
      .map((h) => ({
        key: h.key.trim(),
        value: h.value,
        type: 'text',
        ...(h.enabled ? {} : { disabled: true }),
      })),
    url: parseUrlForPostman(url),
  };

  if (method !== 'GET' || bodyText.trim().length > 0) {
    request.body = {
      mode: 'raw',
      raw: bodyText,
      options: {
        raw: {
          language: 'json',
        },
      },
    };
  }

  return {
    name,
    request,
    response: [],
  };
}

export function buildCollectionExport(options: CollectionExportOptions): string {
  const name = options.collectionName.trim() || 'JSON Workbench Collection';

  if (options.format === 'postman-v2.1') {
    const items: unknown[] = options.codeSessions.map((s) =>
      toPostmanItem(s.name, s.http.method, s.http.url, s.http.headers, s.content),
    );

    if (options.includeCompare && options.compareSessions.length > 0) {
      items.push({
        name: 'Compare Sessions',
        item: options.compareSessions.flatMap((c) => [
          toPostmanItem(
            `${c.name} — Original (${c.leftName})`,
            c.http.method,
            c.http.url,
            c.http.headers,
            c.leftContent,
          ),
          toPostmanItem(
            `${c.name} — Modified (${c.rightName})`,
            c.http.method,
            c.http.url,
            c.http.headers,
            c.rightContent,
          ),
        ]),
      });
    }

    const collection = {
      info: {
        _postman_id: `jwb-${Date.now().toString(36)}`,
        name,
        description: 'Exported from JSON Workbench',
        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
      },
      item: items,
    };
    return JSON.stringify(collection, null, 2);
  }

  if (options.format === 'insomnia-v4') {
    const now = Date.now();
    const workspaceId = `wrk_jwb_${now.toString(36)}`;
    const codeFolderId = `fld_jwb_code_${now.toString(36)}`;
    const compareFolderId = `fld_jwb_cmp_${now.toString(36)}`;

    const resources: Record<string, unknown>[] = [
      {
        _id: workspaceId,
        _type: 'workspace',
        parentId: null,
        name,
        description: 'Exported from JSON Workbench',
        scope: 'collection',
        modified: now,
        created: now,
      },
      {
        _id: codeFolderId,
        _type: 'request_group',
        parentId: workspaceId,
        name: 'JSON Sessions',
        description: '',
        environment: {},
        modified: now,
        created: now,
      },
    ];

    options.codeSessions.forEach((s, idx) => {
      resources.push({
        _id: `req_jwb_${idx}_${s.id.replace(/[^a-zA-Z0-9_]/g, '_')}`,
        _type: 'request',
        parentId: codeFolderId,
        name: s.name,
        url: s.http.url || 'http://',
        method: s.http.method,
        body:
          s.http.method === 'GET'
            ? {}
            : {
                mimeType: 'application/json',
                text: s.content,
              },
        headers: s.http.headers
          .filter((h) => h.key.trim().length > 0)
          .map((h) => ({
            name: h.key.trim(),
            value: h.value,
            disabled: !h.enabled,
          })),
        parameters: [],
        metaSortKey: idx,
        modified: now,
        created: now,
      });
    });

    if (options.includeCompare && options.compareSessions.length > 0) {
      resources.push({
        _id: compareFolderId,
        _type: 'request_group',
        parentId: workspaceId,
        name: 'Compare Sessions',
        description: '',
        environment: {},
        modified: now,
        created: now,
      });

      options.compareSessions.forEach((c, idx) => {
        const bodyText = c.http.bodyTarget === 'left' ? c.leftContent : c.rightContent;
        resources.push({
          _id: `req_jwb_cmp_${idx}_${c.id.replace(/[^a-zA-Z0-9_]/g, '_')}`,
          _type: 'request',
          parentId: compareFolderId,
          name: c.name,
          url: c.http.url || 'http://',
          method: c.http.method,
          body:
            c.http.method === 'GET'
              ? {}
              : {
                  mimeType: 'application/json',
                  text: bodyText,
                },
          headers: c.http.headers
            .filter((h) => h.key.trim().length > 0)
            .map((h) => ({
              name: h.key.trim(),
              value: h.value,
              disabled: !h.enabled,
            })),
          parameters: [],
          metaSortKey: idx,
          modified: now,
          created: now,
        });
      });
    }

    const insomniaDoc = {
      _type: 'export',
      __export_format: 4,
      __export_date: new Date(now).toISOString(),
      __export_source: 'json-workbench',
      resources,
    };
    return JSON.stringify(insomniaDoc, null, 2);
  }

  // Native lossless JSON Workbench collection format
  const nativeDoc = {
    format: 'json-workbench-collection',
    version: 1,
    name,
    exportedAt: new Date().toISOString(),
    codeSessions: options.codeSessions,
    compareSessions: options.includeCompare ? options.compareSessions : [],
  };
  return JSON.stringify(nativeDoc, null, 2);
}

export function getExportCollectionFilename(
  collectionName: string,
  format: CollectionExportFormat,
): string {
  const base = (collectionName.trim() || 'json-collection')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'json-collection';

  if (format === 'postman-v2.1') return sanitizeFilename(`${base}.postman_collection.json`);
  if (format === 'insomnia-v4') return sanitizeFilename(`${base}.insomnia_v4.json`);
  return sanitizeFilename(`${base}.workbench.json`);
}

function normalizeMethod(raw: unknown): HttpMethod {
  const upper = typeof raw === 'string' ? raw.toUpperCase() : '';
  if (upper === 'GET' || upper === 'POST' || upper === 'PUT' || upper === 'PATCH' || upper === 'DELETE') {
    return upper;
  }
  return 'POST';
}

function flattenPostmanItems(items: unknown[]): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (Array.isArray(obj.item)) {
      out.push(...flattenPostmanItems(obj.item));
    } else if (obj.request && typeof obj.request === 'object') {
      out.push(obj);
    }
  }
  return out;
}

export function importCollectionFromJson(rawText: string): {
  ok: true;
  sourceLabel: string;
  codeSessions: CodeSession[];
  compareSessions: CompareSession[];
} | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Selected file is not valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Unsupported collection format.' };
  }

  const root = parsed as Record<string, unknown>;

  // 1. JSON Workbench Native Collection
  if (root.format === 'json-workbench-collection' && Array.isArray(root.codeSessions)) {
    const codeSessions = root.codeSessions
      .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
      .map((s, idx) =>
        createCodeSession({
          name: typeof s.name === 'string' && s.name.trim() ? s.name : `imported-${idx + 1}.json`,
          content: typeof s.content === 'string' ? s.content : '{\n  \n}',
          savedContent: typeof s.content === 'string' ? s.content : '{\n  \n}',
          http:
            s.http && typeof s.http === 'object'
              ? {
                  method: normalizeMethod((s.http as Record<string, unknown>).method),
                  url:
                    typeof (s.http as Record<string, unknown>).url === 'string'
                      ? ((s.http as Record<string, unknown>).url as string)
                      : 'http://',
                  headers: Array.isArray((s.http as Record<string, unknown>).headers)
                    ? ((s.http as Record<string, unknown>).headers as HttpHeader[])
                    : createDefaultHeaders(),
                }
              : undefined,
        }),
      );

    const compareSessions = Array.isArray(root.compareSessions)
      ? root.compareSessions
          .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
          .map((c, idx) =>
            createCompareSession({
              name: typeof c.name === 'string' && c.name.trim() ? c.name : `Compare ${idx + 1}`,
              leftContent: typeof c.leftContent === 'string' ? c.leftContent : '{\n  \n}',
              leftSaved: typeof c.leftContent === 'string' ? c.leftContent : '{\n  \n}',
              leftName: typeof c.leftName === 'string' ? c.leftName : 'original.json',
              rightContent: typeof c.rightContent === 'string' ? c.rightContent : '{\n  \n}',
              rightSaved: typeof c.rightContent === 'string' ? c.rightContent : '{\n  \n}',
              rightName: typeof c.rightName === 'string' ? c.rightName : 'modified.json',
            }),
          )
      : [];

    if (codeSessions.length === 0 && compareSessions.length === 0) {
      return { ok: false, error: 'Collection contains no sessions.' };
    }
    return {
      ok: true,
      sourceLabel: 'JSON Workbench',
      codeSessions,
      compareSessions,
    };
  }

  // 2. Postman Collection v2.1 / v2.0
  if (root.info && Array.isArray(root.item)) {
    const reqItems = flattenPostmanItems(root.item);
    if (reqItems.length === 0) {
      return { ok: false, error: 'Postman collection contains no requests.' };
    }
    const codeSessions = reqItems.map((entry, idx) => {
      const req = entry.request as Record<string, unknown>;
      const rawName = typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : `request-${idx + 1}`;
      const rawUrl =
        typeof req.url === 'string'
          ? req.url
          : req.url && typeof req.url === 'object' && typeof (req.url as Record<string, unknown>).raw === 'string'
            ? ((req.url as Record<string, unknown>).raw as string)
            : 'http://';
      const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
      const rawBody = bodyObj && typeof bodyObj.raw === 'string' ? bodyObj.raw : '{\n  \n}';
      const headers: HttpHeader[] = Array.isArray(req.header)
        ? req.header
            .filter((h): h is Record<string, unknown> => Boolean(h) && typeof h === 'object')
            .map((h) => ({
              id: createHeaderId(),
              key: typeof h.key === 'string' ? h.key : '',
              value: typeof h.value === 'string' ? h.value : '',
              enabled: h.disabled !== true,
            }))
        : createDefaultHeaders();

      return createCodeSession({
        name: sanitizeFilename(rawName),
        content: rawBody,
        savedContent: rawBody,
        http: {
          method: normalizeMethod(req.method),
          url: rawUrl || 'http://',
          headers: headers.length > 0 ? headers : createDefaultHeaders(),
        },
      });
    });

    return {
      ok: true,
      sourceLabel: 'Postman',
      codeSessions,
      compareSessions: [],
    };
  }

  // 3. Insomnia Export v4
  if (root._type === 'export' && Array.isArray(root.resources)) {
    const requests = root.resources.filter(
      (r): r is Record<string, unknown> =>
        Boolean(r) && typeof r === 'object' && (r as Record<string, unknown>)._type === 'request',
    );
    if (requests.length === 0) {
      return { ok: false, error: 'Insomnia export contains no requests.' };
    }
    const codeSessions = requests.map((req, idx) => {
      const rawName = typeof req.name === 'string' && req.name.trim() ? req.name.trim() : `request-${idx + 1}`;
      const rawUrl = typeof req.url === 'string' && req.url.trim() ? req.url : 'http://';
      const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : null;
      const bodyText = bodyObj && typeof bodyObj.text === 'string' ? bodyObj.text : '{\n  \n}';
      const headers: HttpHeader[] = Array.isArray(req.headers)
        ? req.headers
            .filter((h): h is Record<string, unknown> => Boolean(h) && typeof h === 'object')
            .map((h) => ({
              id: createHeaderId(),
              key: typeof h.name === 'string' ? h.name : '',
              value: typeof h.value === 'string' ? h.value : '',
              enabled: h.disabled !== true,
            }))
        : createDefaultHeaders();

      return createCodeSession({
        name: sanitizeFilename(rawName),
        content: bodyText,
        savedContent: bodyText,
        http: {
          method: normalizeMethod(req.method),
          url: rawUrl,
          headers: headers.length > 0 ? headers : createDefaultHeaders(),
        },
      });
    });

    return {
      ok: true,
      sourceLabel: 'Insomnia',
      codeSessions,
      compareSessions: [],
    };
  }

  return {
    ok: false,
    error: 'Unrecognized format. Supported: Postman v2.1, Insomnia v4, or JSON Workbench collection.',
  };
}
