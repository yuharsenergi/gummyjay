export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonArray;
export interface JsonObject {
  [key: string]: JsonValue;
}
export type JsonArray = JsonValue[];

export type JsonPathSegment = string | number;
export type IndentOption = 2 | 4 | 'tab';

export interface ValidationSuccess {
  ok: true;
  value: JsonValue;
}

export interface ValidationFailure {
  ok: false;
  message: string;
  line: number;
  column: number;
  isEmpty: boolean;
}

export type ValidationResult = ValidationSuccess | ValidationFailure;

export interface FoldRange {
  startLine: number;
  endLine: number;
  kind: 'object' | 'array';
  preview: string;
}

export interface JsonToken {
  type: 'key' | 'string' | 'number' | 'boolean' | 'null' | 'punctuation' | 'whitespace';
  value: string;
}

export interface JsonStats {
  bytes: number;
  chars: number;
  lines: number;
  keys: number | null;
  depth: number | null;
}

export function getIndentString(indent: IndentOption): string | number {
  return indent === 'tab' ? '\t' : indent;
}

export function positionToLineColumn(text: string, position: number): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(position, text.length));
  let line = 1;
  let column = 1;
  for (let i = 0; i < clamped; i++) {
    if (text[i] === '\n') {
      line += 1;
      column = 1;
    } else {
      column += 1;
    }
  }
  return { line, column };
}

function findJsonErrorLocation(text: string): { line: number; column: number } {
  // Exact RFC 8259 recursive-descent scanner so modern browsers (whose JSON.parse errors
  // omit "at position N") still report the precise line and column for any syntax error.
  let i = 0;
  const len = text.length;

  const fail = (pos: number = i): { line: number; column: number } => {
    const safePos = Math.max(0, Math.min(pos, len));
    return positionToLineColumn(text, safePos);
  };

  const skipWs = () => {
    while (i < len) {
      const ch = text[i];
      if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
        i += 1;
      } else {
        break;
      }
    }
  };

  const parseString = (): { line: number; column: number } | null => {
    if (text[i] !== '"') return fail(i);
    i += 1;
    while (i < len) {
      const code = text.charCodeAt(i);
      if (code === 0x22 /* " */) {
        i += 1;
        return null;
      }
      if (code < 0x20) {
        return fail(i);
      }
      if (code === 0x5c /* \ */) {
        i += 1;
        if (i >= len) return fail(i - 1);
        const esc = text[i];
        if (
          esc === '"' ||
          esc === '\\' ||
          esc === '/' ||
          esc === 'b' ||
          esc === 'f' ||
          esc === 'n' ||
          esc === 'r' ||
          esc === 't'
        ) {
          i += 1;
        } else if (esc === 'u') {
          const hexStart = i + 1;
          for (let h = 0; h < 4; h++) {
            const hc = text.charCodeAt(hexStart + h);
            const isHex =
              (hc >= 48 && hc <= 57) ||
              (hc >= 65 && hc <= 70) ||
              (hc >= 97 && hc <= 102);
            if (!isHex) return fail(hexStart + h);
          }
          i += 5;
        } else {
          return fail(i);
        }
      } else {
        i += 1;
      }
    }
    return fail(Math.max(0, len - 1));
  };

  const parseNumber = (): { line: number; column: number } | null => {
    if (text[i] === '-') {
      i += 1;
      if (i >= len) return fail(i);
    }
    if (text[i] === '0') {
      i += 1;
      if (i < len && text[i] >= '0' && text[i] <= '9') {
        return fail(i);
      }
    } else if (text[i] >= '1' && text[i] <= '9') {
      while (i < len && text[i] >= '0' && text[i] <= '9') i += 1;
    } else {
      return fail(i);
    }

    if (text[i] === '.') {
      i += 1;
      if (i >= len || text[i] < '0' || text[i] > '9') return fail(i);
      while (i < len && text[i] >= '0' && text[i] <= '9') i += 1;
    }

    if (text[i] === 'e' || text[i] === 'E') {
      i += 1;
      if (text[i] === '+' || text[i] === '-') i += 1;
      if (i >= len || text[i] < '0' || text[i] > '9') return fail(i);
      while (i < len && text[i] >= '0' && text[i] <= '9') i += 1;
    }
    return null;
  };

  const parseLiteral = (literal: string): { line: number; column: number } | null => {
    for (let k = 0; k < literal.length; k++) {
      if (text[i + k] !== literal[k]) {
        return fail(i + k);
      }
    }
    i += literal.length;
    return null;
  };

  const parseValue = (): { line: number; column: number } | null => {
    skipWs();
    if (i >= len) return fail(Math.max(0, len - 1));
    const ch = text[i];
    if (ch === '{') return parseObject();
    if (ch === '[') return parseArray();
    if (ch === '"') return parseString();
    if (ch === 't') return parseLiteral('true');
    if (ch === 'f') return parseLiteral('false');
    if (ch === 'n') return parseLiteral('null');
    if (ch === '-' || (ch >= '0' && ch <= '9')) return parseNumber();
    return fail(i);
  };

  const parseObject = (): { line: number; column: number } | null => {
    i += 1; // '{'
    skipWs();
    if (text[i] === '}') {
      i += 1;
      return null;
    }
    while (true) {
      skipWs();
      if (text[i] !== '"') return fail(i);
      const keyErr = parseString();
      if (keyErr) return keyErr;
      skipWs();
      if (text[i] !== ':') return fail(i);
      i += 1;
      const valErr = parseValue();
      if (valErr) return valErr;
      skipWs();
      if (text[i] === ',') {
        i += 1;
        continue;
      }
      if (text[i] === '}') {
        i += 1;
        return null;
      }
      return fail(i);
    }
  };

  const parseArray = (): { line: number; column: number } | null => {
    i += 1; // '['
    skipWs();
    if (text[i] === ']') {
      i += 1;
      return null;
    }
    while (true) {
      const valErr = parseValue();
      if (valErr) return valErr;
      skipWs();
      if (text[i] === ',') {
        i += 1;
        continue;
      }
      if (text[i] === ']') {
        i += 1;
        return null;
      }
      return fail(i);
    }
  };

  const rootErr = parseValue();
  if (rootErr) return rootErr;
  skipWs();
  if (i < len) return fail(i);
  return { line: 1, column: 1 };
}

