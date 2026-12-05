// GOALS: saving up for things over several months, each with a line graph.
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { summarize } from '../../budget/budget';
import { shortDay } from '../../budget/dates';
import {
  addGoal,
  addToGoal,
  editGoal,
  goalProgress,
  goalSeries,
  removeGoal,
  takeFromGoal,
  whatIf,
} from '../../budget/goals';
import { formatCents, parseDollars } from '../../budget/money';
import type { Goal } from '../../budget/types';
import { GoalChart } from '../../components/GoalChart';
import { Bar, Button, Card, Field, MoneyField, T } from '../../components/ui';
import { useBudget } from '../../state/BudgetProvider';
import { useColors } from '../../theme';

const GOAL_EMOJIS = ['🚗', '✈️', '🎤', '🌸', '👟', '💻', '🎁', '🎯'];

export default function Goals() {
  const { state, today } = useBudget();
  const insets = useSafeAreaInsets();
  const s = summarize(state, today);

  return (
    <ScrollView
      contentContainerStyle={[styles.page, { paddingTop: insets.top + 12 }]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <T bold size={28} tone="accent" style={styles.center}>🎯 Saving up for</T>

      {s.goalsAdded > 0 && (
        <Card soft style={styles.centerBox}>
          <T tone="mute" style={styles.center}>Added to goals this month</T>
          <T bold size={24}>{formatCents(s.goalsAdded)}</T>
          <T tone="mute" size={15} style={styles.center}>
            {s.goalsExtra > 0
              ? `${formatCents(s.goalsAdded - s.goalsExtra)} is your savings goal · ${formatCents(s.goalsExtra)} came from spending money`
              : `All of it counts toward your ${formatCents(s.savingsGoal)} savings goal 🌟`}
          </T>
        </Card>
      )}

      {state.goals.length === 0 && (
        <Card style={styles.centerBox}>
          <T size={44}>🐷💭</T>
          <T tone="mute" style={styles.center}>What are you saving up for? A car, a trip, concert tickets?</T>
        </Card>
      )}

      {state.goals.map((g) => (
        <GoalCard key={g.id} goal={g} />
      ))}

      <NewGoal />
    </ScrollView>
  );
}

function GoalCard({ goal }: { goal: Goal }) {
  const { update, today } = useBudget();
  const c = useColors();
  const [amount, setAmount] = useState('');
  const [editing, setEditing] = useState(false);
  const [extra, setExtra] = useState(0);
  const [showMoves, setShowMoves] = useState(false);
  const p = goalProgress(goal);
  const cents = parseDollars(amount);
  const valid = cents !== null && cents > 0;
  const w = whatIf(goal, extra);

  const add = () => {
    if (!valid) return;
    const willReach = !p.reached && p.saved + cents >= goal.target;
    update((st) => addToGoal(st, goal.id, cents, new Date()));
    setAmount('');
    Keyboard.dismiss();
    (willReach
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    ).catch(() => {});
    if (willReach) Alert.alert(`🎉 You did it!`, `You saved ${formatCents(goal.target)} for ${goal.name}!`);
  };
  const take = () => {
    if (!valid) return;
    update((st) => takeFromGoal(st, goal.id, cents, new Date()));
    setAmount('');
    Keyboard.dismiss();
  };
  const confirmRemove = () =>
    Alert.alert(`Remove ${goal.name}?`, p.saved > 0 ? `It has ${formatCents(p.saved)} in it.` : undefined, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => update((st) => removeGoal(st, goal.id)) },
    ]);

  return (
    <Card>
      <View style={styles.row}>
        <T size={32} accessible={false}>{goal.emoji}</T>
        <T bold size={22} style={styles.grow} numberOfLines={1}>{goal.name}</T>
        <Button label={editing ? 'Done' : '✏️'} kind="plain" onPress={() => setEditing(!editing)} accessibilityLabel={editing ? 'Done editing' : `Edit ${goal.name}`} />
      </View>

      {editing ? (
        <View style={styles.gap}>
          <T tone="mute" size={15}>Name</T>
          <Field defaultValue={goal.name} maxLength={30} onEndEditing={(e) => update((st) => editGoal(st, goal.id, { name: e.nativeEvent.text }))} accessibilityLabel="Goal name" />
          <EmojiRow value={goal.emoji} onChange={(emoji) => update((st) => editGoal(st, goal.id, { emoji }))} />
          <View style={styles.row}>
            <T style={styles.grow}>Cost</T>
            <MoneyField value={goal.target} onChange={(t) => t > 0 && update((st) => editGoal(st, goal.id, { target: t }))} accessibilityLabel="Goal cost" />
          </View>
          <View style={styles.row}>
            <T style={styles.grow}>Each month (optional)</T>
            <MoneyField value={goal.monthly} onChange={(m) => update((st) => editGoal(st, goal.id, { monthly: m }))} accessibilityLabel="Monthly amount" />
          </View>
          <Button label="🗑️ Remove goal" kind="plain" onPress={confirmRemove} />
        </View>
      ) : (
        <>
          <T size={19} accessibilityLabel={`${formatCents(p.saved)} saved of ${formatCents(goal.target)}`}>
            <T bold size={19} tone="accent">{formatCents(p.saved)}</T> of {formatCents(goal.target)}
          </T>
          <Bar fill={p.fill} over={false} />
          {p.reached ? (
            <T bold tone="good">🎉 You reached it! Treat yourself 💖</T>
          ) : p.monthsLeft !== null ? (
            <T tone="mute">≈ {p.monthsLeft} {p.monthsLeft === 1 ? 'month' : 'months'} to go at {formatCents(goal.monthly)}/month</T>
          ) : (
            <T tone="mute">{formatCents(p.left)} to go · add a monthly amount (✏️) to see how long</T>
          )}

          <View style={styles.row}>
            <Field
              value={amount}
              onChangeText={setAmount}
              placeholder="$0.00"
              keyboardType="decimal-pad"
              accessibilityLabel={`Amount for ${goal.name}`}
              style={styles.grow}
            />
            <Button label="+ Add" kind="solid" onPress={add} disabled={!valid} accessibilityLabel={`Add money to ${goal.name}`} />
          </View>
          {p.saved > 0 && (
            <Button label="− Take out" kind="plain" onPress={take} disabled={!valid} accessibilityLabel={`Take money out of ${goal.name}`} />
          )}

          <GoalChart points={goalSeries(goal, new Date(today))} target={goal.target} reached={p.reached} />

          {!p.reached && (
            <View style={[styles.whatIf, { backgroundColor: c.soft, borderColor: c.line }]}>
              <T bold>🔮 What if I saved more?</T>
              <Slider
                minimumValue={0}
                maximumValue={20000}
                step={500}
                value={extra}
                onValueChange={setExtra}
                minimumTrackTintColor={c.accent}
                maximumTrackTintColor={c.line}
                thumbTintColor={c.accent}
                accessibilityLabel="Extra to save each month"
                style={styles.slider}
              />
              <T>
                <T bold>+{formatCents(extra)}</T> a month →{' '}
                {w.months === null ? (
                  'move the slider'
                ) : (
                  <>
                    <T bold>{w.months} {w.months === 1 ? 'month' : 'months'}</T>
                    {w.sooner !== null && w.sooner > 0 ? ` (${w.sooner} sooner 🚀)` : ''}
                  </>
                )}
              </T>
            </View>
          )}

          {goal.moves.length > 0 && (
            <>
              <Button label={showMoves ? 'Hide history' : '📜 History'} kind="plain" onPress={() => setShowMoves(!showMoves)} />
              {showMoves &&
                [...goal.moves].reverse().map((m, i) => (
                  <View key={i} style={styles.row}>
                    <T tone="mute" style={styles.grow}>{shortDay(m.day)}</T>
                    <T bold tone={m.amount < 0 ? 'bad' : 'good'}>
                      {m.amount < 0 ? `− ${formatCents(-m.amount)}` : `+ ${formatCents(m.amount)}`}
                    </T>
                  </View>
                ))}
            </>
          )}
        </>
      )}
    </Card>
  );
}

