import { HttpRequestConfig, createDefaultHttpConfig } from './httpRequest';

export interface CodeSession {
  id: string;
  name: string;
  content: string;
  savedContent: string;
  http: HttpRequestConfig;
}

export interface CompareSession {
  id: string;
  name: string;
  leftContent: string;
  leftSaved: string;
  leftName: string;
  rightContent: string;
  rightSaved: string;
  rightName: string;
  http: HttpRequestConfig;
}

export function createSessionId(prefix: 'code' | 'cmp'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getNextSessionName(existingNames: string[], prefix: string, ext = ''): string {
  const taken = new Set(existingNames.map((n) => n.toLowerCase()));
  let n = 1;
  while (taken.has(`${prefix}${n}${ext}`.toLowerCase())) {
    n += 1;
  }
  return `${prefix}${n}${ext}`;
}

export function createCodeSession(
  partial: Partial<CodeSession> & { name: string },
): CodeSession {
  const content = partial.content ?? '{\n  \n}';
  return {
    id: partial.id ?? createSessionId('code'),
    name: partial.name,
    content,
    savedContent: partial.savedContent ?? content,
    http: partial.http ?? createDefaultHttpConfig(),
  };
}

export function createCompareSession(
  partial: Partial<CompareSession> & { name: string },
): CompareSession {
  const leftContent = partial.leftContent ?? '{\n  \n}';
  const rightContent = partial.rightContent ?? '{\n  \n}';
  return {
    id: partial.id ?? createSessionId('cmp'),
    name: partial.name,
    leftContent,
    leftSaved: partial.leftSaved ?? leftContent,
    leftName: partial.leftName ?? 'original.json',
    rightContent,
    rightSaved: partial.rightSaved ?? rightContent,
    rightName: partial.rightName ?? 'modified.json',
    http: partial.http ?? createDefaultHttpConfig('right'),
  };
}

export function renameSessionById<T extends { id: string; name: string }>(
  sessions: T[],
  id: string,
  nextName: string,
): T[] {
  const trimmed = nextName.trim();
  if (!trimmed) return sessions;
  return sessions.map((s) => (s.id === id ? { ...s, name: trimmed } : s));
}

export function removeSessionById<T extends { id: string }>(
  sessions: T[],
  activeId: string,
  removeId: string,
  createFallback: () => T,
): { sessions: T[]; activeId: string } {
  const idx = sessions.findIndex((s) => s.id === removeId);
  if (idx === -1) {
    return { sessions, activeId };
  }

  if (sessions.length === 1) {
    const fallback = createFallback();
    return { sessions: [fallback], activeId: fallback.id };
  }

  const nextSessions = sessions.filter((s) => s.id !== removeId);
  if (activeId !== removeId) {
    return { sessions: nextSessions, activeId };
  }

  const nextIdx = Math.min(idx, nextSessions.length - 1);
  return { sessions: nextSessions, activeId: nextSessions[nextIdx].id };
}
