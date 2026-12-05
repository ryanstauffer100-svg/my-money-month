// The frame around every screen: loads the font, your look settings and saved
// budget, then shows the app.
import { Fredoka_400Regular, Fredoka_600SemiBold, useFonts } from '@expo-google-fonts/fredoka';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';

import { BudgetProvider } from '../state/BudgetProvider';
import { ThemeProvider } from '../state/ThemeProvider';
import { useTheme } from '../theme';

// Keep the splash screen up until everything is ready.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Fredoka_400Regular, Fredoka_600SemiBold });
  const [dataReady, setDataReady] = useState(false);
  const [lookReady, setLookReady] = useState(false);
  const onDataReady = useCallback(() => setDataReady(true), []);
  const onLookReady = useCallback(() => setLookReady(true), []);

  useEffect(() => {
    if ((fontsLoaded || fontError) && dataReady && lookReady) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError, dataReady, lookReady]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <ThemeProvider onReady={onLookReady}>
      <BudgetProvider onReady={onDataReady}>
        {lookReady && <ThemedStack />}
      </BudgetProvider>
    </ThemeProvider>
  );
}

function ThemedStack() {
  const { colors: c, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {/* The two tabs, with the colors screen able to slide up on top of them. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="look" options={{ presentation: 'modal' }} />
      </Stack>
    </>
  );
}