function EmojiRow({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <View style={styles.emojiGrid} accessibilityRole="radiogroup" accessibilityLabel="Goal emoji">
      {GOAL_EMOJIS.map((e) => (
        <Button key={e} label={e} kind={e === value ? 'solid' : 'soft'} onPress={() => onChange(e)} accessibilityLabel={`Emoji ${e}`} style={styles.emoji} />
      ))}
    </View>
  );
}

function NewGoal() {
  const { update } = useBudget();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('🎯');
  const [cost, setCost] = useState('');
  const [monthly, setMonthly] = useState('');
  const [already, setAlready] = useState('');
  const target = parseDollars(cost);
  const alreadySaved = already.trim() === '' ? 0 : parseDollars(already);
  const perMonth = monthly.trim() === '' ? 0 : parseDollars(monthly);
  const valid = name.trim() !== '' && target !== null && target > 0 && perMonth !== null && alreadySaved !== null;

  if (!open) return <Button label="+ New goal" kind="solid" onPress={() => setOpen(true)} />;

  const create = () => {
    if (!valid) return;
    update((st) => addGoal(st, { name, emoji, target, monthly: perMonth, alreadySaved }, new Date()));
    setOpen(false);
    setName('');
    setCost('');
    setMonthly('');
    setAlready('');
    setEmoji('🎯');
    Keyboard.dismiss();
  };

  return (
    <Card>
      <T bold size={21}>✨ New goal</T>
      <EmojiRow value={emoji} onChange={setEmoji} />
      <Field value={name} onChangeText={setName} placeholder="What for? (car, trip…)" maxLength={30} accessibilityLabel="Goal name" />
      <View style={styles.row}>
        <T style={styles.grow}>Cost</T>
        <Field value={cost} onChangeText={setCost} placeholder="$0" keyboardType="decimal-pad" style={styles.money} accessibilityLabel="Goal cost" />
      </View>
      <View style={styles.row}>
        <T style={styles.grow}>Already saved (optional)</T>
        <Field value={already} onChangeText={setAlready} placeholder="$0" keyboardType="decimal-pad" style={styles.money} accessibilityLabel="Already saved" />
      </View>
      <View style={styles.row}>
        <T style={styles.grow}>Each month (optional)</T>
        <Field value={monthly} onChangeText={setMonthly} placeholder="$0" keyboardType="decimal-pad" style={styles.money} accessibilityLabel="Monthly amount" />
      </View>
      <View style={styles.row}>
        <Button label="Cancel" kind="plain" onPress={() => setOpen(false)} style={styles.grow} />
        <Button label="Create 🎯" kind="solid" onPress={create} disabled={!valid} style={styles.grow} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingBottom: 40, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  center: { textAlign: 'center' },
  centerBox: { alignItems: 'center', gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  gap: { gap: 10 },
  money: { width: 120, textAlign: 'right' },
  whatIf: { borderWidth: 2, borderRadius: 18, padding: 12, gap: 6 },
  slider: { height: 44 },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emoji: { width: 56, paddingHorizontal: 0 },
});
