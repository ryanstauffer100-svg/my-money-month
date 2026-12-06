// LOOK: choose a color theme and light/dark mode (changes show right away),
// plus a short note on privacy.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useContext } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, T } from '../components/ui';
import { ModeSetting, radius, TAP_HEIGHT, THEME_IDS, ThemeContext, THEMES, useTheme } from '../theme';

const MODES: { id: ModeSetting; label: string }[] = [
  { id: 'auto', label: '🌗 Auto' },
  { id: 'light', label: '☀️ Light' },
  { id: 'dark', label: '🌙 Dark' },
];

export default function Look() {
  const { settings, setSettings } = useContext(ThemeContext);
  const { colors: c, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const tap = () => Haptics.selectionAsync().catch(() => {});

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + 12 }]}>
      <View style={styles.top}>
        <Button label="← Back" kind="plain" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      <T bold size={28} tone="accent" style={styles.title}>{'🎨 Look & privacy'}</T>

      <Card>
        <T bold size={21}>Color</T>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {THEME_IDS.map((id) => {
            const t = THEMES[id];
            const swatch = t[isDark ? 'dark' : 'light'];
            const selected = settings.theme === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${t.name} theme`}
                onPress={() => {
                  tap();
                  setSettings({ ...settings, theme: id });
                }}
                style={[
                  styles.swatch,
                  { backgroundColor: swatch.soft, borderColor: selected ? c.accent : swatch.line, borderWidth: selected ? 4 : 2 },
                ]}
              >
                <View style={[styles.dot, { backgroundColor: swatch.accent }]} />
                <T bold size={17} style={{ color: swatch.fg }}>
                  {t.emoji} {t.name}
                </T>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <T bold size={21}>Light or dark</T>
        <View style={styles.row} accessibilityRole="radiogroup">
          {MODES.map((m) => {
            const selected = settings.mode === m.id;
            return (
              <Pressable
                key={m.id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => {
                  tap();
                  setSettings({ ...settings, mode: m.id });
                }}
                style={[
                  styles.mode,
                  { backgroundColor: selected ? c.accent : c.soft, borderColor: selected ? c.accent : c.line },
                ]}
              >
                <T bold size={16} style={{ color: selected ? c.card : c.accent }}>{m.label}</T>
              </Pressable>
            );
          })}
        </View>
        <T tone="mute" size={15}>Auto follows your phone's setting.</T>
      </Card>

      <Card>
        <T bold size={21}>🔒 Your privacy</T>
        <T size={16}>• No account, no sign-in, no ads, no tracking.</T>
        <T size={16}>• Your budget is saved only on this phone. Nothing is sent anywhere.</T>
        <T size={16}>• The app never asks for your name, email, age or bank.</T>
        <T tone="mute" size={15}>
          Because it's only on this phone, deleting the app{Platform.OS === 'web' ? ' (or clearing Safari data)' : ''} deletes your budget too.
        </T>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { textAlign: 'center' },
  top: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 76,
    borderRadius: radius.button,
    padding: 12,
    gap: 8,
    justifyContent: 'center',
  },
  dot: { width: 28, height: 28, borderRadius: 14 },
  row: { flexDirection: 'row', gap: 8 },
  mode: {
    flex: 1,
    minHeight: TAP_HEIGHT,
    borderRadius: radius.button,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
