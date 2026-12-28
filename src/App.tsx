import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Save, Search, Upload } from 'lucide-react';
import { Header, ViewMode } from './components/Header';
import { Toolbar } from './components/Toolbar';
import { SessionTabBar } from './components/SessionTabBar';
import { RequestBar } from './components/RequestBar';
import { CollectionSidebar } from './components/CollectionSidebar';
import { ExportCollectionModal } from './components/ExportCollectionModal';
import { JsonCodeEditor } from './components/JsonCodeEditor';
import { JsonTreeView } from './components/JsonTreeView';
import { JsonCompareView } from './components/JsonCompareView';
import { SendToUrlModal } from './components/SendToUrlModal';
import { AboutModal } from './components/AboutModal';
import { SettingsModal } from './components/SettingsModal';
import { ThemeCustomizationModal } from './components/ThemeCustomizationModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StatusBar } from './components/StatusBar';
import { JSON_SAMPLES } from './data/samples';
import {
  DEFAULT_THEME_PREFS,
  ThemePreferences,
  applyThemePreferences,
  getCodeLineHeightPx,
  parseThemePreferences,
  resolveIsDark,
} from './utils/themeSettings';
import { SharePayload, decodeSharePayloadFromHash } from './utils/urlShare';
import { importCollectionFromJson } from './utils/collectionExport';
import {
  HttpRequestConfig,
  HttpResponseResult,
  createDefaultHttpConfig,
} from './utils/httpRequest';
import {
  CodeSession,
  CompareSession,
  createCodeSession,
  createCompareSession,
  getNextSessionName,
  removeSessionById,
  renameSessionById,
} from './utils/sessions';
import {
  FoldRange,
  IndentOption,
  JsonValue,
  beautifyJson,
  computeJsonStats,
  formatAndSortJson,
  getIndentString,
  minifyJson,
  sanitizeFilename,
  validateJson,
} from './utils/jsonEngine';

const STORAGE_KEYS = {
  // Legacy keys (migrated on first load when session arrays are absent)
  content: 'json-workbench:content',
  filename: 'json-workbench:filename',
  compareLeft: 'json-workbench:compare-left',
  compareRight: 'json-workbench:compare-right',
  compareLeftName: 'json-workbench:compare-left-name',
  compareRightName: 'json-workbench:compare-right-name',
  // Multi-session keys & rolling backup cache
  codeSessions: 'json-workbench:code-sessions',
  activeCodeSession: 'json-workbench:active-code-session',
  compareSessions: 'json-workbench:compare-sessions',
  activeCompareSession: 'json-workbench:active-compare-session',
  sessionBackup: 'json-workbench:session-backup',
  lastCachedAt: 'json-workbench:last-cached-at',
  // Preferences
  theme: 'json-workbench:theme',
  themePrefs: 'json-workbench:theme-prefs',
  indent: 'json-workbench:indent',
  viewMode: 'json-workbench:view-mode',
  sidebarOpen: 'json-workbench:sidebar-open',
} as const;

const DEFAULT_COMPARE_RIGHT = JSON.stringify(
  {
    service: 'billing-gateway',
    environment: 'production',
    version: '2.5.0',
    container: {
      image: 'registry.example.com/billing-gateway:2.5.0',
      port: 8080,
      replicas: 4,
      healthcheck: {
        path: '/healthz',
        intervalSeconds: 15,
        timeoutSeconds: 3,
      },
    },
    features: {
      enableWebhooks: true,
      strictSchemaValidation: true,
      maintenanceMode: false,
      auditLogging: true,
    },
    allowedOrigins: [
      'https://app.example.com',
      'https://admin.example.com',
    ],
    rateLimits: {
      requestsPerMinute: 300,
      burst: 60,
    },
  },
  null,
  2,
);

const MAX_HISTORY = 50;

interface HistoryEntry {
  stack: string[];
  index: number;
}

function readInitialThemePrefs(): ThemePreferences {
  try {
    const rawPrefs = localStorage.getItem(STORAGE_KEYS.themePrefs);
    const legacy = localStorage.getItem(STORAGE_KEYS.theme);
    return parseThemePreferences(rawPrefs, legacy);
  } catch {
    return { ...DEFAULT_THEME_PREFS };
  }
}

function readInitialIndent(): IndentOption {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.indent);
    if (saved === '4') return 4;
    if (saved === 'tab') return 'tab';
  } catch {
    // ignore
  }
  return 2;
}

function readInitialViewMode(): ViewMode {
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.viewMode);
    if (saved === 'code' || saved === 'tree' || saved === 'compare') return saved;
    if (saved === 'split') return isNarrow ? 'code' : 'split';
  } catch {
    // ignore
  }
  return isNarrow ? 'code' : 'split';
}

function readInitialSidebarOpen(): boolean {
  const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.sidebarOpen);
    if (saved === '1') return !isNarrow;
    if (saved === '0') return false;
  } catch {
    // ignore
  }
  return !isNarrow;
}

interface SessionBackupSnapshot {
  savedAt: number;
  codeSessions: CodeSession[];
  activeCodeId: string;
  compareSessions: CompareSession[];
  activeCompareId: string;
}

function readInitialBackup(): SessionBackupSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.sessionBackup);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionBackupSnapshot;
    if (
      parsed &&
      Array.isArray(parsed.codeSessions) &&
      Array.isArray(parsed.compareSessions)
    ) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

function normalizeHttpConfig(raw: unknown, bodyTarget?: 'left' | 'right'): HttpRequestConfig {
  const fallback = createDefaultHttpConfig(bodyTarget);
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<HttpRequestConfig>;
  const method =
    obj.method === 'GET' ||
    obj.method === 'POST' ||
    obj.method === 'PUT' ||
    obj.method === 'PATCH' ||
    obj.method === 'DELETE'
      ? obj.method
      : fallback.method;
  const url = typeof obj.url === 'string' && obj.url.length > 0 ? obj.url : fallback.url;
  const headers = Array.isArray(obj.headers)
    ? obj.headers.filter(
        (h): h is HttpRequestConfig['headers'][number] =>
          Boolean(h) &&
          typeof h.id === 'string' &&
          typeof h.key === 'string' &&
          typeof h.value === 'string' &&
          typeof h.enabled === 'boolean',
      )
    : fallback.headers;
  const target =
    bodyTarget !== undefined
      ? obj.bodyTarget === 'left' || obj.bodyTarget === 'right'
        ? obj.bodyTarget
        : bodyTarget
      : undefined;
  return {
    method,
    url,
    headers,
    ...(target ? { bodyTarget: target } : {}),
  };
}

