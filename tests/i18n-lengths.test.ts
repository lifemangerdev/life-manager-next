import { describe, expect, test } from 'vitest';
import { readFileSync } from 'fs';

// every language must have one translation per English label, in the same order
describe('app language lists line up', () => {
  const src = readFileSync('lib/i18n.ts', 'utf8');
  const arr = (start: string) => {
    const i = src.indexOf(start); const j = src.indexOf(']', i + start.length);
    return (src.slice(i + start.length, j).match(/'[^']*'/g) || []).length;
  };
  const n = arr('const KEYS = [');
  for (const l of ['hi', 'gu', 'mr', 'pa']) test(l, () => expect(arr(`  ${l}: [`)).toBe(n));
});

describe('labels land on the right words', () => {
  test('Settings and Ideal Schedule', async () => {
    const { setLang, t } = await import('@/lib/i18n');
    setLang('hi');
    expect(t('Settings')).toBe('सेटिंग्स');
    expect(t('Ideal Schedule')).toBe('आदर्श दिनचर्या');
    expect(t('Vision and Goals')).toBe('लक्ष्य और दृष्टि');
    setLang('pa');
    expect(t('Settings')).toBe('ਸੈਟਿੰਗਾਂ');
    setLang('en');
  });
});
