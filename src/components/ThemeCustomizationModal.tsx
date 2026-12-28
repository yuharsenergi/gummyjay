import React, { useEffect } from 'react';
import { Check, Moon, RotateCcw, Sun, X } from 'lucide-react';
import { IndentOption } from '../utils/jsonEngine';
import {
  ACCENT_PRESETS,
  DARK_THEME_PRESETS,
  DEFAULT_THEME_PREFS,
  LIGHT_THEME_PRESETS,
  ThemePreferences,
  TreeFontFamily,
  getThemeAccentHex,
} from '../utils/themeSettings';

interface ThemeCustomizationModalProps {
  open: boolean;
  isDark: boolean;
  themePrefs: ThemePreferences;
  indent: IndentOption;
  onThemePrefsChange: (next: ThemePreferences) => void;
  onIndentChange: (next: IndentOption) => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

function sliderBackground(value: number, min: number, max: number, isDark: boolean): string {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const track = isDark ? '#e2e8f0' : '#cbd5e1';
  return `linear-gradient(to right, var(--color-blue-500, #3b82f6) 0%, var(--color-blue-500, #3b82f6) ${pct}%, ${track} ${pct}%, ${track} 100%)`;
}

function formatIndentLabel(indent: IndentOption): string {
  if (indent === 'tab') return 'Tabs';
  return `${indent} spaces`;
}

function nextIndentOption(current: IndentOption): IndentOption {
  if (current === 2) return 4;
  if (current === 4) return 'tab';
  return 2;
}

export const ThemeCustomizationModal: React.FC<ThemeCustomizationModalProps> = ({
  open,
  isDark,
  themePrefs,
  indent,
  onThemePrefsChange,
  onIndentChange,
  onResetDefaults,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activeAccentHex = getThemeAccentHex(themePrefs);

  const fontFamilies: { id: TreeFontFamily; label: string }[] = [
    { id: 'sans', label: 'Sans' },
    { id: 'serif', label: 'Serif' },
    { id: 'mono', label: 'Mono' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <h2
              id="theme-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug"
            >
              Theme &amp; Editor Customization
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              All preferences are automatically saved in your local browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Theme Customization dialog"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-6">
          {/* Appearance Mode */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Appearance Mode
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                aria-pressed={isDark}
                onClick={() => onThemePrefsChange({ ...themePrefs, mode: 'dark' })}
                className={`h-10 px-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  isDark
                    ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>Dark Mode</span>
              </button>
              <button
                type="button"
                aria-pressed={!isDark}
                onClick={() => onThemePrefsChange({ ...themePrefs, mode: 'light' })}
                className={`h-10 px-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  !isDark
                    ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>Light Mode</span>
              </button>
            </div>
          </section>

          {/* Dark Theme Presets */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Dark Theme Presets
            </h3>
            <div className="space-y-2">
              {DARK_THEME_PRESETS.map((preset) => {
                const active = isDark && themePrefs.darkPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onThemePrefsChange({
                        ...themePrefs,
                        mode: 'dark',
                        darkPreset: preset.id,
                      })
                    }
                    className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-500/10'
                        : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5">
                        {preset.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-4 h-4 rounded-sm border border-slate-300/60 dark:border-white/15"
                            style={{ backgroundColor: hex }}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      {active && (
                        <Check
                          className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                      {preset.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Light Theme Presets */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Light Theme Presets
            </h3>
            <div className="space-y-2">
              {LIGHT_THEME_PRESETS.map((preset) => {
                const active = !isDark && themePrefs.lightPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onThemePrefsChange({
                        ...themePrefs,
                        mode: 'light',
                        lightPreset: preset.id,
                      })
                    }
                    className={`w-full p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-500/10'
                        : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-950/40 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-1.5">
                        {preset.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-4 h-4 rounded-sm border border-slate-300/80 dark:border-white/15"
                            style={{ backgroundColor: hex }}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                      {active && (
                        <Check
                          className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                      {preset.label}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Accent Color */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Accent Color
              </h3>
              <label
                title="Pick any custom accent color"
                className={`h-6 px-2 rounded-md border text-[11px] font-mono inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  themePrefs.accentPreset === 'custom'
                    ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-200'
                    : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <input
                  type="color"
                  aria-label="Custom accent color picker"
                  value={activeAccentHex}
                  onChange={(e) =>
                    onThemePrefsChange({
                      ...themePrefs,
                      accentPreset: 'custom',
                      customAccentHex: e.target.value,
                    })
                  }
                  className="w-3.5 h-3.5 rounded-sm border-0 bg-transparent p-0 cursor-pointer"
                />
                <span>{themePrefs.accentPreset === 'custom' ? activeAccentHex : 'Custom'}</span>
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const active = themePrefs.accentPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onThemePrefsChange({
                        ...themePrefs,
                        accentPreset: preset.id,
                        customAccentHex: preset.hex,
                      })
                    }
                    className={`h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-500/15 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: preset.hex }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Typography Sliders */}
          <section className="space-y-4">
            {/* Editor Font Size */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="slider-editor-font"
                  className="font-medium text-slate-600 dark:text-slate-300"
                >
                  Editor Font Size
                </label>
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-100">
                  {themePrefs.codeFontSize}px
                </span>
              </div>
              <input
                id="slider-editor-font"
                type="range"
                min={11}
                max={20}
                step={0.5}
                value={themePrefs.codeFontSize}
                onChange={(e) =>
                  onThemePrefsChange({ ...themePrefs, codeFontSize: Number(e.target.value) })
                }
                style={{ background: sliderBackground(themePrefs.codeFontSize, 11, 20, isDark) }}
                className="accent-slider"
              />
            </div>

            {/* Tree Font Size */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="slider-tree-font"
                  className="font-medium text-slate-600 dark:text-slate-300"
                >
                  Tree Font Size
                </label>
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-100">
                  {themePrefs.treeFontSize}px
                </span>
              </div>
              <input
                id="slider-tree-font"
                type="range"
                min={11}
                max={20}
                step={0.5}
                value={themePrefs.treeFontSize}
                onChange={(e) =>
                  onThemePrefsChange({ ...themePrefs, treeFontSize: Number(e.target.value) })
                }
                style={{ background: sliderBackground(themePrefs.treeFontSize, 11, 20, isDark) }}
                className="accent-slider"
              />
            </div>

            {/* Line Height */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="slider-line-height"
                  className="font-medium text-slate-600 dark:text-slate-300"
                >
                  Line Height
                </label>
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-100">
                  {themePrefs.lineHeight.toFixed(2)}
                </span>
              </div>
              <input
                id="slider-line-height"
                type="range"
                min={1.2}
                max={2.0}
                step={0.05}
                value={themePrefs.lineHeight}
                onChange={(e) =>
                  onThemePrefsChange({ ...themePrefs, lineHeight: Number(e.target.value) })
                }
                style={{ background: sliderBackground(themePrefs.lineHeight, 1.2, 2.0, isDark) }}
                className="accent-slider"
              />
            </div>

            {/* Tree Font Family */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Tree Font Family
              </span>
              <div className="grid grid-cols-3 p-1 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-100 dark:bg-slate-950/50">
                {fontFamilies.map((opt) => {
                  const active = themePrefs.treeFontFamily === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onThemePrefsChange({ ...themePrefs, treeFontFamily: opt.id })
                      }
                      className={`h-8 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <hr className="border-slate-200 dark:border-slate-800" />

          {/* 2x2 Editor & Tree Toggles */}
          <section className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              aria-pressed={themePrefs.wordWrap}
              onClick={() =>
                onThemePrefsChange({ ...themePrefs, wordWrap: !themePrefs.wordWrap })
              }
              className={`h-10 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                themePrefs.wordWrap
                  ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              Word Wrap: {themePrefs.wordWrap ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              aria-pressed={themePrefs.showLineNumbers}
              onClick={() =>
                onThemePrefsChange({
                  ...themePrefs,
                  showLineNumbers: !themePrefs.showLineNumbers,
                })
              }
              className={`h-10 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                themePrefs.showLineNumbers
                  ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              Line Nos: {themePrefs.showLineNumbers ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              aria-pressed={themePrefs.treeShowQuotes}
              onClick={() =>
                onThemePrefsChange({
                  ...themePrefs,
                  treeShowQuotes: !themePrefs.treeShowQuotes,
                })
              }
              className={`h-10 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                themePrefs.treeShowQuotes
                  ? 'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-200'
                  : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              Tree Quotes: {themePrefs.treeShowQuotes ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              onClick={() => onIndentChange(nextIndentOption(indent))}
              className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-950/40 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              Tab: {formatIndentLabel(indent)}
            </button>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 flex items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 shrink-0">
          <button
            type="button"
            onClick={() => {
              onThemePrefsChange({ ...DEFAULT_THEME_PREFS });
              onIndentChange(2);
              onResetDefaults();
            }}
            className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-9 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm font-medium text-white transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