export function validateJson(text: string): ValidationResult {
  if (text.trim().length === 0) {
    return {
      ok: false,
      message: 'Input is empty. Paste JSON, choose a sample, or import a file.',
      line: 1,
      column: 1,
      isEmpty: true,
    };
  }

  try {
    const value = JSON.parse(text) as JsonValue;
    return { ok: true, value };
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : 'Invalid JSON syntax';

    const lineColMatch = rawMessage.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    if (lineColMatch) {
      return {
        ok: false,
        message: rawMessage,
        line: Number(lineColMatch[1]),
        column: Number(lineColMatch[2]),
        isEmpty: false,
      };
    }

    const posMatch = rawMessage.match(/position\s+(\d+)/i);
    if (posMatch) {
      const pos = Number(posMatch[1]);
      const { line, column } = positionToLineColumn(text, pos);
      return {
        ok: false,
        message: rawMessage,
        line,
        column,
        isEmpty: false,
      };
    }

    const fallback = findJsonErrorLocation(text);
    return {
      ok: false,
      message: rawMessage,
      line: fallback.line,
      column: fallback.column,
      isEmpty: false,
    };
  }
}

export function beautifyJson(text: string, indent: IndentOption = 2): string {
  const parsed = JSON.parse(text) as JsonValue;
  return JSON.stringify(parsed, null, getIndentString(indent));
}

export function minifyJson(text: string): string {
  const parsed = JSON.parse(text) as JsonValue;
  return JSON.stringify(parsed);
}

export function sortJsonKeys(value: JsonValue): JsonValue {
  if (Array.isArray(value)) {
    return value.map(sortJsonKeys);
  }
  if (value !== null && typeof value === 'object') {
    const sorted: JsonObject = {};
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) {
      sorted[key] = sortJsonKeys(value[key]);
    }
    return sorted;
  }
  return value;
}

export function formatAndSortJson(text: string, indent: IndentOption = 2): string {
  const parsed = JSON.parse(text) as JsonValue;
  return JSON.stringify(sortJsonKeys(parsed), null, getIndentString(indent));
}

export function computeFoldRanges(text: string): Map<number, FoldRange> {
  const ranges = new Map<number, FoldRange>();
  const stack: Array<{
    char: '{' | '[';
    startLine: number;
    depth: number;
    commas: number;
    hasContent: boolean;
  }> = [];

  let inString = false;
  let escaped = false;
  let line = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (ch === '\n') {
      line += 1;
      escaped = false;
      continue;
    }

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      if (stack.length > 0) {
        stack[stack.length - 1].hasContent = true;
      }
      inString = true;
      continue;
    }

    if (ch === '{' || ch === '[') {
      if (stack.length > 0) {
        stack[stack.length - 1].hasContent = true;
      }
      stack.push({
        char: ch,
        startLine: line,
        depth: stack.length,
        commas: 0,
        hasContent: false,
      });
      continue;
    }

    if (ch === ',' && stack.length > 0) {
      stack[stack.length - 1].commas += 1;
      continue;
    }

    if (ch === '}' || ch === ']') {
      const top = stack.pop();
      if (!top) continue;
      const matches = (top.char === '{' && ch === '}') || (top.char === '[' && ch === ']');
      if (matches && line > top.startLine) {
        const count = top.hasContent ? top.commas + 1 : 0;
        const kind = top.char === '{' ? 'object' : 'array';
        const preview =
          kind === 'object'
            ? count === 1
              ? '1 key'
              : `${count} keys`
            : count === 1
              ? '1 item'
              : `${count} items`;

        ranges.set(top.startLine, {
          startLine: top.startLine,
          endLine: line,
          kind,
          preview,
        });
      }
      continue;
    }

    if (ch.trim().length > 0 && stack.length > 0) {
      stack[stack.length - 1].hasContent = true;
    }
  }

  return ranges;
}

