// The "✨ Suggested amounts" card on the Plan screen.
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { setSavingsPercent } from '../budget/budget';
import { formatCents } from '../budget/money';
import { applySuggestion, SUGGESTION_MONTHS, suggestAmounts } from '../budget/suggest';
import type { SavingsPercent } from '../budget/types';
import { useBudget } from '../state/BudgetProvider';
import { Button, Card, Choice, T } from './ui';

const PERCENTS: { value: SavingsPercent; label: string; accessibilityLabel: string }[] = [
  { value: 5, label: '🙂 5%', accessibilityLabel: 'Save 5 percent' },
  { value: 10, label: '😊 10%', accessibilityLabel: 'Save 10 percent' },
  { value: 20, label: '🤩 20%', accessibilityLabel: 'Save 20 percent' },
];

export function Suggestions() {
  const { state, update } = useBudget();
  const [applied, setApplied] = useState(false);
  const s = suggestAmounts(state);
  const jarFor = (id: string) => state.jars.find((j) => j.id === id)!;

  const use = () => {
    update((st) => applySuggestion(st, suggestAmounts(st)));
    setApplied(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  return (
    <Card>
      <T bold size={21}>✨ Suggested amounts</T>
      <T tone="mute" size={16}>How important is saving?</T>
      <Choice
        label="How important is saving"
        options={PERCENTS}
        value={state.savingsPercent}
        onChange={(p) => {
          setApplied(false);
          update((st) => setSavingsPercent(st, p));
        }}
      />

      {s.status === 'no-income' && <T tone="mute">Add your money in first 💰</T>}
      {s.status === 'no-percent' && <T tone="mute">Pick one to see suggestions 👆</T>}

      {(s.status === 'ok' || s.status === 'needs-too-big') && (
        <>
          {s.status === 'needs-too-big' && (
            <T tone="bad" bold>⚠️ Needs cost {formatCents(s.shortBy)} more than you have after bills</T>
          )}

          <Line emoji="🌟" name="Save" amount={s.savings} note={s.savingsTrimmed ? `lowered from ${formatCents(s.savingsTarget)}` : `${s.percent}% after bills`} />

          {!s.hasHistory && (
            <T tone="mute" size={16}>📭 No past months yet. Food and gas get a starting guess; other jars get suggestions after your first month.</T>
          )}
          {s.jars.map((j) => {
              const jar = jarFor(j.jarId);
              const note =
                j.amount < j.wanted
                  ? `✂️ from ${formatCents(j.wanted)}`
                  : j.basis === 'yours'
                    ? 'your amount (no history yet)'
                    : j.basis === 'guess'
                      ? '🌱 starting guess (see Jars below)'
                      : j.basis === 'smart'
                        ? 'from your history + income (see Jars below)'
                        : `avg of ${j.monthsUsed} ${j.monthsUsed === 1 ? 'month' : 'months'}`;
              return <Line key={j.jarId} emoji={jar.emoji} name={jar.name} amount={j.amount} note={note} />;
            })}

          {s.status === 'ok' && s.wantsTrimmed && <T tone="mute" size={16}>✂️ Wants trimmed to fit</T>}
          {s.hasHistory && s.free > 0 && <T tone="good" bold>{formatCents(s.free)} left over</T>}

          {applied ? (
            <T tone="good" bold style={styles.center}>✅ Done! Change anything below.</T>
          ) : (
            <Button label="✨ Use these amounts" kind="solid" onPress={use} />
          )}
          <T tone="mute" size={14}>
            {s.hasHistory ? `Based on up to ${SUGGESTION_MONTHS} past months. ` : ''}Needs come first, then savings, then wants.
          </T>
        </>
      )}
    </Card>
  );
}

function Line({ emoji, name, amount, note }: { emoji: string; name: string; amount: number; note: string }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${name}: ${formatCents(amount)}, ${note}`}>
      <T size={24}>{emoji}</T>
      <View style={styles.grow}>
        <T size={18} numberOfLines={1}>{name}</T>
        <T tone="mute" size={14}>{note}</T>
      </View>
      <T bold size={18}>{formatCents(amount)}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
});