function readInitialCodeSessions(): CodeSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.codeSessions);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item, idx) =>
          createCodeSession({
            id: typeof item?.id === 'string' ? item.id : `code-migrated-${idx}`,
            name: typeof item?.name === 'string' && item.name.trim() ? item.name : `session-${idx + 1}.json`,
            content: typeof item?.content === 'string' ? item.content : JSON_SAMPLES[0].content,
            savedContent:
              typeof item?.savedContent === 'string'
                ? item.savedContent
                : typeof item?.content === 'string'
                  ? item.content
                  : JSON_SAMPLES[0].content,
            http: normalizeHttpConfig(item?.http),
          }),
        );
      }
    }
  } catch {
    // ignore corrupted storage
  }

  let legacyContent = JSON_SAMPLES[0].content;
  let legacyFilename = JSON_SAMPLES[0].filename;
  try {
    const savedContent = localStorage.getItem(STORAGE_KEYS.content);
    if (savedContent !== null) legacyContent = savedContent;
    const savedName = localStorage.getItem(STORAGE_KEYS.filename);
    if (savedName) legacyFilename = savedName;
  } catch {
    // ignore
  }

  return [
    createCodeSession({
      id: 'code-default',
      name: legacyFilename,
      content: legacyContent,
      savedContent: legacyContent,
    }),
  ];
}

function readInitialCompareSessions(defaultLeftContent: string): CompareSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.compareSessions);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item, idx) =>
          createCompareSession({
            id: typeof item?.id === 'string' ? item.id : `cmp-migrated-${idx}`,
            name: typeof item?.name === 'string' && item.name.trim() ? item.name : `Compare ${idx + 1}`,
            leftContent: typeof item?.leftContent === 'string' ? item.leftContent : defaultLeftContent,
            leftSaved:
              typeof item?.leftSaved === 'string'
                ? item.leftSaved
                : typeof item?.leftContent === 'string'
                  ? item.leftContent
                  : defaultLeftContent,
            leftName: typeof item?.leftName === 'string' ? item.leftName : 'staging-config.json',
            rightContent: typeof item?.rightContent === 'string' ? item.rightContent : DEFAULT_COMPARE_RIGHT,
            rightSaved:
              typeof item?.rightSaved === 'string'
                ? item.rightSaved
                : typeof item?.rightContent === 'string'
                  ? item.rightContent
                  : DEFAULT_COMPARE_RIGHT,
            rightName: typeof item?.rightName === 'string' ? item.rightName : 'production-config.json',
            http: normalizeHttpConfig(item?.http, 'right'),
          }),
        );
      }
    }
  } catch {
    // ignore corrupted storage
  }

  let leftContent = defaultLeftContent;
  let rightContent = DEFAULT_COMPARE_RIGHT;
  let leftName = 'staging-config.json';
  let rightName = 'production-config.json';
  try {
    const sl = localStorage.getItem(STORAGE_KEYS.compareLeft);
    if (sl !== null) leftContent = sl;
    const sr = localStorage.getItem(STORAGE_KEYS.compareRight);
    if (sr !== null) rightContent = sr;
    const sln = localStorage.getItem(STORAGE_KEYS.compareLeftName);
    if (sln) leftName = sln;
    const srn = localStorage.getItem(STORAGE_KEYS.compareRightName);
    if (srn) rightName = srn;
  } catch {
    // ignore
  }

  return [
    createCompareSession({
      id: 'cmp-default',
      name: 'Compare 1',
      leftContent,
      leftSaved: leftContent,
      leftName,
      rightContent,
      rightSaved: rightContent,
      rightName,
    }),
  ];
}

