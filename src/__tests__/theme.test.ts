import { DEFAULT_THEME_SETTINGS, parseThemeSettings, THEME_IDS, THEMES } from '../theme';

/** WCAG contrast ratio between two #rrggbb colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('color themes', () => {
  const pairs = [
    ['fg', 'bg'], ['fg', 'card'], ['fg', 'soft'], ['mute', 'card'], ['mute', 'soft'], ['mute', 'bg'],
    ['accent', 'soft'], ['accent', 'bg'], ['accent', 'card'], ['card', 'accent'],
    ['good', 'card'], ['bad', 'card'], ['bad', 'soft'],
  ] as const;

  for (const id of THEME_IDS) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${id} ${mode}: all text is easy to read (WCAG AA 4.5:1)`, () => {
        const c = THEMES[id][mode];
        for (const [text, bg] of pairs) {
          expect({ pair: `${text} on ${bg}`, ok: contrast(c[text], c[bg]) >= 4.5 }).toEqual({ pair: `${text} on ${bg}`, ok: true });
        }
      });
    }
  }
});

describe('parseThemeSettings', () => {
  it('reads saved settings', () => {
    expect(parseThemeSettings('{"theme":"blue","mode":"dark"}')).toEqual({ theme: 'blue', mode: 'dark' });
  });

  it('falls back to pink + auto for missing or bad data', () => {
    expect(parseThemeSettings(null)).toEqual(DEFAULT_THEME_SETTINGS);
    expect(parseThemeSettings('oops')).toEqual(DEFAULT_THEME_SETTINGS);
    expect(parseThemeSettings('{"theme":"purple","mode":"dark"}')).toEqual({ theme: 'pink', mode: 'dark' });
  });
});
