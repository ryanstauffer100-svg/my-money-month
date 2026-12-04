// All the app's colors live here, so the look stays consistent and
// light/dark mode only has to be decided in one place.
// The colors come from the HTML prototype.
import { useColorScheme } from 'react-native';

export const lightColors = {
  bg: '#fff0f6', // page background (soft pink)
  card: '#ffffff', // card background
  fg: '#3d2347', // main text
  mute: '#76597f', // secondary text
  line: '#f3cfe0', // borders
  accent: '#b02d78', // big pink numbers and buttons
  soft: '#ffe1ef', // light pink fills
  good: '#2f9e7a', // mint: money left
  bad: '#b3261e', // red: over budget
};

export const darkColors: typeof lightColors = {
  bg: '#231729',
  card: '#31213a',
  fg: '#fbeefa',
  mute: '#cfb2d4',
  line: '#523a5e',
  accent: '#ff9ccb',
  soft: '#47294a',
  good: '#6fdcb5',
  bad: '#ff9a92',
};

export type Colors = typeof lightColors;

/** Returns the light or dark palette, following the phone's setting. */
export function useColors(): Colors {
  return useColorScheme() === 'dark' ? darkColors : lightColors;
}

export const fonts = {
  regular: 'Fredoka_400Regular',
  bold: 'Fredoka_600SemiBold',
};

export const radius = { card: 24, button: 18 };

/** Colors plus whether dark mode is on (for the status bar). */
export function useTheme(): { colors: Colors; isDark: boolean } {
  const isDark = useColorScheme() === 'dark';
  return { colors: isDark ? darkColors : lightColors, isDark };
}

/** Minimum height for anything tappable: big, easy targets. */
export const TAP_HEIGHT = 52;
