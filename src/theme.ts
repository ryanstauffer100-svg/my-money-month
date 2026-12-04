// All the app's colors live here, so the look stays consistent.
// There are 6 color themes, each with a light and a dark version.
// Every pair of text and background colors was checked to meet the
// WCAG AA contrast level (4.5:1), so text stays easy to read.
import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';

export type Colors = {
  bg: string; // page background
  card: string; // card background
  fg: string; // main text
  mute: string; // secondary text
  line: string; // borders
  accent: string; // big numbers and buttons
  soft: string; // light fills
  good: string; // money left
  bad: string; // over budget
};

export const THEME_IDS = ['pink', 'blue', 'green', 'red', 'yellow', 'neutral'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export type ModeSetting = 'auto' | 'light' | 'dark';

export const THEMES: Record<ThemeId, { name: string; emoji: string; light: Colors; dark: Colors }> = {
  pink: {
    name: 'Pink', emoji: '🌸',
    light: { bg: '#fff0f6', card: '#ffffff', fg: '#3d2347', mute: '#76597f', line: '#f3cfe0', accent: '#b02d78', soft: '#ffe1ef', good: '#1e7f5f', bad: '#b3261e' },
    dark: { bg: '#231729', card: '#31213a', fg: '#fbeefa', mute: '#cfb2d4', line: '#523a5e', accent: '#ff9ccb', soft: '#47294a', good: '#6fdcb5', bad: '#ff9a92' },
  },
  blue: {
    name: 'Blue', emoji: '💙',
    light: { bg: '#eef5ff', card: '#ffffff', fg: '#1f2a44', mute: '#52627f', line: '#cfe0f7', accent: '#2558a8', soft: '#dde9fb', good: '#1e7f5f', bad: '#b3261e' },
    dark: { bg: '#141c2b', card: '#1d2840', fg: '#eef3ff', mute: '#a9b8d6', line: '#33456a', accent: '#8fb8ff', soft: '#243457', good: '#6fdcb5', bad: '#ff9a92' },
  },
  green: {
    name: 'Green', emoji: '🍃',
    light: { bg: '#effaf1', card: '#ffffff', fg: '#1f3a2a', mute: '#4f6e5c', line: '#cdebd5', accent: '#2a6e47', soft: '#dcf3e2', good: '#1d7a55', bad: '#b3261e' },
    dark: { bg: '#13211a', card: '#1b2e24', fg: '#ecfaf0', mute: '#a7c9b3', line: '#2f4d3c', accent: '#8fe0a8', soft: '#22392c', good: '#6fdcb5', bad: '#ff9a92' },
  },
  red: {
    name: 'Red', emoji: '❤️',
    light: { bg: '#fff1f0', card: '#ffffff', fg: '#45201f', mute: '#7a524f', line: '#f6d0cc', accent: '#b42318', soft: '#fde0dc', good: '#1e7f5f', bad: '#8a1a12' },
    dark: { bg: '#261414', card: '#351d1c', fg: '#ffeeec', mute: '#d6afaa', line: '#5a2f2c', accent: '#ff9a8f', soft: '#46241f', good: '#6fdcb5', bad: '#ffc0b8' },
  },
  yellow: {
    name: 'Yellow', emoji: '🌼',
    light: { bg: '#fffbea', card: '#ffffff', fg: '#3b3016', mute: '#6e6139', line: '#f3e3a6', accent: '#875800', soft: '#fff2c2', good: '#1e7a55', bad: '#b3261e' },
    dark: { bg: '#221d10', card: '#2f2816', fg: '#fff8e1', mute: '#d4c69a', line: '#534626', accent: '#ffd56b', soft: '#3d3319', good: '#6fdcb5', bad: '#ff9a92' },
  },
  neutral: {
    name: 'Neutral', emoji: '🤍',
    light: { bg: '#f5f3f0', card: '#ffffff', fg: '#2b2826', mute: '#655f5a', line: '#e2ddd7', accent: '#4a4540', soft: '#ebe7e2', good: '#1e7a58', bad: '#b3261e' },
    dark: { bg: '#1a1918', card: '#252322', fg: '#f3f1ee', mute: '#b5aea7', line: '#403c39', accent: '#e8e2da', soft: '#2f2c2a', good: '#6fdcb5', bad: '#ff9a92' },
  },
};

export interface ThemeSettings {
  theme: ThemeId;
  mode: ModeSetting;
}

export const DEFAULT_THEME_SETTINGS: ThemeSettings = { theme: 'pink', mode: 'auto' };

/** Reads saved look settings; anything unexpected falls back to the default. */
export function parseThemeSettings(raw: string | null): ThemeSettings {
  try {
    const d = raw ? JSON.parse(raw) : null;
    return {
      theme: THEME_IDS.includes(d?.theme) ? d.theme : DEFAULT_THEME_SETTINGS.theme,
      mode: ['auto', 'light', 'dark'].includes(d?.mode) ? d.mode : DEFAULT_THEME_SETTINGS.mode,
    };
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
}

export const ThemeContext = createContext<{
  settings: ThemeSettings;
  setSettings: (s: ThemeSettings) => void;
}>({ settings: DEFAULT_THEME_SETTINGS, setSettings: () => {} });

/** Current colors plus whether dark mode is on. */
export function useTheme(): { colors: Colors; isDark: boolean } {
  const { settings } = useContext(ThemeContext);
  const system = useColorScheme();
  const isDark = settings.mode === 'auto' ? system === 'dark' : settings.mode === 'dark';
  return { colors: THEMES[settings.theme][isDark ? 'dark' : 'light'], isDark };
}

export function useColors(): Colors {
  return useTheme().colors;
}

export const fonts = {
  regular: 'Fredoka_400Regular',
  bold: 'Fredoka_600SemiBold',
};

export const radius = { card: 24, button: 18 };

/** Minimum height for anything tappable: big, easy targets. */
export const TAP_HEIGHT = 52;
