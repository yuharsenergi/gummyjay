export interface TextEditResult {
  text: string;
  selStart: number;
  selEnd: number;
}

export interface SearchMatch {
  start: number;
  end: number;
}

function getSelectedLineRange(text: string, selStart: number, selEnd: number) {
  const lines = text.split('\n');
  const clampedStart = Math.max(0, Math.min(selStart, text.length));
  const clampedEnd = Math.max(clampedStart, Math.min(selEnd, text.length));

  const startLine = text.slice(0, clampedStart).split('\n').length - 1;
  // If selection ends exactly at column 0 of a later line, don't include that trailing empty line
  const effectiveEnd =
    clampedEnd > clampedStart && text[clampedEnd - 1] === '\n' ? clampedEnd - 1 : clampedEnd;
  const endLine = text.slice(0, effectiveEnd).split('\n').length - 1;

  return { lines, startLine, endLine, clampedStart, clampedEnd };
}

function getLineStartOffset(lines: string[], lineIdx: number): number {
  let offset = 0;
  for (let i = 0; i < lineIdx; i++) {
    offset += lines[i].length + 1;
  }
  return offset;
}

export function moveLinesUp(text: string, selStart: number, selEnd: number): TextEditResult {
  const { lines, startLine, endLine, clampedStart, clampedEnd } = getSelectedLineRange(
    text,
    selStart,
    selEnd,
  );
  if (startLine <= 0) {
    return { text, selStart: clampedStart, selEnd: clampedEnd };
  }

  const above = lines[startLine - 1];
  const block = lines.slice(startLine, endLine + 1);
  const nextLines = [
    ...lines.slice(0, startLine - 1),
    ...block,
    above,
    ...lines.slice(endLine + 1),
  ];
  const shift = -(above.length + 1);

  return {
    text: nextLines.join('\n'),
    selStart: Math.max(0, clampedStart + shift),
    selEnd: Math.max(0, clampedEnd + shift),
  };
}

export function moveLinesDown(text: string, selStart: number, selEnd: number): TextEditResult {
  const { lines, startLine, endLine, clampedStart, clampedEnd } = getSelectedLineRange(
    text,
    selStart,
    selEnd,
  );
  if (endLine >= lines.length - 1) {
    return { text, selStart: clampedStart, selEnd: clampedEnd };
  }

  const below = lines[endLine + 1];
  const block = lines.slice(startLine, endLine + 1);
  const nextLines = [
    ...lines.slice(0, startLine),
    below,
    ...block,
    ...lines.slice(endLine + 2),
  ];
  const shift = below.length + 1;

  return {
    text: nextLines.join('\n'),
    selStart: clampedStart + shift,
    selEnd: clampedEnd + shift,
  };
}

export function duplicateLines(
  text: string,
  selStart: number,
  selEnd: number,
  direction: 'up' | 'down' = 'down',
): TextEditResult {
  const { lines, startLine, endLine, clampedStart, clampedEnd } = getSelectedLineRange(
    text,
    selStart,
    selEnd,
  );
  const block = lines.slice(startLine, endLine + 1);
  const blockCharLen = block.join('\n').length + 1;

  const nextLines = [
    ...lines.slice(0, startLine),
    ...block,
    ...block,
    ...lines.slice(endLine + 1),
  ];

  if (direction === 'down') {
    return {
      text: nextLines.join('\n'),
      selStart: clampedStart + blockCharLen,
      selEnd: clampedEnd + blockCharLen,
    };
  }

  return {
    text: nextLines.join('\n'),
    selStart: clampedStart,
    selEnd: clampedEnd,
  };
}

export function deleteSelectedLines(
  text: string,
  selStart: number,
  selEnd: number,
): TextEditResult {
  const { lines, startLine, endLine } = getSelectedLineRange(text, selStart, selEnd);
  if (startLine === 0 && endLine === lines.length - 1) {
    return { text: '', selStart: 0, selEnd: 0 };
  }

  const nextLines = [...lines.slice(0, startLine), ...lines.slice(endLine + 1)];
  const nextText = nextLines.join('\n');
  const cursorLine = Math.min(startLine, nextLines.length - 1);
  const cursorOffset = getLineStartOffset(nextLines, cursorLine);

  return {
    text: nextText,
    selStart: cursorOffset,
    selEnd: cursorOffset,
  };
}

export function findAllMatches(
  text: string,
  query: string,
  caseSensitive = false,
): SearchMatch[] {
  if (!query) return [];
  const haystack = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  const matches: SearchMatch[] = [];

  let fromIndex = 0;
  while (fromIndex <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, fromIndex);
    if (idx === -1) break;
    matches.push({ start: idx, end: idx + needle.length });
    fromIndex = idx + Math.max(1, needle.length);
  }
  return matches;
}

export function replaceAllMatches(
  text: string,
  query: string,
  replacement: string,
  caseSensitive = false,
): { text: string; count: number } {
  const matches = findAllMatches(text, query, caseSensitive);
  if (matches.length === 0) return { text, count: 0 };

  let out = '';
  let cursor = 0;
  for (const m of matches) {
    out += text.slice(cursor, m.start) + replacement;
    cursor = m.end;
  }
  out += text.slice(cursor);
  return { text: out, count: matches.length };
}

export function getOffsetForLine(text: string, targetLine: number): number {
  const lines = text.split('\n');
  const clamped = Math.max(1, Math.min(targetLine, lines.length));
  return getLineStartOffset(lines, clamped - 1);
}
