export type ThemeMode = 'light' | 'dark' | 'system';

export type DarkPresetId = 'obsidian' | 'midnight' | 'forest';
export type LightPresetId = 'paper' | 'sepia' | 'mist';

export type AccentPresetId =
  | 'indigo'
  | 'cobalt'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'custom';

export type TreeFontFamily = 'sans' | 'serif' | 'mono';

export interface SurfacePreset<T extends string = string> {
  id: T;
  label: string;
  description: string;
  swatches: [string, string, string];
  slateScale: Record<(typeof SLATE_KEYS)[number], string> | null;
}

export interface AccentPreset {
  id: Exclude<AccentPresetId, 'custom'>;
  label: string;
  hex: string;
}

const SLATE_KEYS = [
  '50',
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  '700',
  '800',
  '900',
  '950',
] as const;

const SHADE_KEYS = [
  '50',
  '100',
  '200',
  '300',
  '400',
  '500',
  '600',
  '700',
  '800',
  '900',
  '950',
] as const;

export const DARK_THEME_PRESETS: SurfacePreset<DarkPresetId>[] = [
  {
    id: 'obsidian',
    label: 'Obsidian Ink',
    description: 'Neutral dark slate inspired by Insomnia',
    swatches: ['#18181f', '#282836', '#f1f5f9'],
    slateScale: {
      '50': '#f8f8fc',
      '100': '#f0f0f7',
      '200': '#dfdff0',
      '300': '#c4c4d8',
      '400': '#9f9fb8',
      '500': '#787893',
      '600': '#52526b',
      '700': '#39394b',
      '800': '#282836',
      '900': '#1a1a23',
      '950': '#111117',
    },
  },
  {
    id: 'midnight',
    label: 'Midnight Code',
    description: 'Warm charcoal inspired by Postman Dark',
    swatches: ['#1c1c1c', '#2e2e2e', '#f5f5f4'],
    slateScale: {
      '50': '#f7f7f7',
      '100': '#f0f0f0',
      '200': '#e2e2e2',
      '300': '#cccccc',
      '400': '#a6a6a6',
      '500': '#828282',
      '600': '#5c5c5c',
      '700': '#424242',
      '800': '#303030',
      '900': '#212121',
      '950': '#161616',
    },
  },
  {
    id: 'forest',
    label: 'Forest Night',
    description: 'Soft charcoal green for low eye strain',
    swatches: ['#121a16', '#24332c', '#e8f0ec'],
    slateScale: {
      '50': '#f5f9f7',
      '100': '#ecf2ef',
      '200': '#dae4df',
      '300': '#bed0c7',
      '400': '#96afa3',
      '500': '#6f8b7e',
      '600': '#4a6458',
      '700': '#33473e',
      '800': '#24332c',
      '900': '#18221d',
      '950': '#101714',
    },
  },
];

export const LIGHT_THEME_PRESETS: SurfacePreset<LightPresetId>[] = [
  {
    id: 'paper',
    label: 'Crisp Paper',
    description: 'Crisp high-contrast white for daylight',
    swatches: ['#ffffff', '#f8fafc', '#0f172a'],
    slateScale: null,
  },
  {
    id: 'sepia',
    label: 'Warm Sepia',
    description: 'Soft warm parchment for relaxed reading',
    swatches: ['#fbf7ef', '#ece2d0', '#3c3226'],
    slateScale: {
      '50': '#f5efe3',
      '100': '#ece2d0',
      '200': '#dcd0b8',
      '300': '#c4b497',
      '400': '#96856a',
      '500': '#73634c',
      '600': '#584a37',
      '700': '#443828',
      '800': '#31281c',
      '900': '#231c13',
      '950': '#17120c',
    },
  },
  {
    id: 'mist',
    label: 'Slate Mist',
    description: 'Cool soft gray for long sessions',
    swatches: ['#f1f5f9', '#dbe3ec', '#1e293b'],
    slateScale: {
      '50': '#e7edf3',
      '100': '#dbe3ec',
      '200': '#c5d0dc',
      '300': '#a7b6c6',
      '400': '#7a8ca0',
      '500': '#5b6d82',
      '600': '#445569',
      '700': '#334155',
      '800': '#243040',
      '900': '#192330',
      '950': '#0f1722',
    },
  },
];

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'indigo', label: 'Indigo', hex: '#6366f1' },
  { id: 'cobalt', label: 'Cobalt', hex: '#2563eb' },
  { id: 'emerald', label: 'Emerald', hex: '#10b981' },
  { id: 'amber', label: 'Amber', hex: '#f59e0b' },
  { id: 'rose', label: 'Rose', hex: '#f43f5e' },
  { id: 'violet', label: 'Violet', hex: '#8b5cf6' },
];

