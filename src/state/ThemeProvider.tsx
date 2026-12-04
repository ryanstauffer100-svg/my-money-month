// Loads and saves the chosen color theme and light/dark setting.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ReactNode, useCallback, useEffect, useState } from 'react';
import { Appearance } from 'react-native';

import { DEFAULT_THEME_SETTINGS, parseThemeSettings, ThemeContext, ThemeSettings } from '../theme';

const KEY = 'my-money-month/look';

export function ThemeProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [settings, setState] = useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .catch(() => null)
      .then((raw) => {
        setState(parseThemeSettings(raw));
        onReady();
      });
  }, [onReady]);

  // Also tell the phone, so the keyboard and pop-ups match light/dark too.
  // (Not available in web browsers, so skip it there.)
  useEffect(() => {
    if (typeof Appearance.setColorScheme === 'function') {
      try {
        Appearance.setColorScheme(settings.mode);
      } catch {
        // The app's own colors still follow the setting.
      }
    }
  }, [settings.mode]);

  const setSettings = useCallback((next: ThemeSettings) => {
    setState(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  return <ThemeContext.Provider value={{ settings, setSettings }}>{children}</ThemeContext.Provider>;
}
