// HOME: the big "left to spend" number, then each jar with a Spent button.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { jarProgress, spend, summarize, undoLastSpend, visibleJars } from '../budget/budget';
import { monthName } from '../budget/dates';
import { formatCents, parseDollars } from '../budget/money';
import type { Jar } from '../budget/types';
import { Bar, Button, Card, Field, T } from '../components/ui';
import { useBudget } from '../state/BudgetProvider';

export default function Home() {
  const { state, update, today } = useBudget();
  const insets = useSafeAreaInsets();
  const s = summarize(state, today);
  const lastJar = state.lastSpend && state.jars.find((j) => j.id === state.lastSpend!.jarId);

  return (
    <ScrollView
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 12 }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Card soft style={styles.hero}>
        <T size={56} accessible={false}>🐷</T>
        <T tone="mute">{monthName(state.month)}</T>
        <T tone="mute" size={19}>Left to spend</T>
        <T
          bold
          size={54}
          tone={s.started && s.leftToSpend < 0 ? 'bad' : 'accent'}
          accessibilityLabel={s.started ? `Left to spend: ${formatCents(s.leftToSpend)}` : 'Not set up yet'}
        >
          {s.started ? formatCents(s.leftToSpend) : '$–'}
        </T>
        {!s.started ? (
          <Button label="💌 Add money in" kind="solid" onPress={() => router.navigate('/plan')} />
        ) : s.leftToSpend < 0 ? (
          <T tone="bad" bold>Over for this month 😬</T>
        ) : (
          <T tone="mute" size={18}>
            ≈ <T bold size={18}>{formatCents(s.perDay)}</T> a day · {s.daysLeft} {s.daysLeft === 1 ? 'day' : 'days'} left
          </T>
        )}
      </Card>

      {s.started && s.jarsTooBig && (
        <Card style={styles.center}>
          <T tone="bad" bold style={styles.centerText}>
            ⚠️ Jars are {formatCents(-s.unplanned)} more than you have
          </T>
          <Button label="Fix in Plan" kind="plain" onPress={() => router.navigate('/plan')} />
        </Card>
      )}

      {lastJar && state.lastSpend && (
        <Button
          label={`↩️ Undo ${formatCents(state.lastSpend.amount)} ${lastJar.emoji}`}
          accessibilityLabel={`Undo spending ${formatCents(state.lastSpend.amount)} from ${lastJar.name}`}
          onPress={() => update(undoLastSpend)}
        />
      )}

      {visibleJars(state).map((jar) => (
        <JarCard key={jar.id} jar={jar} onSpend={(amount) => update((st) => spend(st, jar.id, amount))} />
      ))}
    </ScrollView>
  );
}

function JarCard({ jar, onSpend }: { jar: Jar; onSpend: (amount: number) => void }) {
  const [price, setPrice] = useState('');
  const p = jarProgress(jar);
  const amount = parseDollars(price);
  const canSpend = amount !== null && amount > 0;

  const submit = () => {
    if (!canSpend) return;
    onSpend(amount);
    setPrice('');
    Keyboard.dismiss();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  return (
    <Card>
      <View style={styles.row}>
        <T size={30} accessible={false}>{jar.emoji}</T>
        <T bold size={21} style={styles.grow} numberOfLines={1}>{jar.name}</T>
        <T tone={p.isOver ? 'bad' : 'good'} bold>
          {p.isOver ? `${formatCents(-p.left)} over` : `${formatCents(p.left)} left`}
        </T>
      </View>
      <Bar fill={p.fill} over={p.isOver} />
      <T tone="mute" size={15}>
        {formatCents(jar.spent)} of {formatCents(jar.planned)}
      </T>
      <View style={styles.row}>
        <Field
          value={price}
          onChangeText={setPrice}
          onSubmitEditing={submit}
          placeholder="$0.00"
          keyboardType="decimal-pad"
          returnKeyType="done"
          accessibilityLabel={`Price to spend from ${jar.name}`}
          style={styles.grow}
        />
        <Button label="Spent" kind="solid" onPress={submit} disabled={!canSpend} accessibilityLabel={`Spent from ${jar.name}`} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  hero: { alignItems: 'center', gap: 4, paddingVertical: 22 },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
});
