// The two tabs at the bottom: Budget and Goals.
import { Tabs } from 'expo-router/js-tabs';
import { Text } from 'react-native';

import { fonts, useTheme } from '../../theme';

const tabIcon = (emoji: string) => () => <Text style={{ fontSize: 24 }}>{emoji}</Text>;

export default function TabsLayout() {
  const { colors: c } = useTheme();
  return (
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
      <Tabs.Screen name="index" options={{ title: 'Budget', tabBarIcon: tabIcon('🐷') }} />
      <Tabs.Screen name="goals" options={{ title: 'Goals', tabBarIcon: tabIcon('🎯') }} />
    </Tabs>
  );
}
