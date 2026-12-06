// The two tabs at the bottom: Budget and Goals.
import { Tabs } from 'expo-router/js-tabs';
import { Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, useTheme } from '../../theme';

const tabIcon = (emoji: string) => () => <Text style={{ fontSize: 22, lineHeight: 26 }}>{emoji}</Text>;

export default function TabsLayout() {
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: c.bg },
        // Tall enough for the emoji and the word, above the iPhone home bar.
        tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line, height: 68 + insets.bottom, paddingTop: 4, paddingBottom: 4 + insets.bottom },
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.mute,
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 17 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Budget', tabBarIcon: tabIcon('🐷') }} />
      <Tabs.Screen name="goals" options={{ title: 'Goals', tabBarIcon: tabIcon('🎯') }} />
    </Tabs>
  );
}
