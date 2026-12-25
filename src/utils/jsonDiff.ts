import { JsonPathSegment, JsonValue, formatJsonPath } from './jsonEngine';

export type DiffStatus = 'added' | 'removed' | 'modified' | 'unchanged';

export interface DiffEntry {
  path: string;
  segments: JsonPathSegment[];
  status: DiffStatus;
  leftValue: JsonValue | undefined;
  rightValue: JsonValue | undefined;
}

export interface DiffSummary {
  added: number;
  removed: number;
  modified: number;
  unchanged: number;
  total: number;
}

function isPlainObject(value: JsonValue): value is Record<string, JsonValue> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function diffJsonValues(
  left: JsonValue,
  right: JsonValue,
  path: JsonPathSegment[] = [],
  out: DiffEntry[] = [],
): DiffEntry[] {
  const pathStr = formatJsonPath(path);

  if (left === right) {
    out.push({
      path: pathStr,
      segments: path,
      status: 'unchanged',
      leftValue: left,
      rightValue: right,
    });
    return out;
  }

  // Both arrays
  if (Array.isArray(left) && Array.isArray(right)) {
    const maxLen = Math.max(left.length, right.length);
    if (maxLen === 0) {
      out.push({
        path: pathStr,
        segments: path,
        status: 'unchanged',
        leftValue: left,
        rightValue: right,
      });
      return out;
    }
    for (let i = 0; i < maxLen; i++) {
      const childPath = [...path, i];
      if (i >= left.length) {
        out.push({
          path: formatJsonPath(childPath),
          segments: childPath,
          status: 'added',
          leftValue: undefined,
          rightValue: right[i],
        });
      } else if (i >= right.length) {
        out.push({
          path: formatJsonPath(childPath),
          segments: childPath,
          status: 'removed',
          leftValue: left[i],
          rightValue: undefined,
        });
      } else {
        diffJsonValues(left[i], right[i], childPath, out);
      }
    }
    return out;
  }

  // Both plain objects
  if (isPlainObject(left) && isPlainObject(right)) {
    const keys = Array.from(new Set([...Object.keys(left), ...Object.keys(right)])).sort((a, b) =>
      a.localeCompare(b),
    );
    if (keys.length === 0) {
      out.push({
        path: pathStr,
        segments: path,
        status: 'unchanged',
        leftValue: left,
        rightValue: right,
      });
      return out;
    }
    for (const key of keys) {
      const childPath = [...path, key];
      const hasLeft = Object.prototype.hasOwnProperty.call(left, key);
      const hasRight = Object.prototype.hasOwnProperty.call(right, key);
      if (!hasLeft && hasRight) {
        out.push({
          path: formatJsonPath(childPath),
          segments: childPath,
          status: 'added',
          leftValue: undefined,
          rightValue: right[key],
        });
      } else if (hasLeft && !hasRight) {
        out.push({
          path: formatJsonPath(childPath),
          segments: childPath,
          status: 'removed',
          leftValue: left[key],
          rightValue: undefined,
        });
      } else {
        diffJsonValues(left[key], right[key], childPath, out);
      }
    }
    return out;
  }

  // Primitives or mismatched types
  out.push({
    path: pathStr,
    segments: path,
    status: 'modified',
    leftValue: left,
    rightValue: right,
  });
  return out;
}

export function summarizeDiff(entries: DiffEntry[]): DiffSummary {
  const summary: DiffSummary = {
    added: 0,
    removed: 0,
    modified: 0,
    unchanged: 0,
    total: entries.length,
  };
  for (const entry of entries) {
    summary[entry.status] += 1;
  }
  return summary;
}

export function formatDiffValue(value: JsonValue | undefined): string {
  if (value === undefined) return '—';
  if (typeof value === 'string') return JSON.stringify(value);
  if (value === null) return 'null';
  if (typeof value === 'boolean' || typeof value === 'number') return String(value);
  return JSON.stringify(value);
}