export const CODE_FONT_SIZES = [12, 13, 14, 15, 16] as const;

export interface ThemePreferences {
  mode: ThemeMode;
  darkPreset: DarkPresetId;
  lightPreset: LightPresetId;
  accentPreset: AccentPresetId;
  customAccentHex: string;
  codeFontSize: number;
  treeFontSize: number;
  lineHeight: number;
  treeFontFamily: TreeFontFamily;
  wordWrap: boolean;
  showLineNumbers: boolean;
  treeShowQuotes: boolean;
}

export const DEFAULT_THEME_PREFS: ThemePreferences = {
  mode: 'system',
  darkPreset: 'obsidian',
  lightPreset: 'paper',
  accentPreset: 'cobalt',
  customAccentHex: '#2563eb',
  codeFontSize: 13,
  treeFontSize: 13,
  lineHeight: 1.65,
  treeFontFamily: 'mono',
  wordWrap: false,
  showLineNumbers: true,
  treeShowQuotes: true,
};

const HEX_RE = /^#?([0-9a-fA-F]{6})$/;

export function normalizeHexColor(input: string, fallback = '#2563eb'): string {
  const trimmed = input.trim();
  const match = HEX_RE.exec(trimmed);
  if (!match) return fallback;
  return `#${match[1].toLowerCase()}`;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHexColor(hex).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  weightB: number,
): string {
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a[0] * (1 - w) + b[0] * w,
    a[1] * (1 - w) + b[1] * w,
    a[2] * (1 - w) + b[2] * w,
  );
}

const WHITE: [number, number, number] = [255, 255, 255];
const NEAR_BLACK: [number, number, number] = [10, 15, 28];

export function generateAccentScale(baseHex: string): Record<(typeof SHADE_KEYS)[number], string> {
  const base = hexToRgb(baseHex);
  return {
    '50': mixRgb(base, WHITE, 0.92),
    '100': mixRgb(base, WHITE, 0.84),
    '200': mixRgb(base, WHITE, 0.68),
    '300': mixRgb(base, WHITE, 0.48),
    '400': mixRgb(base, WHITE, 0.28),
    '500': mixRgb(base, WHITE, 0.12),
    '600': normalizeHexColor(baseHex),
    '700': mixRgb(base, NEAR_BLACK, 0.16),
    '800': mixRgb(base, NEAR_BLACK, 0.3),
    '900': mixRgb(base, NEAR_BLACK, 0.45),
    '950': mixRgb(base, NEAR_BLACK, 0.68),
  };
}

export function getThemeAccentHex(prefs: ThemePreferences): string {
  if (prefs.accentPreset === 'custom') {
    return normalizeHexColor(prefs.customAccentHex, DEFAULT_THEME_PREFS.customAccentHex);
  }
  const found = ACCENT_PRESETS.find((p) => p.id === prefs.accentPreset);
  return found ? found.hex : DEFAULT_THEME_PREFS.customAccentHex;
}

export function resolveIsDark(mode: ThemeMode, systemPrefersDark: boolean): boolean {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return systemPrefersDark;
}

export function getCodeLineHeightPx(prefs: Pick<ThemePreferences, 'codeFontSize' | 'lineHeight'>): number {
  return Math.max(16, Math.round(prefs.codeFontSize * prefs.lineHeight));
}

export function getTreeLineHeightPx(prefs: Pick<ThemePreferences, 'treeFontSize' | 'lineHeight'>): number {
  return Math.max(16, Math.round(prefs.treeFontSize * prefs.lineHeight));
}

function clampStep(value: unknown, min: number, max: number, step: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  const clamped = Math.max(min, Math.min(max, num));
  const snapped = Math.round(clamped / step) * step;
  return Number(snapped.toFixed(2));
}

function mapLegacyAccent(raw: unknown): AccentPresetId {
  if (raw === 'blue') return 'cobalt';
  if (raw === 'teal') return 'emerald';
  const valid = new Set<AccentPresetId>([
    'indigo',
    'cobalt',
    'emerald',
    'amber',
    'rose',
    'violet',
    'custom',
  ]);
  return typeof raw === 'string' && valid.has(raw as AccentPresetId)
    ? (raw as AccentPresetId)
    : DEFAULT_THEME_PREFS.accentPreset;
}

