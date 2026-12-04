// The frame around every screen: loads the font and saved budget,
// then shows the tab bar at the bottom.
import { Fredoka_400Regular, Fredoka_600SemiBold, useFonts } from '@expo-google-fonts/fredoka';
import { Tabs } from 'expo-router/js-tabs';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';

import { BudgetProvider } from '../state/BudgetProvider';
import { fonts, useTheme } from '../theme';

// Keep the splash screen up until the font and saved data are ready.
SplashScreen.preventAutoHideAsync();

const tabIcon = (emoji: string) => () => <Text style={{ fontSize: 24 }}>{emoji}</Text>;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Fredoka_400Regular, Fredoka_600SemiBold });
  const [dataReady, setDataReady] = useState(false);
  const onReady = useCallback(() => setDataReady(true), []);
  const { colors: c, isDark } = useTheme();

  useEffect(() => {
    if ((fontsLoaded || fontError) && dataReady) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError, dataReady]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <BudgetProvider onReady={onReady}>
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
      </Tabs>
    </BudgetProvider>
  );
}
