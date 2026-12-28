import React, { useMemo, useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Search,
  X,
  Copy,
  Check,
  Plus,
  Trash2,
  Pencil,
  AlertCircle,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react';
import {
  JsonPathSegment,
  JsonValue,
  addChildAtPath,
  collectSearchMatches,
  deleteAtPath,
  formatJsonPath,
  parseTypedValueInput,
  serializePathKey,
  setValueAtPath,
} from '../utils/jsonEngine';

interface JsonTreeViewProps {
  parsed: JsonValue | null;
  errorMessage: string | null;
  errorIsEmpty: boolean;
  onUpdateRoot: (next: JsonValue) => void;
  onLoadSample?: () => void;
  showQuotes?: boolean;
}

interface TreeNodeProps {
  nodeKey: string | number | null;
  value: JsonValue;
  path: JsonPathSegment[];
  depth: number;
  expandedPaths: Set<string>;
  selectedPathKey: string;
  matchedPaths: Set<string>;
  ancestorPaths: Set<string>;
  hasQuery: boolean;
  onToggle: (pathKey: string) => void;
  onSelect: (path: JsonPathSegment[]) => void;
  onUpdateValue: (path: JsonPathSegment[], next: JsonValue) => void;
  onDelete: (path: JsonPathSegment[]) => void;
  onAddChild: (path: JsonPathSegment[], key: string | null, value: JsonValue) => void;
  showQuotes: boolean;
}

function isContainer(value: JsonValue): value is Record<string, JsonValue> | JsonValue[] {
  return value !== null && typeof value === 'object';
}

const TreeNode: React.FC<TreeNodeProps> = ({
  nodeKey,
  value,
  path,
  depth,
  expandedPaths,
  selectedPathKey,
  matchedPaths,
  ancestorPaths,
  hasQuery,
  onToggle,
  onSelect,
  onUpdateValue,
  onDelete,
  onAddChild,
  showQuotes,
}) => {
  const pathKey = serializePathKey(path);
  const isSelected = selectedPathKey === pathKey;
  const isMatch = hasQuery && matchedPaths.has(pathKey);
  const isAncestor = hasQuery && ancestorPaths.has(pathKey);

  const [isEditing, setIsEditing] = useState(false);
  const [draftValue, setDraftValue] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newVal, setNewVal] = useState('');

  if (hasQuery && !isMatch && !isAncestor && depth > 0) {
    return null;
  }

  const container = isContainer(value);
  const isArray = Array.isArray(value);
  const entries: Array<[string | number, JsonValue]> = container
    ? isArray
      ? value.map((v, i) => [i, v])
      : Object.entries(value)
    : [];

  const isExpanded = container && (hasQuery ? isAncestor || isMatch || expandedPaths.has(pathKey) : expandedPaths.has(pathKey));

  const startEdit = () => {
    setDraftValue(typeof value === 'string' ? value : JSON.stringify(value));
    setIsEditing(true);
  };

  const commitEdit = () => {
    const parsedNext =
      typeof value === 'string' && !draftValue.startsWith('"') && !draftValue.startsWith('{') && !draftValue.startsWith('[')
        ? draftValue
        : parseTypedValueInput(draftValue);
    onUpdateValue(path, parsedNext);
    setIsEditing(false);
  };

  const commitAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedChild = newVal.trim() === '' ? '' : parseTypedValueInput(newVal);
    onAddChild(path, isArray ? null : newKey, parsedChild);
    setNewKey('');
    setNewVal('');
    setIsAdding(false);
    if (!expandedPaths.has(pathKey)) {
      onToggle(pathKey);
    }
  };

  const renderPrimitiveValue = () => {
    if (typeof value === 'string') {
      return (
        <span className="text-emerald-700 dark:text-emerald-300 break-all">
          {showQuotes ? `"${value}"` : value}
        </span>
      );
    }
    if (typeof value === 'number') {
      return <span className="text-amber-700 dark:text-amber-300 tabular-nums">{String(value)}</span>;
    }
    if (typeof value === 'boolean') {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onUpdateValue(path, !value);
          }}
          title="Click to toggle boolean"
          className="text-violet-700 dark:text-violet-300 font-medium hover:underline cursor-pointer"
        >
          {String(value)}
        </button>
      );
    }
    return <span className="text-rose-600 dark:text-rose-400 italic">null</span>;
  };

  return (
    <div role="treeitem" aria-expanded={container ? isExpanded : undefined}>
      <div
        onClick={() => onSelect(path)}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        className={`group tree-metrics flex items-start gap-1.5 pr-3 py-1 rounded-md transition-colors cursor-pointer ${
          isMatch
            ? 'bg-amber-100/80 dark:bg-amber-900/35'
            : isSelected
              ? 'bg-blue-50 dark:bg-blue-950/50'
              : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/50'
        }`}
      >
        {/* Expand chevron */}
        {container ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle(pathKey);
            }}
            aria-label={
              isExpanded
                ? `Collapse ${nodeKey === null ? 'root' : String(nodeKey)}`
                : `Expand ${nodeKey === null ? 'root' : String(nodeKey)}`
            }
            className="mt-[3px] w-4 h-4 shrink-0 flex items-center justify-center rounded text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
          >
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
        ) : (
          <span className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}

        {/* Key name */}
        {nodeKey !== null ? (
          <span className="shrink-0">
            <span
              className={
                typeof nodeKey === 'number'
                  ? 'text-slate-500 dark:text-slate-400 tabular-nums'
                  : 'text-sky-700 dark:text-sky-300 font-medium'
              }
            >
              {typeof nodeKey === 'number' ? `[${nodeKey}]` : showQuotes ? `"${nodeKey}"` : nodeKey}
            </span>
            <span className="text-slate-400 dark:text-slate-500 mr-1.5">:</span>
          </span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400 shrink-0 font-medium mr-1.5">root</span>
        )}

        {/* Value or container summary */}
        <div className="flex-1 min-w-0">
          {container ? (
            <span className="text-slate-500 dark:text-slate-400 select-none">
              {isExpanded
                ? isArray
                  ? `[${entries.length}]`
                  : `{${entries.length}}`
                : isArray
                  ? `[ ${entries.length === 1 ? '1 item' : `${entries.length} items`} ]`
                  : `{ ${entries.length === 1 ? '1 key' : `${entries.length} keys`} }`}
            </span>
          ) : isEditing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commitEdit();
              }}
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-1.5"
            >
              <input
                autoFocus
                type="text"
                aria-label={`Edit value for ${formatJsonPath(path)}`}
                value={draftValue}
                onChange={(e) => setDraftValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setIsEditing(false);
                }}
                onBlur={commitEdit}
                className="flex-1 min-w-[80px] px-1.5 py-0 text-[13px] leading-[20px] rounded border border-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none"
              />
            </form>
          ) : (
            <span onDoubleClick={startEdit}>{renderPrimitiveValue()}</span>
          )}
        </div>

        {/* Inline hover actions */}
        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
          {!container && !isEditing && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                startEdit();
              }}
              aria-label={`Edit ${formatJsonPath(path)}`}
              className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-700/80 cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
            </button>
          )}
          {container && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsAdding((prev) => !prev);
              }}
              aria-label={`Add item to ${formatJsonPath(path)}`}
              className="p-1 rounded text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-700/80 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
          )}
          {path.length > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(path);
              }}
              aria-label={`Delete ${formatJsonPath(path)}`}
              className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Add child inline form */}
      {container && isAdding && (
        <form
          onSubmit={commitAdd}
          style={{ paddingLeft: `${(depth + 1) * 16 + 24}px` }}
          className="flex flex-wrap items-center gap-1.5 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900/70"
        >
          {!isArray && (
            <input
              autoFocus
              type="text"
              placeholder="key"
              aria-label="New property key"
              value={newKey}
              onChange={(e) => setNewKey(e.target.value)}
              className="w-28 px-2 py-1 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
            />
          )}
          <input
            autoFocus={isArray}
            type="text"
            placeholder="value (e.g. true, 42, text)"
            aria-label="New value"
            value={newVal}
            onChange={(e) => setNewVal(e.target.value)}
            className="flex-1 min-w-[140px] px-2 py-1 font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="px-2.5 py-1 font-medium rounded bg-blue-600 text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => setIsAdding(false)}
            className="px-2 py-1 font-medium rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Children */}
      {container && isExpanded && (
        <div role="group">
          {entries.length === 0 ? (
            <div
              style={{ paddingLeft: `${(depth + 1) * 16 + 28}px` }}
              className="py-1 text-xs font-mono text-slate-400 dark:text-slate-500 italic"
            >
              empty {isArray ? 'array' : 'object'}
            </div>
          ) : (
            entries.map(([k, v]) => (
              <TreeNode
                key={`${pathKey}-${String(k)}`}
                nodeKey={k}
                value={v}
                path={[...path, k]}
                depth={depth + 1}
                expandedPaths={expandedPaths}
                selectedPathKey={selectedPathKey}
                matchedPaths={matchedPaths}
                ancestorPaths={ancestorPaths}
                hasQuery={hasQuery}
                onToggle={onToggle}
                onSelect={onSelect}
                onUpdateValue={onUpdateValue}
                onDelete={onDelete}
                onAddChild={onAddChild}
                showQuotes={showQuotes}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
};

function collectAllContainerPaths(node: JsonValue, path: JsonPathSegment[] = [], out: Set<string> = new Set()): Set<string> {
  if (isContainer(node)) {
    out.add(serializePathKey(path));
    if (Array.isArray(node)) {
      node.forEach((item, idx) => collectAllContainerPaths(item, [...path, idx], out));
    } else {
      Object.entries(node).forEach(([k, v]) => collectAllContainerPaths(v, [...path, k], out));
    }
  }
  return out;
}

export const JsonTreeView: React.FC<JsonTreeViewProps> = ({
  parsed,
  errorMessage,
  errorIsEmpty,
  onUpdateRoot,
  onLoadSample,
  showQuotes = true,
}) => {
  const [query, setQuery] = useState('');
  const [selectedPath, setSelectedPath] = useState<JsonPathSegment[]>([]);
  const [copiedPath, setCopiedPath] = useState(false);
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => new Set([serializePathKey([])]));

  // Auto-expand root and top-level containers whenever a brand new JSON object loads
  useEffect(() => {
    if (parsed !== null && expandedPaths.size <= 1) {
      const initial = new Set<string>([serializePathKey([])]);
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed)) {
          parsed.slice(0, 5).forEach((_, i) => initial.add(serializePathKey([i])));
        } else {
          Object.keys(parsed).forEach((k) => initial.add(serializePathKey([k])));
        }
      }
      setExpandedPaths(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed === null]);

  const { matchedPaths, ancestorPaths, matchCount } = useMemo(() => {
    if (parsed === null || !query.trim()) {
      return { matchedPaths: new Set<string>(), ancestorPaths: new Set<string>(), matchCount: 0 };
    }
    return collectSearchMatches(parsed, query);
  }, [parsed, query]);

  const hasQuery = query.trim().length > 0;
  const selectedPathStr = formatJsonPath(selectedPath);
  const selectedPathKey = serializePathKey(selectedPath);

  const handleToggle = (pathKey: string) => {
    setExpandedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(pathKey)) {
        next.delete(pathKey);
      } else {
        next.add(pathKey);
      }
      return next;
    });
  };

  const handleExpandAll = () => {
    if (parsed === null) return;
    setExpandedPaths(collectAllContainerPaths(parsed));
  };

  const handleCollapseAll = () => {
    setExpandedPaths(new Set([serializePathKey([])]));
  };

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(selectedPathStr);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1600);
    } catch {
      setCopiedPath(false);
    }
  };

  if (parsed === null) {
    return (
      <div className="flex flex-col items-center justify-center h-full px-6 text-center bg-white dark:bg-slate-950">
        <AlertCircle
          className={`w-8 h-8 mb-3 ${
            errorIsEmpty ? 'text-slate-400 dark:text-slate-600' : 'text-red-500 dark:text-red-400'
          }`}
          aria-hidden="true"
        />
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
          {errorIsEmpty ? 'No JSON to inspect' : 'Fix syntax to view tree'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
          {errorMessage ?? 'Enter valid JSON in the code editor to explore and edit it as a tree.'}
        </p>
        {errorIsEmpty && onLoadSample && (
          <button
            type="button"
            onClick={onLoadSample}
            className="mt-4 px-3.5 py-2 text-xs font-medium rounded-md bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer"
          >
            Load sample JSON
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0 bg-white dark:bg-slate-950">
      {/* Tree controls bar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search keys or values..."
            aria-label="Search tree keys or values"
            className="w-full pl-8 pr-16 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
          />
          {hasQuery && (
            <div className="flex items-center gap-1 absolute right-2 top-1/2 -translate-y-1/2">
              <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {matchCount}
              </span>
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleExpandAll}
          title="Expand all tree nodes"
          aria-label="Expand all tree nodes"
          className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <ChevronsUpDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleCollapseAll}
          title="Collapse all tree nodes"
          aria-label="Collapse all tree nodes"
          className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <ChevronsDownUp className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable tree */}
      <div
        role="tree"
        aria-label="JSON tree view"
        data-testid="json-tree-view"
        className="flex-1 min-h-0 overflow-auto py-2 px-1"
      >
        {hasQuery && matchCount === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            No keys or values match &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <TreeNode
            nodeKey={null}
            value={parsed}
            path={[]}
            depth={0}
            expandedPaths={expandedPaths}
            selectedPathKey={selectedPathKey}
            matchedPaths={matchedPaths}
            ancestorPaths={ancestorPaths}
            hasQuery={hasQuery}
            onToggle={handleToggle}
            onSelect={setSelectedPath}
            onUpdateValue={(p, next) => onUpdateRoot(setValueAtPath(parsed, p, next))}
            onDelete={(p) => {
              onUpdateRoot(deleteAtPath(parsed, p));
              setSelectedPath([]);
            }}
            onAddChild={(p, k, v) => onUpdateRoot(addChildAtPath(parsed, p, k, v))}
            showQuotes={showQuotes}
          />
        )}
      </div>

      {/* Selected path footer */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 shrink-0 text-xs">
        <span className="font-mono text-slate-600 dark:text-slate-300 truncate" title={selectedPathStr}>
          {selectedPathStr}
        </span>
        <button
          type="button"
          onClick={handleCopyPath}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedPath ? <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copiedPath ? 'Copied' : 'Copy path'}</span>
        </button>
      </div>
    </div>
  );
};