export function parseThemePreferences(
  raw: string | null,
  legacyTheme?: string | null,
): ThemePreferences {
  const fallbackMode: ThemeMode =
    legacyTheme === 'dark' || legacyTheme === 'light' ? legacyTheme : 'system';

  if (!raw) {
    return { ...DEFAULT_THEME_PREFS, mode: fallbackMode };
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const mode: ThemeMode =
      parsed.mode === 'light' || parsed.mode === 'dark' || parsed.mode === 'system'
        ? parsed.mode
        : fallbackMode;

    const darkPreset: DarkPresetId =
      parsed.darkPreset === 'obsidian' ||
      parsed.darkPreset === 'midnight' ||
      parsed.darkPreset === 'forest'
        ? parsed.darkPreset
        : DEFAULT_THEME_PREFS.darkPreset;

    const lightPreset: LightPresetId =
      parsed.lightPreset === 'paper' ||
      parsed.lightPreset === 'sepia' ||
      parsed.lightPreset === 'mist'
        ? parsed.lightPreset
        : DEFAULT_THEME_PREFS.lightPreset;

    const accentPreset = mapLegacyAccent(parsed.accentPreset);

    const customAccentHex = normalizeHexColor(
      typeof parsed.customAccentHex === 'string' ? parsed.customAccentHex : '#2563eb',
    );

    const codeFontSize = clampStep(parsed.codeFontSize, 11, 20, 0.5, DEFAULT_THEME_PREFS.codeFontSize);
    const treeFontSize = clampStep(parsed.treeFontSize, 11, 20, 0.5, DEFAULT_THEME_PREFS.treeFontSize);
    const lineHeight = clampStep(parsed.lineHeight, 1.2, 2.0, 0.05, DEFAULT_THEME_PREFS.lineHeight);

    const treeFontFamily: TreeFontFamily =
      parsed.treeFontFamily === 'sans' ||
      parsed.treeFontFamily === 'serif' ||
      parsed.treeFontFamily === 'mono'
        ? parsed.treeFontFamily
        : DEFAULT_THEME_PREFS.treeFontFamily;

    return {
      mode,
      darkPreset,
      lightPreset,
      accentPreset,
      customAccentHex,
      codeFontSize,
      treeFontSize,
      lineHeight,
      treeFontFamily,
      wordWrap: typeof parsed.wordWrap === 'boolean' ? parsed.wordWrap : DEFAULT_THEME_PREFS.wordWrap,
      showLineNumbers:
        typeof parsed.showLineNumbers === 'boolean'
          ? parsed.showLineNumbers
          : DEFAULT_THEME_PREFS.showLineNumbers,
      treeShowQuotes:
        typeof parsed.treeShowQuotes === 'boolean'
          ? parsed.treeShowQuotes
          : DEFAULT_THEME_PREFS.treeShowQuotes,
    };
  } catch {
    return { ...DEFAULT_THEME_PREFS, mode: fallbackMode };
  }
}

export function getFontFamilyCss(family: TreeFontFamily): string {
  if (family === 'sans') return 'var(--font-sans)';
  if (family === 'serif') return 'Georgia, Cambria, "Times New Roman", Times, serif';
  return 'var(--font-mono)';
}

export function applyThemePreferences(prefs: ThemePreferences, isDark: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);

  const activeSurface = isDark
    ? DARK_THEME_PRESETS.find((p) => p.id === prefs.darkPreset) ?? DARK_THEME_PRESETS[0]
    : LIGHT_THEME_PRESETS.find((p) => p.id === prefs.lightPreset) ?? LIGHT_THEME_PRESETS[0];

  root.dataset.surfaceTheme = activeSurface.id;

  if (activeSurface.slateScale) {
    for (const shade of SLATE_KEYS) {
      root.style.setProperty(`--color-slate-${shade}`, activeSurface.slateScale[shade]);
    }
  } else {
    for (const shade of SLATE_KEYS) {
      root.style.removeProperty(`--color-slate-${shade}`);
    }
  }

  if (prefs.accentPreset === 'cobalt') {
    for (const shade of SHADE_KEYS) {
      root.style.removeProperty(`--color-blue-${shade}`);
    }
  } else {
    const scale = generateAccentScale(getThemeAccentHex(prefs));
    for (const shade of SHADE_KEYS) {
      root.style.setProperty(`--color-blue-${shade}`, scale[shade]);
    }
  }

  root.style.setProperty('--code-font-size', `${prefs.codeFontSize}px`);
  root.style.setProperty('--code-line-height', `${getCodeLineHeightPx(prefs)}px`);
  root.style.setProperty('--tree-font-size', `${prefs.treeFontSize}px`);
  root.style.setProperty('--tree-line-height', `${getTreeLineHeightPx(prefs)}px`);
  root.style.setProperty('--tree-font-family', getFontFamilyCss(prefs.treeFontFamily));
}

export function estimateStorageBytes(prefix: string): number {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith(prefix)) continue;
      const val = window.localStorage.getItem(key) ?? '';
      total += key.length + val.length;
    }
  } catch {
    return 0;
  }
  return total;
}

export function formatStorageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}
