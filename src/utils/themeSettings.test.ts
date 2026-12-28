import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_THEME_PREFS,
  generateAccentScale,
  getCodeLineHeightPx,
  getThemeAccentHex,
  getTreeLineHeightPx,
  normalizeHexColor,
  parseThemePreferences,
  resolveIsDark,
} from './themeSettings';

test('normalizeHexColor validates 6-digit hex strings with fallback', () => {
  assert.equal(normalizeHexColor('#10b981'), '#10b981');
  assert.equal(normalizeHexColor('6366F1'), '#6366f1');
  assert.equal(normalizeHexColor('invalid', '#2563eb'), '#2563eb');
});

test('generateAccentScale produces 11 shades preserving base hex at 600', () => {
  const scale = generateAccentScale('#10b981');
  assert.equal(scale['600'], '#10b981');
  assert.equal(Object.keys(scale).length, 11);
  assert.match(scale['50'], /^#[0-9a-f]{6}$/);
  assert.match(scale['950'], /^#[0-9a-f]{6}$/);
  assert.notEqual(scale['50'], scale['950']);
});

test('resolveIsDark respects light, dark, and system modes', () => {
  assert.equal(resolveIsDark('dark', false), true);
  assert.equal(resolveIsDark('light', true), false);
  assert.equal(resolveIsDark('system', true), true);
  assert.equal(resolveIsDark('system', false), false);
});

test('parseThemePreferences migrates legacy fields and clamps sliders', () => {
  assert.equal(parseThemePreferences(null, 'dark').mode, 'dark');
  assert.deepEqual(parseThemePreferences('{bad', 'light'), {
    ...DEFAULT_THEME_PREFS,
    mode: 'light',
  });

  const legacyBlue = parseThemePreferences(JSON.stringify({ accentPreset: 'blue' }));
  assert.equal(legacyBlue.accentPreset, 'cobalt');

  const legacyTeal = parseThemePreferences(JSON.stringify({ accentPreset: 'teal' }));
  assert.equal(legacyTeal.accentPreset, 'emerald');

  const parsed = parseThemePreferences(
    JSON.stringify({
      mode: 'dark',
      darkPreset: 'forest',
      lightPreset: 'sepia',
      accentPreset: 'custom',
      customAccentHex: '#F43F5E',
      codeFontSize: 13.7,
      treeFontSize: 99,
      lineHeight: 1.9,
      treeFontFamily: 'serif',
      wordWrap: true,
      showLineNumbers: false,
      treeShowQuotes: false,
    }),
  );

  assert.equal(parsed.mode, 'dark');
  assert.equal(parsed.darkPreset, 'forest');
  assert.equal(parsed.lightPreset, 'sepia');
  assert.equal(parsed.accentPreset, 'custom');
  assert.equal(getThemeAccentHex(parsed), '#f43f5e');
  assert.equal(parsed.codeFontSize, 13.5);
  assert.equal(parsed.treeFontSize, 20);
  assert.equal(parsed.lineHeight, 1.9);
  assert.equal(parsed.treeFontFamily, 'serif');
  assert.equal(parsed.wordWrap, true);
  assert.equal(parsed.showLineNumbers, false);
  assert.equal(parsed.treeShowQuotes, false);
});

test('line height helpers return snapped pixel values', () => {
  assert.equal(getCodeLineHeightPx({ codeFontSize: 14, lineHeight: 1.5 }), 21);
  assert.equal(getTreeLineHeightPx({ treeFontSize: 15, lineHeight: 1.8 }), 27);
  assert.equal(getCodeLineHeightPx({ codeFontSize: 11, lineHeight: 1.2 }), 16);
});