export function getHiddenLines(
  foldRanges: Map<number, FoldRange>,
  collapsedLines: Set<number>,
): Set<number> {
  const hidden = new Set<number>();
  for (const startLine of collapsedLines) {
    const range = foldRanges.get(startLine);
    if (!range) continue;
    for (let l = range.startLine + 1; l <= range.endLine; l++) {
      hidden.add(l);
    }
  }
  return hidden;
}

export function tokenizeJsonLine(line: string): JsonToken[] {
  const tokens: JsonToken[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Whitespace
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      let start = i;
      while (i < line.length && (line[i] === ' ' || line[i] === '\t' || line[i] === '\r')) {
        i += 1;
      }
      tokens.push({ type: 'whitespace', value: line.slice(start, i) });
      continue;
    }

    // String or object key
    if (ch === '"') {
      const start = i;
      i += 1;
      let escaped = false;
      while (i < line.length) {
        const cur = line[i];
        i += 1;
        if (escaped) {
          escaped = false;
        } else if (cur === '\\') {
          escaped = true;
        } else if (cur === '"') {
          break;
        }
      }
      let lookahead = i;
      while (lookahead < line.length && (line[lookahead] === ' ' || line[lookahead] === '\t')) {
        lookahead += 1;
      }
      const isKey = line[lookahead] === ':';
      tokens.push({
        type: isKey ? 'key' : 'string',
        value: line.slice(start, i),
      });
      continue;
    }

    // Numbers
    if (ch === '-' || (ch >= '0' && ch <= '9')) {
      const numMatch = line.slice(i).match(/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/);
      if (numMatch) {
        tokens.push({ type: 'number', value: numMatch[0] });
        i += numMatch[0].length;
        continue;
      }
    }

    // Booleans / null
    if (line.startsWith('true', i) && !/[a-zA-Z0-9_]/.test(line[i + 4] ?? '')) {
      tokens.push({ type: 'boolean', value: 'true' });
      i += 4;
      continue;
    }
    if (line.startsWith('false', i) && !/[a-zA-Z0-9_]/.test(line[i + 5] ?? '')) {
      tokens.push({ type: 'boolean', value: 'false' });
      i += 5;
      continue;
    }
    if (line.startsWith('null', i) && !/[a-zA-Z0-9_]/.test(line[i + 4] ?? '')) {
      tokens.push({ type: 'null', value: 'null' });
      i += 4;
      continue;
    }

    // Punctuation or fallback character
    tokens.push({ type: 'punctuation', value: ch });
    i += 1;
  }

  return tokens;
}

function measureStructure(value: JsonValue): { keys: number; depth: number } {
  if (Array.isArray(value)) {
    let keys = 0;
    let maxChild = 0;
    for (const item of value) {
      const m = measureStructure(item);
      keys += m.keys;
      if (m.depth > maxChild) maxChild = m.depth;
    }
    return { keys, depth: 1 + maxChild };
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.values(value);
    let keys = entries.length;
    let maxChild = 0;
    for (const child of entries) {
      const m = measureStructure(child);
      keys += m.keys;
      if (m.depth > maxChild) maxChild = m.depth;
    }
    return { keys, depth: 1 + maxChild };
  }
  return { keys: 0, depth: 0 };
}

export function computeJsonStats(text: string, parsed: JsonValue | null): JsonStats {
  const bytes = new TextEncoder().encode(text).length;
  const chars = text.length;
  const lines = text.length === 0 ? 0 : text.split('\n').length;
  if (parsed === null) {
    return { bytes, chars, lines, keys: null, depth: null };
  }
  const { keys, depth } = measureStructure(parsed);
  return { bytes, chars, lines, keys, depth };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatJsonPath(path: JsonPathSegment[]): string {
  let out = '$';
  for (const segment of path) {
    if (typeof segment === 'number') {
      out += `[${segment}]`;
    } else if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(segment)) {
      out += `.${segment}`;
    } else {
      out += `[${JSON.stringify(segment)}]`;
    }
  }
  return out;
}

