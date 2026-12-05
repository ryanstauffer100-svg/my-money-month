// The frame around every screen: loads the font, your look settings and saved
// budget, then shows the tab bar at the bottom.
import { Fredoka_400Regular, Fredoka_600SemiBold, useFonts } from '@expo-google-fonts/fredoka';
import { Tabs } from 'expo-router/js-tabs';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';

import { BudgetProvider } from '../state/BudgetProvider';
import { ThemeProvider } from '../state/ThemeProvider';
import { fonts, useTheme } from '../theme';

// Keep the splash screen up until everything is ready.
SplashScreen.preventAutoHideAsync();

const tabIcon = (emoji: string) => () => <Text style={{ fontSize: 24 }}>{emoji}</Text>;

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
        {lookReady && <ThemedTabs />}
      </BudgetProvider>
    </ThemeProvider>
  );
}

function ThemedTabs() {
  const { colors: c, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: c.bg },
          tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line },
          tabBarActiveTintColor: c.accent,
          tabBarInactiveTintColor: c.mute,
          tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 13 },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'My month', tabBarIcon: tabIcon('🐷') }} />
        <Tabs.Screen name="plan" options={{ title: 'Plan', tabBarIcon: tabIcon('💌') }} />
        <Tabs.Screen name="goals" options={{ title: 'Goals', tabBarIcon: tabIcon('🎯') }} />
        <Tabs.Screen name="look" options={{ title: 'Look', tabBarIcon: tabIcon('🎨') }} />
      </Tabs>
    </>
  );
}
