// BUDGET tab: switch between "This month" (spending) and "Plan" (money in, bills, jars).
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Choice } from '../../components/ui';
import { MonthView } from '../../screens/MonthView';
import { PlanView } from '../../screens/PlanView';

type View_ = 'month' | 'plan';

export default function Budget() {
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<View_>('month');

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <View style={styles.grow}>
          <Choice<View_>
            label="Budget view"
            value={view}
            onChange={setView}
            options={[
              { value: 'month', label: '🐷 This month' },
              { value: 'plan', label: '💌 Plan' },
            ]}
          />
        </View>
        <Button label="🎨" kind="plain" onPress={() => router.push('/look')} accessibilityLabel="Colors, dark mode and privacy" />
      </View>
      {view === 'month' ? <MonthView openPlan={() => setView('plan')} /> : <PlanView />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingBottom: 10,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  grow: { flex: 1 },
});