export function serializePathKey(path: JsonPathSegment[]): string {
  return JSON.stringify(path);
}

export function cloneJsonValue<T extends JsonValue>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function setValueAtPath(root: JsonValue, path: JsonPathSegment[], nextValue: JsonValue): JsonValue {
  if (path.length === 0) return nextValue;
  const [head, ...rest] = path;

  if (Array.isArray(root) && typeof head === 'number') {
    const copy = root.slice();
    copy[head] = setValueAtPath(root[head], rest, nextValue);
    return copy;
  }

  if (root !== null && typeof root === 'object' && !Array.isArray(root) && typeof head === 'string') {
    return {
      ...root,
      [head]: setValueAtPath(root[head], rest, nextValue),
    };
  }

  return root;
}

export function deleteAtPath(root: JsonValue, path: JsonPathSegment[]): JsonValue {
  if (path.length === 0) return root;
  const [head, ...rest] = path;

  if (Array.isArray(root) && typeof head === 'number') {
    if (rest.length === 0) {
      return root.filter((_, idx) => idx !== head);
    }
    const copy = root.slice();
    copy[head] = deleteAtPath(root[head], rest);
    return copy;
  }

  if (root !== null && typeof root === 'object' && !Array.isArray(root) && typeof head === 'string') {
    if (rest.length === 0) {
      const next: JsonObject = {};
      for (const [k, v] of Object.entries(root)) {
        if (k !== head) next[k] = v;
      }
      return next;
    }
    return {
      ...root,
      [head]: deleteAtPath(root[head], rest),
    };
  }

  return root;
}

export function addChildAtPath(
  root: JsonValue,
  path: JsonPathSegment[],
  key: string | null,
  value: JsonValue,
): JsonValue {
  if (path.length === 0) {
    if (Array.isArray(root)) {
      return [...root, value];
    }
    if (root !== null && typeof root === 'object') {
      const safeKey = key && key.trim().length > 0 ? key.trim() : `key_${Object.keys(root).length + 1}`;
      return { ...root, [safeKey]: value };
    }
    return root;
  }

  const [head, ...rest] = path;
  if (Array.isArray(root) && typeof head === 'number') {
    const copy = root.slice();
    copy[head] = addChildAtPath(root[head], rest, key, value);
    return copy;
  }
  if (root !== null && typeof root === 'object' && !Array.isArray(root) && typeof head === 'string') {
    return {
      ...root,
      [head]: addChildAtPath(root[head], rest, key, value),
    };
  }
  return root;
}

export function parseTypedValueInput(raw: string): JsonValue {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num)) return num;
  }
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    try {
      return JSON.parse(trimmed) as JsonValue;
    } catch {
      return raw;
    }
  }
  return raw;
}

export function collectSearchMatches(
  root: JsonValue,
  query: string,
): { matchedPaths: Set<string>; ancestorPaths: Set<string>; matchCount: number } {
  const normalized = query.trim().toLowerCase();
  const matchedPaths = new Set<string>();
  const ancestorPaths = new Set<string>();
  let matchCount = 0;

  if (!normalized) {
    return { matchedPaths, ancestorPaths, matchCount };
  }

  const visit = (node: JsonValue, path: JsonPathSegment[], keyLabel: string | null): boolean => {
    const pathKey = serializePathKey(path);
    const keyMatches = keyLabel !== null && keyLabel.toLowerCase().includes(normalized);
    let selfMatches = keyMatches;

    if (node === null) {
      if ('null'.includes(normalized)) selfMatches = true;
    } else if (typeof node === 'string') {
      if (node.toLowerCase().includes(normalized)) selfMatches = true;
    } else if (typeof node === 'number' || typeof node === 'boolean') {
      if (String(node).toLowerCase().includes(normalized)) selfMatches = true;
    }

    let childMatches = false;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i++) {
        if (visit(node[i], [...path, i], String(i))) {
          childMatches = true;
        }
      }
    } else if (node !== null && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if (visit(v, [...path, k], k)) {
          childMatches = true;
        }
      }
    }

    if (selfMatches) {
      matchedPaths.add(pathKey);
      matchCount += 1;
    }
    if (childMatches) {
      ancestorPaths.add(pathKey);
    }

    return selfMatches || childMatches;
  };

  visit(root, [], null);
  return { matchedPaths, ancestorPaths, matchCount };
}

export function sanitizeFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
    .replace(/\s+/g, '-');
  if (!cleaned) return 'data.json';
  return cleaned.toLowerCase().endsWith('.json') ? cleaned : `${cleaned}.json`;
}
