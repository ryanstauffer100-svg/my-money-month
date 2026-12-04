import { Fredoka_400Regular, Fredoka_600SemiBold, useFonts } from '@expo-google-fonts/fredoka';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fonts, radius, useColors } from './src/theme';

// Keep the splash screen up until the font has loaded, so text never "jumps".
SplashScreen.preventAutoHideAsync();

export default function App() {
  // The font files are bundled inside the app: nothing is downloaded.
  const [fontsLoaded, fontError] = useFonts({ Fredoka_400Regular, Fredoka_600SemiBold });
  const c = useColors();

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <Text style={[styles.title, { color: c.accent }]}>🎀 My Money Month</Text>
      <View style={[styles.hero, { backgroundColor: c.soft, borderColor: c.line }]}>
        <Text style={styles.pig}>🐷</Text>
        <Text style={[styles.label, { color: c.mute }]}>Left to spend this month</Text>
        <Text style={[styles.big, { color: c.accent }]}>$–</Text>
        <Text style={[styles.label, { color: c.mute }]}>Coming soon ✨</Text>
      </View>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, gap: 20 },
  title: { fontFamily: fonts.bold, fontSize: 30 },
  hero: {
    width: '100%',
    maxWidth: 480,
    alignItems: 'center',
    padding: 24,
    borderRadius: radius.card,
    borderWidth: 2,
  },
  pig: { fontSize: 64 },
  label: { fontFamily: fonts.regular, fontSize: 18 },
  big: { fontFamily: fonts.bold, fontSize: 56 },
});