export default function App() {
  const initialCodeSessions = useMemo(() => readInitialCodeSessions(), []);
  const initialCompareSessions = useMemo(
    () => readInitialCompareSessions(initialCodeSessions[0]?.content ?? JSON_SAMPLES[0].content),
    [initialCodeSessions],
  );

  // Multi-session state: Code + Tree
  const [codeSessions, setCodeSessions] = useState<CodeSession[]>(initialCodeSessions);
  const [activeCodeId, setActiveCodeId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.activeCodeSession);
      if (saved && initialCodeSessions.some((s) => s.id === saved)) return saved;
    } catch {
      // ignore
    }
    return initialCodeSessions[0].id;
  });

  // Multi-session state: Compare
  const [compareSessions, setCompareSessions] = useState<CompareSession[]>(initialCompareSessions);
  const [activeCompareId, setActiveCompareId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.activeCompareSession);
      if (saved && initialCompareSessions.some((s) => s.id === saved)) return saved;
    } catch {
      // ignore
    }
    return initialCompareSessions[0].id;
  });

  // Per-session ephemeral state (history, collapsed blocks, last HTTP response)
  const [historiesById, setHistoriesById] = useState<Record<string, HistoryEntry>>(() => {
    const map: Record<string, HistoryEntry> = {};
    for (const s of initialCodeSessions) {
      map[s.id] = { stack: [s.content], index: 0 };
    }
    return map;
  });
  const [collapsedById, setCollapsedById] = useState<Record<string, Set<number>>>({});
  const [responsesById, setResponsesById] = useState<Record<string, HttpResponseResult | null>>({});

  const activeCodeSession =
    codeSessions.find((s) => s.id === activeCodeId) ?? codeSessions[0];
  const activeCompareSession =
    compareSessions.find((s) => s.id === activeCompareId) ?? compareSessions[0];

  const [codeSavedNotice, setCodeSavedNotice] = useState<string | null>(null);
  const [compareLeftSavedNotice, setCompareLeftSavedNotice] = useState<string | null>(null);
  const [compareRightSavedNotice, setCompareRightSavedNotice] = useState<string | null>(null);
  const codeUploadInputRef = useRef<HTMLInputElement | null>(null);

  const [themePrefs, setThemePrefs] = useState<ThemePreferences>(readInitialThemePrefs);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );
  const isDark = resolveIsDark(themePrefs.mode, systemPrefersDark);
  const [indent, setIndent] = useState<IndentOption>(readInitialIndent);
  const [viewMode, setViewMode] = useState<ViewMode>(readInitialViewMode);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(readInitialSidebarOpen);
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [importNotice, setImportNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [backupSnapshot, setBackupSnapshot] = useState<SessionBackupSnapshot | null>(
    readInitialBackup,
  );
  const [lastCachedAt, setLastCachedAt] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.lastCachedAt);
      return raw ? Number(raw) || null : null;
    } catch {
      return null;
    }
  });

  const [splitPercent, setSplitPercent] = useState<number>(52);
  const [isDraggingSplit, setIsDraggingSplit] = useState<boolean>(false);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [cursorLine, setCursorLine] = useState<number>(1);
  const [cursorColumn, setCursorColumn] = useState<number>(1);
  const [jumpToErrorTick, setJumpToErrorTick] = useState<number>(0);
  const [findTriggerTick, setFindTriggerTick] = useState<number>(0);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [aboutModalOpen, setAboutModalOpen] = useState<boolean>(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);
  const [themeModalOpen, setThemeModalOpen] = useState<boolean>(false);
  const [shortcutsModalOpen, setShortcutsModalOpen] = useState<boolean>(false);

  const foldRangesRef = useRef<Map<number, FoldRange>>(new Map());
  const [hasFoldableBlocks, setHasFoldableBlocks] = useState<boolean>(true);
  const workspaceRef = useRef<HTMLElement | null>(null);

  const content = activeCodeSession.content;
  const filename = activeCodeSession.name;
  const activeHistory = historiesById[activeCodeSession.id] ?? { stack: [content], index: 0 };
  const collapsedLines = collapsedById[activeCodeSession.id] ?? new Set<number>();

  // Automatically load shared JSON payload into a new session tab when opening a Send to URL link
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;
    let cancelled = false;
    decodeSharePayloadFromHash(hash).then((payload) => {
      if (cancelled || !payload) return;
      if (payload.mode === 'single') {
        const nextName = payload.filename ? sanitizeFilename(payload.filename) : 'shared.json';
        const sharedSession = createCodeSession({
          name: nextName,
          content: payload.content,
          savedContent: payload.content,
        });
        setCodeSessions((prev) => [...prev, sharedSession]);
        setActiveCodeId(sharedSession.id);
        setHistoriesById((prev) => ({
          ...prev,
          [sharedSession.id]: { stack: [payload.content], index: 0 },
        }));
        setNotice('Loaded from shared URL');
        setTimeout(() => setNotice((cur) => (cur === 'Loaded from shared URL' ? null : cur)), 3200);
      } else if (payload.mode === 'compare') {
        const sharedCompare = createCompareSession({
          name: 'Shared Compare',
          leftContent: payload.left,
          leftSaved: payload.left,
          leftName: payload.leftName ? sanitizeFilename(payload.leftName) : 'original.json',
          rightContent: payload.right,
          rightSaved: payload.right,
          rightName: payload.rightName ? sanitizeFilename(payload.rightName) : 'modified.json',
        });
        setCompareSessions((prev) => [...prev, sharedCompare]);
        setActiveCompareId(sharedCompare.id);
        setViewMode('compare');
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen to OS color scheme changes when Appearance mode is "system"
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Apply and persist theme preferences (mode, custom accent palette, editor font size)
  useEffect(() => {
    applyThemePreferences(themePrefs, isDark);
    try {
      localStorage.setItem(STORAGE_KEYS.themePrefs, JSON.stringify(themePrefs));
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [themePrefs, isDark]);

  // Persist multi-session tabs, view state, and cache timestamp so reopening browser restores everything
  useEffect(() => {
    const now = Date.now();
    try {
      localStorage.setItem(STORAGE_KEYS.codeSessions, JSON.stringify(codeSessions));
      localStorage.setItem(STORAGE_KEYS.activeCodeSession, activeCodeId);
      localStorage.setItem(STORAGE_KEYS.lastCachedAt, String(now));
    } catch {
      // ignore
    }
    setLastCachedAt(now);
  }, [codeSessions, activeCodeId]);

  useEffect(() => {
    const now = Date.now();
    try {
      localStorage.setItem(STORAGE_KEYS.compareSessions, JSON.stringify(compareSessions));
      localStorage.setItem(STORAGE_KEYS.activeCompareSession, activeCompareId);
      localStorage.setItem(STORAGE_KEYS.lastCachedAt, String(now));
    } catch {
      // ignore
    }
    setLastCachedAt(now);
  }, [compareSessions, activeCompareId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.indent, String(indent));
    } catch {
      // ignore
    }
  }, [indent]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.viewMode, viewMode);
    } catch {
      // ignore
    }
  }, [viewMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.sidebarOpen, sidebarOpen ? '1' : '0');
    } catch {
      // ignore
    }
  }, [sidebarOpen]);

  // Keep split mode from being stuck on narrow viewports
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 768 && viewMode === 'split') {
        setViewMode('code');
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [viewMode]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 2200);
  }, []);

  const updateCodeSession = useCallback(
    (id: string, updater: (session: CodeSession) => CodeSession) => {
      setCodeSessions((prev) => prev.map((s) => (s.id === id ? updater(s) : s)));
    },
    [],
  );

  const updateCompareSession = useCallback(
    (id: string, updater: (session: CompareSession) => CompareSession) => {
      setCompareSessions((prev) => prev.map((s) => (s.id === id ? updater(s) : s)));
    },
    [],
  );

  const setCollapsedForActive = useCallback(
    (updater: (prev: Set<number>) => Set<number>) => {
      const id = activeCodeSession.id;
      setCollapsedById((prev) => ({
        ...prev,
        [id]: updater(prev[id] ?? new Set<number>()),
      }));
    },
    [activeCodeSession.id],
  );

  const commitChange = useCallback(
    (next: string, resetFolds = false) => {
      const id = activeCodeSession.id;
      updateCodeSession(id, (s) => ({ ...s, content: next }));
      if (resetFolds) {
        setCollapsedById((prev) => ({ ...prev, [id]: new Set<number>() }));
      }
      setHistoriesById((prev) => {
        const entry = prev[id] ?? { stack: [activeCodeSession.content], index: 0 };
        const sliced = entry.stack.slice(0, entry.index + 1);
        if (sliced[sliced.length - 1] === next) return prev;
        const appended = [...sliced, next];
        if (appended.length > MAX_HISTORY) {
          appended.shift();
          return { ...prev, [id]: { stack: appended, index: appended.length - 1 } };
        }
        return { ...prev, [id]: { stack: appended, index: appended.length - 1 } };
      });
    },
    [activeCodeSession.id, activeCodeSession.content, updateCodeSession],
  );

  const handleUndo = useCallback(() => {
    const id = activeCodeSession.id;
    const entry = historiesById[id];
    if (!entry || entry.index <= 0) return;
    const prevIdx = entry.index - 1;
    const prevContent = entry.stack[prevIdx];
    setHistoriesById((prev) => ({
      ...prev,
      [id]: { ...entry, index: prevIdx },
    }));
    updateCodeSession(id, (s) => ({ ...s, content: prevContent }));
    setCollapsedById((prev) => ({ ...prev, [id]: new Set<number>() }));
  }, [activeCodeSession.id, historiesById, updateCodeSession]);

  const handleRedo = useCallback(() => {
    const id = activeCodeSession.id;
    const entry = historiesById[id];
    if (!entry || entry.index >= entry.stack.length - 1) return;
    const nextIdx = entry.index + 1;
    const nextContent = entry.stack[nextIdx];
    setHistoriesById((prev) => ({
      ...prev,
      [id]: { ...entry, index: nextIdx },
    }));
    updateCodeSession(id, (s) => ({ ...s, content: nextContent }));
    setCollapsedById((prev) => ({ ...prev, [id]: new Set<number>() }));
  }, [activeCodeSession.id, historiesById, updateCodeSession]);

  // Code tab CRUD
  const handleAddCodeTab = useCallback(() => {
    const nextName = getNextSessionName(
      codeSessions.map((s) => s.name),
      'session-',
      '.json',
    );
    const created = createCodeSession({ name: nextName, content: '{\n  \n}' });
    setCodeSessions((prev) => [...prev, created]);
    setActiveCodeId(created.id);
    setHistoriesById((prev) => ({
      ...prev,
      [created.id]: { stack: [created.content], index: 0 },
    }));
  }, [codeSessions]);

  const saveBackupSnapshot = useCallback(() => {
    const snapshot: SessionBackupSnapshot = {
      savedAt: Date.now(),
      codeSessions,
      activeCodeId,
      compareSessions,
      activeCompareId,
    };
    setBackupSnapshot(snapshot);
    try {
      localStorage.setItem(STORAGE_KEYS.sessionBackup, JSON.stringify(snapshot));
    } catch {
      // ignore
    }
  }, [codeSessions, activeCodeId, compareSessions, activeCompareId]);

  const handleDownloadSessionBackup = useCallback(() => {
    const payload = {
      format: 'json-workbench-session-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      themePreferences: themePrefs,
      indent,
      viewMode,
      activeCodeId,
      activeCompareId,
      codeSessions,
      compareSessions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    link.download = `json-workbench-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    saveBackupSnapshot();
    showNotice('Downloaded session backup');
  }, [
    themePrefs,
    indent,
    viewMode,
    activeCodeId,
    activeCompareId,
    codeSessions,
    compareSessions,
    saveBackupSnapshot,
    showNotice,
  ]);

  const handleRestoreBackup = useCallback(() => {
    if (!backupSnapshot || backupSnapshot.codeSessions.length === 0) return;
    setCodeSessions(backupSnapshot.codeSessions);
    setActiveCodeId(
      backupSnapshot.codeSessions.some((s) => s.id === backupSnapshot.activeCodeId)
        ? backupSnapshot.activeCodeId
        : backupSnapshot.codeSessions[0].id,
    );
    if (backupSnapshot.compareSessions.length > 0) {
      setCompareSessions(backupSnapshot.compareSessions);
      setActiveCompareId(
        backupSnapshot.compareSessions.some((s) => s.id === backupSnapshot.activeCompareId)
          ? backupSnapshot.activeCompareId
          : backupSnapshot.compareSessions[0].id,
      );
    }
    const restoredHistories: Record<string, HistoryEntry> = {};
    for (const s of backupSnapshot.codeSessions) {
      restoredHistories[s.id] = { stack: [s.content], index: 0 };
    }
    setHistoriesById(restoredHistories);
    setImportNotice({ ok: true, text: 'Restored cached session backup' });
    setTimeout(() => setImportNotice(null), 2600);
  }, [backupSnapshot]);

  const handleImportCollectionFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = importCollectionFromJson(text);
      if (!result.ok) {
        setImportNotice({ ok: false, text: result.error });
        setTimeout(() => setImportNotice(null), 4000);
        return;
      }
      saveBackupSnapshot();
      if (result.codeSessions.length > 0) {
        setCodeSessions((prev) => [...prev, ...result.codeSessions]);
        setActiveCodeId(result.codeSessions[0].id);
        setHistoriesById((prev) => {
          const next = { ...prev };
          for (const s of result.codeSessions) {
            next[s.id] = { stack: [s.content], index: 0 };
          }
          return next;
        });
      }
      if (result.compareSessions.length > 0) {
        setCompareSessions((prev) => [...prev, ...result.compareSessions]);
        setActiveCompareId(result.compareSessions[0].id);
      }
      const total = result.codeSessions.length + result.compareSessions.length;
      setImportNotice({
        ok: true,
        text: `Imported ${total} item${total === 1 ? '' : 's'} (${result.sourceLabel})`,
      });
      setTimeout(() => setImportNotice(null), 3200);
    };
    reader.readAsText(file);
  }, [saveBackupSnapshot]);

  const handleCloseCodeTab = useCallback(
    (id: string) => {
      saveBackupSnapshot();
      const result = removeSessionById(codeSessions, activeCodeId, id, () =>
        createCodeSession({ name: 'session-1.json', content: '{\n  \n}' }),
      );
      setCodeSessions(result.sessions);
      setActiveCodeId(result.activeId);
      setResponsesById((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    [codeSessions, activeCodeId, saveBackupSnapshot],
  );

  const handleRenameCodeTab = useCallback((id: string, nextName: string) => {
    setCodeSessions((prev) => renameSessionById(prev, id, nextName));
  }, []);

  // Compare tab CRUD
  const handleAddCompareTab = useCallback(() => {
    const nextName = getNextSessionName(
      compareSessions.map((s) => s.name),
      'Compare ',
    );
    const created = createCompareSession({
      name: nextName,
      leftContent: '{\n  \n}',
      rightContent: '{\n  \n}',
      leftName: 'original.json',
      rightName: 'modified.json',
    });
    setCompareSessions((prev) => [...prev, created]);
    setActiveCompareId(created.id);
  }, [compareSessions]);

  const handleCloseCompareTab = useCallback(
    (id: string) => {
      saveBackupSnapshot();
      const result = removeSessionById(compareSessions, activeCompareId, id, () =>
        createCompareSession({
          name: 'Compare 1',
          leftContent: '{\n  \n}',
          rightContent: '{\n  \n}',
          leftName: 'original.json',
          rightName: 'modified.json',
        }),
      );
      setCompareSessions(result.sessions);
      setActiveCompareId(result.activeId);
      setResponsesById((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    [compareSessions, activeCompareId, saveBackupSnapshot],
  );

  const handleRenameCompareTab = useCallback((id: string, nextName: string) => {
    setCompareSessions((prev) => renameSessionById(prev, id, nextName));
  }, []);

  // Save handlers
  const handleSaveCode = useCallback(() => {
    const id = activeCodeSession.id;
    updateCodeSession(id, (s) => ({ ...s, savedContent: s.content }));
    setCodeSavedNotice('Saved');
    setTimeout(() => setCodeSavedNotice((cur) => (cur === 'Saved' ? null : cur)), 2000);
  }, [activeCodeSession.id, updateCodeSession]);

  const handleSaveCompareLeft = useCallback(() => {
    const id = activeCompareSession.id;
    updateCompareSession(id, (s) => ({ ...s, leftSaved: s.leftContent }));
    setCompareLeftSavedNotice('Saved');
    setTimeout(() => setCompareLeftSavedNotice((cur) => (cur === 'Saved' ? null : cur)), 2000);
  }, [activeCompareSession.id, updateCompareSession]);

  const handleSaveCompareRight = useCallback(() => {
    const id = activeCompareSession.id;
    updateCompareSession(id, (s) => ({ ...s, rightSaved: s.rightContent }));
    setCompareRightSavedNotice('Saved');
    setTimeout(() => setCompareRightSavedNotice((cur) => (cur === 'Saved' ? null : cur)), 2000);
  }, [activeCompareSession.id, updateCompareSession]);

  // Global Undo/Redo and Save shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (viewMode === 'compare') {
          handleSaveCompareLeft();
          handleSaveCompareRight();
        } else {
          handleSaveCode();
        }
        return;
      }
      if (viewMode === 'compare') return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (document.activeElement instanceof HTMLInputElement) return;
        e.preventDefault();
        handleUndo();
      } else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) {
        if (document.activeElement instanceof HTMLInputElement) return;
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleSaveCode, handleSaveCompareLeft, handleSaveCompareRight, viewMode]);

  const validation = useMemo(() => validateJson(content), [content]);
  const parsed = validation.ok ? validation.value : null;
  const stats = useMemo(() => computeJsonStats(content, parsed), [content, parsed]);

  // Resizable split drag handler
  useEffect(() => {
    if (!isDraggingSplit) return;
    const onMove = (e: MouseEvent) => {
      const rect = workspaceRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.max(25, Math.min(75, pct)));
    };
    const onUp = () => setIsDraggingSplit(false);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDraggingSplit]);

  const handleBeautify = () => {
    if (!validation.ok) return;
    commitChange(beautifyJson(content, indent), true);
    showNotice('Formatted JSON');
  };

  const handleMinify = () => {
    if (!validation.ok) return;
    commitChange(minifyJson(content), true);
    showNotice('Minified to single line');
  };

  const handleSortKeys = () => {
    if (!validation.ok) return;
    commitChange(formatAndSortJson(content, indent), true);
    showNotice('Sorted keys alphabetically');
  };

  const handleCollapseAll = () => {
    const keys = Array.from(foldRangesRef.current.keys());
    if (keys.length === 0) return;
    const nested = keys.filter((k) => k > 0);
    setCollapsedForActive(() => new Set(nested.length > 0 ? nested : keys));
  };

  const handleExpandAll = () => {
    setCollapsedForActive(() => new Set());
  };

  const handleToggleFold = (lineIndex: number) => {
    setCollapsedForActive((prev) => {
      const next = new Set(prev);
      if (next.has(lineIndex)) {
        next.delete(lineIndex);
      } else {
        next.add(lineIndex);
      }
      return next;
    });
  };

  const handleFoldRangesChange = useCallback((ranges: Map<number, FoldRange>) => {
    foldRangesRef.current = ranges;
    setHasFoldableBlocks(ranges.size > 0);
  }, []);

  const handleUpdateFromTree = (nextValue: JsonValue) => {
    const formatted = JSON.stringify(nextValue, null, getIndentString(indent));
    commitChange(formatted, false);
  };

  const handleCopy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showNotice('Clipboard access unavailable');
    }
  };

  const handleExport = () => {
    const isCompareView = viewMode === 'compare';
    const exportContent = isCompareView
      ? activeCompareSession.http.bodyTarget === 'left'
        ? activeCompareSession.leftContent
        : activeCompareSession.rightContent
      : content;
    const exportName = isCompareView
      ? activeCompareSession.http.bodyTarget === 'left'
        ? activeCompareSession.leftName
        : activeCompareSession.rightName
      : filename;
    if (!exportContent.trim()) return;
    const safeName = sanitizeFilename(exportName);
    const blob = new Blob([exportContent], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice(`Exported ${safeName}`);
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const cleanName = sanitizeFilename(file.name);
      const id = activeCodeSession.id;
      updateCodeSession(id, (s) => ({
        ...s,
        name: cleanName,
        content: text,
        savedContent: text,
      }));
      setHistoriesById((prev) => ({
        ...prev,
        [id]: { stack: [text], index: 0 },
      }));
      setCollapsedById((prev) => ({ ...prev, [id]: new Set<number>() }));
      showNotice(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleUploadCompareFile = (side: 'left' | 'right', file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const cleanName = sanitizeFilename(file.name);
      const id = activeCompareSession.id;
      if (side === 'left') {
        updateCompareSession(id, (s) => ({
          ...s,
          leftContent: text,
          leftSaved: text,
          leftName: cleanName,
        }));
        setCompareLeftSavedNotice('Uploaded');
        setTimeout(() => setCompareLeftSavedNotice((cur) => (cur === 'Uploaded' ? null : cur)), 2000);
      } else {
        updateCompareSession(id, (s) => ({
          ...s,
          rightContent: text,
          rightSaved: text,
          rightName: cleanName,
        }));
        setCompareRightSavedNotice('Uploaded');
        setTimeout(() => setCompareRightSavedNotice((cur) => (cur === 'Uploaded' ? null : cur)), 2000);
      }
    };
    reader.readAsText(file);
  };

  const handleSelectSample = (sampleId: string) => {
    const sample = JSON_SAMPLES.find((s) => s.id === sampleId);
    if (!sample) return;
    const id = activeCodeSession.id;
    updateCodeSession(id, (s) => ({
      ...s,
      name: sample.filename,
      content: sample.content,
      savedContent: sample.content,
    }));
    setHistoriesById((prev) => ({
      ...prev,
      [id]: { stack: [sample.content], index: 0 },
    }));
    setCollapsedById((prev) => ({ ...prev, [id]: new Set<number>() }));
    showNotice(`Loaded ${sample.label}`);
  };

  const handleOpenSampleInNewTab = (sampleId: string) => {
    const sample = JSON_SAMPLES.find((s) => s.id === sampleId);
    if (!sample) return;
    const created = createCodeSession({
      name: sample.filename,
      content: sample.content,
      savedContent: sample.content,
    });
    setCodeSessions((prev) => [...prev, created]);
    setActiveCodeId(created.id);
    setHistoriesById((prev) => ({
      ...prev,
      [created.id]: { stack: [sample.content], index: 0 },
    }));
    if (viewMode === 'compare') {
      setViewMode(window.innerWidth < 768 ? 'code' : 'split');
    }
    if (window.innerWidth < 768) setSidebarOpen(false);
    showNotice(`Opened ${sample.label}`);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      if (viewMode === 'compare') {
        handleUploadCompareFile('right', file);
      } else {
        handleImportFile(file);
      }
    }
  };

  const isCodeDirty = activeCodeSession.content !== activeCodeSession.savedContent;
  const isCompareLeftDirty = activeCompareSession.leftContent !== activeCompareSession.leftSaved;
  const isCompareRightDirty = activeCompareSession.rightContent !== activeCompareSession.rightSaved;

  const isCompare = viewMode === 'compare';
  const showCode = viewMode === 'code' || viewMode === 'split';
  const showTree = viewMode === 'tree' || viewMode === 'split';

  const compareBodyTarget = activeCompareSession.http.bodyTarget ?? 'right';
  const compareRequestBody =
    compareBodyTarget === 'left'
      ? activeCompareSession.leftContent
      : activeCompareSession.rightContent;

  const sharePayload: SharePayload | null = useMemo(() => {
    if (!shareModalOpen) return null;
    if (isCompare) {
      return {
        mode: 'compare',
        left: activeCompareSession.leftContent,
        right: activeCompareSession.rightContent,
        leftName: activeCompareSession.leftName,
        rightName: activeCompareSession.rightName,
      };
    }
    return {
      mode: 'single',
      content,
      filename,
    };
  }, [shareModalOpen, isCompare, activeCompareSession, content, filename]);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={handleDrop}
      className="h-screen w-full flex flex-col overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
    >
      <Header
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        isDark={isDark}
        onToggleTheme={() =>
          setThemePrefs((prev) => ({
            ...prev,
            mode: isDark ? 'light' : 'dark',
          }))
        }
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onSaveLocal={() => {
          if (isCompare) {
            handleSaveCompareLeft();
            handleSaveCompareRight();
          } else {
            handleSaveCode();
          }
        }}
        onExportDisk={handleExport}
        onExportCollection={() => setExportModalOpen(true)}
        onSendToUrl={() => setShareModalOpen(true)}
        onOpenAbout={() => setAboutModalOpen(true)}
        onOpenSettings={() => setSettingsModalOpen(true)}
        canExport={
          isCompare
            ? activeCompareSession.leftContent.trim().length > 0 ||
              activeCompareSession.rightContent.trim().length > 0
            : content.trim().length > 0
        }
      />

      {/* Insomnia-style shell: collapsible left collections sidebar + workspace column */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <CollectionSidebar
          open={sidebarOpen}
          isCompareView={isCompare}
          codeSessions={codeSessions}
          activeCodeId={activeCodeSession.id}
          compareSessions={compareSessions}
          activeCompareId={activeCompareSession.id}
          samples={JSON_SAMPLES}
          lastCachedAt={lastCachedAt}
          hasBackupSnapshot={backupSnapshot !== null}
          importNotice={importNotice}
          onClose={() => setSidebarOpen(false)}
          onSelectCodeSession={(id) => {
            setActiveCodeId(id);
            if (isCompare) {
              setViewMode(window.innerWidth < 768 ? 'code' : 'split');
            }
            if (window.innerWidth < 768) setSidebarOpen(false);
          }}
          onAddCodeSession={() => {
            handleAddCodeTab();
            if (isCompare) {
              setViewMode(window.innerWidth < 768 ? 'code' : 'split');
            }
            if (window.innerWidth < 768) setSidebarOpen(false);
          }}
          onDeleteCodeSession={handleCloseCodeTab}
          onSelectCompareSession={(id) => {
            setActiveCompareId(id);
            setViewMode('compare');
            if (window.innerWidth < 768) setSidebarOpen(false);
          }}
          onAddCompareSession={() => {
            handleAddCompareTab();
            setViewMode('compare');
            if (window.innerWidth < 768) setSidebarOpen(false);
          }}
          onDeleteCompareSession={handleCloseCompareTab}
          onOpenSample={handleOpenSampleInNewTab}
          onImportCollectionFile={handleImportCollectionFile}
          onOpenExportModal={() => setExportModalOpen(true)}
          onRestoreBackup={handleRestoreBackup}
        />

        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* Multi-session tab bar (separate tab lists for Code+Tree vs Compare) */}
          {isCompare ? (
            <SessionTabBar
              tabs={compareSessions.map((s) => ({
                id: s.id,
                name: s.name,
                dirty: s.leftContent !== s.leftSaved || s.rightContent !== s.rightSaved,
              }))}
              activeId={activeCompareSession.id}
              ariaLabel="Compare session tabs"
              addButtonLabel="New compare tab"
              onSelect={setActiveCompareId}
              onAdd={handleAddCompareTab}
              onClose={handleCloseCompareTab}
              onRename={handleRenameCompareTab}
            />
          ) : (
            <SessionTabBar
              tabs={codeSessions.map((s) => ({
                id: s.id,
                name: s.name,
                dirty: s.content !== s.savedContent,
              }))}
              activeId={activeCodeSession.id}
              ariaLabel="JSON session tabs"
              addButtonLabel="New JSON tab"
              onSelect={setActiveCodeId}
              onAdd={handleAddCodeTab}
              onClose={handleCloseCodeTab}
              onRename={handleRenameCodeTab}
            />
          )}

          {/* Insomnia-style HTTP request row per active tab */}
          {isCompare ? (
            <RequestBar
              sessionName={activeCompareSession.name}
              config={activeCompareSession.http}
              bodyContent={compareRequestBody}
              compareMode
              response={responsesById[activeCompareSession.id] ?? null}
              onConfigChange={(http) =>
                updateCompareSession(activeCompareSession.id, (s) => ({ ...s, http }))
              }
              onResponseChange={(resp) =>
                setResponsesById((prev) => ({ ...prev, [activeCompareSession.id]: resp }))
              }
              onLoadResponseIntoEditor={(jsonText) => {
                updateCompareSession(activeCompareSession.id, (s) =>
                  compareBodyTarget === 'left'
                    ? { ...s, leftContent: jsonText }
                    : { ...s, rightContent: jsonText },
                );
              }}
              loadResponseLabel={
                compareBodyTarget === 'left' ? 'Load to Original' : 'Load to Modified'
              }
            />
          ) : (
            <RequestBar
              sessionName={activeCodeSession.name}
              config={activeCodeSession.http}
              bodyContent={content}
              response={responsesById[activeCodeSession.id] ?? null}
              onConfigChange={(http) =>
                updateCodeSession(activeCodeSession.id, (s) => ({ ...s, http }))
              }
              onResponseChange={(resp) =>
                setResponsesById((prev) => ({ ...prev, [activeCodeSession.id]: resp }))
              }
              onLoadResponseIntoEditor={(jsonText) => {
                commitChange(jsonText, true);
                showNotice('Loaded response JSON');
              }}
              loadResponseLabel="Load to editor"
            />
          )}

          {/* Merged single-row Toolbar (no filename input; double-tap/double-click tab to rename) */}
          {!isCompare && (
            <Toolbar
              indent={indent}
              onIndentChange={setIndent}
              isValid={validation.ok}
              isEmpty={content.trim().length === 0}
              copied={copied}
              canUndo={activeHistory.index > 0}
              canRedo={activeHistory.index < activeHistory.stack.length - 1}
              hasFoldableBlocks={hasFoldableBlocks}
              onBeautify={handleBeautify}
              onMinify={handleMinify}
              onSortKeys={handleSortKeys}
              onCollapseAll={handleCollapseAll}
              onExpandAll={handleExpandAll}
              onCopy={handleCopy}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onClear={() => commitChange('', true)}
            />
          )}

          {/* Main workspace */}
          <main ref={workspaceRef} className="relative flex-1 min-h-0 flex overflow-hidden">
        {isCompare ? (
          <div className="flex-1 min-h-0 min-w-0">
            <JsonCompareView
              key={activeCompareSession.id}
              leftContent={activeCompareSession.leftContent}
              rightContent={activeCompareSession.rightContent}
              leftFilename={activeCompareSession.leftName}
              rightFilename={activeCompareSession.rightName}
              leftDirty={isCompareLeftDirty}
              rightDirty={isCompareRightDirty}
              leftSavedNotice={compareLeftSavedNotice}
              rightSavedNotice={compareRightSavedNotice}
              indent={indent}
              onLeftChange={(next) =>
                updateCompareSession(activeCompareSession.id, (s) => ({ ...s, leftContent: next }))
              }
              onRightChange={(next) =>
                updateCompareSession(activeCompareSession.id, (s) => ({ ...s, rightContent: next }))
              }
              onLeftUpload={(file) => handleUploadCompareFile('left', file)}
              onRightUpload={(file) => handleUploadCompareFile('right', file)}
              onLeftSave={handleSaveCompareLeft}
              onRightSave={handleSaveCompareRight}
              onSwap={() => {
                updateCompareSession(activeCompareSession.id, (s) => ({
                  ...s,
                  leftContent: s.rightContent,
                  rightContent: s.leftContent,
                  leftName: s.rightName,
                  rightName: s.leftName,
                  leftSaved: s.rightSaved,
                  rightSaved: s.leftSaved,
                }));
              }}
              onLoadFromCode={() => {
                updateCompareSession(activeCompareSession.id, (s) => ({
                  ...s,
                  leftContent: content,
                  leftName: filename,
                }));
              }}
            />
          </div>
        ) : (
          <>
            {showCode && (
              <section
                aria-label="JSON code editor pane"
                style={viewMode === 'split' ? { width: `${splitPercent}%` } : undefined}
                className={`h-full min-h-0 min-w-0 flex flex-col ${
                  viewMode === 'split' ? 'shrink-0' : 'flex-1'
                }`}
              >
                <div className="min-h-10 px-3 sm:px-4 py-1 flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-[12px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-700 dark:text-slate-200 font-semibold whitespace-nowrap">
                      Code
                    </span>
                    {codeSavedNotice ? (
                      <span role="status" className="text-emerald-700 dark:text-emerald-400 font-normal whitespace-nowrap">
                        {codeSavedNotice}
                      </span>
                    ) : notice ? (
                      <span role="status" className="text-blue-600 dark:text-blue-400 font-normal truncate">
                        {notice}
                      </span>
                    ) : isCodeDirty ? (
                      <span className="text-amber-700 dark:text-amber-400 font-normal whitespace-nowrap">
                        Unsaved
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setFindTriggerTick((t) => t + 1)}
                      aria-label="Find and replace"
                      title="Find and replace (Ctrl+F / Ctrl+H)"
                      className="h-7 w-7 inline-flex items-center justify-center rounded text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                    >
                      <Search className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <input
                      ref={codeUploadInputRef}
                      type="file"
                      accept=".json,application/json,text/plain"
                      aria-label="Upload JSON file into code editor"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          handleImportFile(file);
                          e.target.value = '';
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => codeUploadInputRef.current?.click()}
                      aria-label="Upload JSON file"
                      className="h-7 px-2.5 inline-flex items-center gap-1.5 rounded text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Upload</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveCode}
                      aria-label="Save JSON code"
                      title="Save changes (Ctrl+S)"
                      className={`h-7 px-2.5 inline-flex items-center gap-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                        isCodeDirty
                          ? 'bg-blue-600 text-white border-blue-600 hover:bg-blue-700'
                          : 'text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {codeSavedNotice ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>Save</span>
                    </button>
                  </div>
                </div>
                <div className="flex-1 min-h-0">
                  <JsonCodeEditor
                    key={activeCodeSession.id}
                    value={content}
                    onChange={(next) => commitChange(next, false)}
                    indent={indent}
                    errorLine={validation.ok ? null : validation.line}
                    errorMessage={validation.ok ? null : validation.message}
                    errorIsEmpty={!validation.ok && validation.isEmpty}
                    jumpToErrorTick={jumpToErrorTick}
                    collapsedLines={collapsedLines}
                    onToggleFold={handleToggleFold}
                    onUnfoldAllAndEdit={handleExpandAll}
                    onFoldRangesChange={handleFoldRangesChange}
                    onFormatRequest={handleBeautify}
                    findTriggerTick={findTriggerTick}
                    onCursorChange={(line, col) => {
                      setCursorLine(line);
                      setCursorColumn(col);
                    }}
                    lineHeightPx={getCodeLineHeightPx(themePrefs)}
                    wordWrap={themePrefs.wordWrap}
                    showLineNumbers={themePrefs.showLineNumbers}
                  />
                </div>
              </section>
            )}

            {/* Resizable divider */}
            {viewMode === 'split' && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Resize code and tree panes"
                onMouseDown={(e) => {
                  e.preventDefault();
                  setIsDraggingSplit(true);
                }}
                className={`w-1 shrink-0 cursor-col-resize bg-slate-200 dark:bg-slate-800 hover:bg-blue-500 dark:hover:bg-blue-500 transition-colors ${
                  isDraggingSplit ? 'bg-blue-500 dark:bg-blue-500' : ''
                }`}
              />
            )}

            {showTree && (
              <section
                aria-label="JSON tree view pane"
                className="flex-1 h-full min-h-0 min-w-0 flex flex-col"
              >
                <div className="min-h-10 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-[12px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                  <span className="text-slate-700 dark:text-slate-200 font-semibold">Tree view</span>
                  <span className="font-normal text-slate-400 dark:text-slate-500 hidden sm:inline">
                    Double-click values to edit
                  </span>
                </div>
                <div className="flex-1 min-h-0">
                  <JsonTreeView
                    parsed={parsed}
                    errorMessage={validation.ok ? null : validation.message}
                    errorIsEmpty={!validation.ok && validation.isEmpty}
                    onUpdateRoot={handleUpdateFromTree}
                    onLoadSample={() => handleSelectSample(JSON_SAMPLES[0].id)}
                    showQuotes={themePrefs.treeShowQuotes}
                  />
                </div>
              </section>
            )}
          </>
        )}

        {/* Drag-and-drop file overlay */}
        {isDraggingFile && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-blue-600/10 dark:bg-blue-500/15 backdrop-blur-[1px] border-2 border-dashed border-blue-500 pointer-events-none">
            <div className="px-6 py-4 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-slate-100">
              Drop a .json file to open it
            </div>
          </div>
        )}
          </main>

          {!isCompare && (
            <StatusBar
              isValid={validation.ok}
              isEmpty={!validation.ok && validation.isEmpty}
              errorLine={validation.ok ? null : validation.line}
              errorColumn={validation.ok ? null : validation.column}
              cursorLine={cursorLine}
              cursorColumn={cursorColumn}
              stats={stats}
              onJumpToError={() => {
                if (viewMode === 'tree') setViewMode('code');
                setJumpToErrorTick((t) => t + 1);
              }}
            />
          )}
        </div>
      </div>

      <SendToUrlModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        payload={sharePayload}
      />

      <ExportCollectionModal
        open={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        codeSessions={codeSessions}
        compareSessions={compareSessions}
      />

      <AboutModal
        open={aboutModalOpen}
        onClose={() => setAboutModalOpen(false)}
      />

      <SettingsModal
        open={settingsModalOpen}
        totalOpenTabs={codeSessions.length + compareSessions.length}
        historySnapshotCount={backupSnapshot ? 1 : 0}
        onOpenThemeSettings={() => {
          setSettingsModalOpen(false);
          setThemeModalOpen(true);
        }}
        onOpenShortcuts={() => {
          setSettingsModalOpen(false);
          setShortcutsModalOpen(true);
        }}
        onDownloadSessionBackup={handleDownloadSessionBackup}
        onClearSessionsOnly={() => {
          const sessionKeys = [
            STORAGE_KEYS.content,
            STORAGE_KEYS.filename,
            STORAGE_KEYS.compareLeft,
            STORAGE_KEYS.compareRight,
            STORAGE_KEYS.compareLeftName,
            STORAGE_KEYS.compareRightName,
            STORAGE_KEYS.codeSessions,
            STORAGE_KEYS.activeCodeSession,
            STORAGE_KEYS.compareSessions,
            STORAGE_KEYS.activeCompareSession,
            STORAGE_KEYS.sessionBackup,
            STORAGE_KEYS.lastCachedAt,
          ];
          try {
            for (const key of sessionKeys) localStorage.removeItem(key);
          } catch {
            // ignore
          }
          const freshCode = createCodeSession({
            name: JSON_SAMPLES[0].filename,
            content: JSON_SAMPLES[0].content,
            savedContent: JSON_SAMPLES[0].content,
          });
          const freshCompare = createCompareSession({
            name: 'Compare 1',
            leftContent: JSON_SAMPLES[0].content,
            leftSaved: JSON_SAMPLES[0].content,
            leftName: 'staging-config.json',
            rightContent: DEFAULT_COMPARE_RIGHT,
            rightSaved: DEFAULT_COMPARE_RIGHT,
            rightName: 'production-config.json',
          });
          setCodeSessions([freshCode]);
          setActiveCodeId(freshCode.id);
          setCompareSessions([freshCompare]);
          setActiveCompareId(freshCompare.id);
          setHistoriesById({ [freshCode.id]: { stack: [freshCode.content], index: 0 } });
          setCollapsedById({});
          setResponsesById({});
          setBackupSnapshot(null);
          setImportNotice(null);
          showNotice('Saved tabs cleared');
        }}
        onResetAllData={() => {
          try {
            const toDelete: string[] = [];
            for (let i = 0; i < localStorage.length; i += 1) {
              const key = localStorage.key(i);
              if (key && key.startsWith('json-workbench:')) toDelete.push(key);
            }
            for (const key of toDelete) localStorage.removeItem(key);
          } catch {
            // ignore
          }
          const freshCode = createCodeSession({
            name: JSON_SAMPLES[0].filename,
            content: JSON_SAMPLES[0].content,
            savedContent: JSON_SAMPLES[0].content,
          });
          const freshCompare = createCompareSession({
            name: 'Compare 1',
            leftContent: JSON_SAMPLES[0].content,
            leftSaved: JSON_SAMPLES[0].content,
            leftName: 'staging-config.json',
            rightContent: DEFAULT_COMPARE_RIGHT,
            rightSaved: DEFAULT_COMPARE_RIGHT,
            rightName: 'production-config.json',
          });
          const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
          setThemePrefs({ ...DEFAULT_THEME_PREFS });
          setIndent(2);
          setViewMode(isNarrow ? 'code' : 'split');
          setSidebarOpen(!isNarrow);
          setCodeSessions([freshCode]);
          setActiveCodeId(freshCode.id);
          setCompareSessions([freshCompare]);
          setActiveCompareId(freshCompare.id);
          setHistoriesById({ [freshCode.id]: { stack: [freshCode.content], index: 0 } });
          setCollapsedById({});
          setResponsesById({});
          setBackupSnapshot(null);
          setImportNotice(null);
          showNotice('All browser data reset');
        }}
        onClose={() => setSettingsModalOpen(false)}
      />

      <ThemeCustomizationModal
        open={themeModalOpen}
        isDark={isDark}
        themePrefs={themePrefs}
        indent={indent}
        onThemePrefsChange={setThemePrefs}
        onIndentChange={setIndent}
        onResetDefaults={() => showNotice('Theme reset to defaults')}
        onClose={() => setThemeModalOpen(false)}
      />

      <ShortcutsModal
        open={shortcutsModalOpen}
        onClose={() => setShortcutsModalOpen(false)}
      />
    </div>
  );
}
