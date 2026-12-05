// PLAN (Budget tab): money in, bills, savings goal, and how much goes in each jar.
// All of these carry over to next month.
import { useState } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, View } from 'react-native';

import { addItem, removeItem, setJarNeed, setJarPlan, setSavingsGoal, summarize, updateItem, visibleJars } from '../budget/budget';
import { formatCents, parseDollars } from '../budget/money';
import type { MoneyItem } from '../budget/types';
import { EssentialHint } from '../components/EssentialHint';
import { EditJar, NewJar } from '../components/JarEditor';
import { Suggestions } from '../components/Suggestions';
import { suggestEssentials } from '../budget/suggest';
import { Button, Card, Field, MoneyField, T, Toggle } from '../components/ui';
import { useBudget } from '../state/BudgetProvider';

export function PlanView() {
  const { state, update, today } = useBudget();
  const essentials = new Map(suggestEssentials(state).map((e) => [e.jarId, e]));
  const s = summarize(state, today);
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Card soft style={styles.center}>
        <T tone="mute">
          In {formatCents(s.moneyIn)} − Bills {formatCents(s.bills)} − Save {formatCents(s.savingsGoal)}
        </T>
        <T bold size={22}>= {formatCents(s.spendable)} to spend</T>
        {s.jarsTooBig ? (
          <T tone="bad" bold style={styles.centerText}>⚠️ Jars are {formatCents(-s.unplanned)} too much</T>
        ) : (
          <T tone="good" bold>{formatCents(s.unplanned)} free for jars</T>
        )}
      </Card>

      <ItemSection kind="income" title="💰 Money in" placeholder="Paycheck" items={state.items} />
      <ItemSection kind="bill" title="🧾 Bills" placeholder="Phone" items={state.items} />

      <Suggestions />

      <Card>
        <T bold size={21}>🌟 Save this month</T>
        <MoneyField
          value={state.savingsGoal}
          onChange={(c) => update((st) => setSavingsGoal(st, c))}
          accessibilityLabel="Savings goal this month"
        />
      </Card>

      <Card>
        <T bold size={21}>🫙 Jars</T>
        {visibleJars(state).map((jar) => (
          <View key={jar.id} style={styles.jarBlock}>
          <View style={styles.row}>
            <T size={26} accessible={false}>{jar.emoji}</T>
            <View style={[styles.grow, styles.jarName]}>
              <T size={19} numberOfLines={1}>{jar.name}</T>
              <View style={styles.rowTight}>
                <Toggle
                  on={jar.need}
                  onLabel="🏠 Need"
                  offLabel="🎈 Want"
                  onPress={() => update((st) => setJarNeed(st, jar.id, !jar.need))}
                  accessibilityLabel={`${jar.name} is a need`}
                />
                <Button
                  label="✏️"
                  kind="plain"
                  onPress={() => setEditing(editing === jar.id ? null : jar.id)}
                  accessibilityLabel={`Rename or remove ${jar.name}`}
                  style={styles.pencil}
                />
              </View>
            </View>
            <MoneyField
              value={jar.planned}
              onChange={(c) => update((st) => setJarPlan(st, jar.id, c))}
              accessibilityLabel={`Amount in ${jar.name} jar`}
            />
          </View>
          {editing === jar.id && <EditJar jar={jar} onDone={() => setEditing(null)} />}
          {essentials.has(jar.id) && <EssentialHint suggestion={essentials.get(jar.id)!} planned={jar.planned} />}
          </View>
        ))}
        <NewJar />
      </Card>
    </ScrollView>
  );
}

function ItemSection({
  kind,
  title,
  placeholder,
  items,
}: {
  kind: MoneyItem['kind'];
  title: string;
  placeholder: string;
  items: MoneyItem[];
}) {
  const { update } = useBudget();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const cents = parseDollars(amount);
  const canAdd = name.trim() !== '' && cents !== null && cents > 0;
  const mine = items.filter((i) => i.kind === kind);

  const add = () => {
    if (!canAdd) return;
    update((st) => addItem(st, { name, kind, amount: cents }));
    setName('');
    setAmount('');
    Keyboard.dismiss();
  };

  const confirmRemove = (item: MoneyItem) =>
    Alert.alert(`Remove ${item.name}?`, undefined, [
      { text: 'Keep', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => update((st) => removeItem(st, item.id)) },
    ]);

  return (
    <Card>
      <T bold size={21}>{title}</T>
      {mine.map((item) => (
        <View key={item.id} style={styles.row}>
          <T size={19} style={styles.grow} numberOfLines={1}>{item.name}</T>
          <MoneyField
            value={item.amount}
            onChange={(c) => (c > 0 ? update((st) => updateItem(st, item.id, { amount: c })) : confirmRemove(item))}
            accessibilityLabel={`${item.name} amount`}
          />
          <Button label="✕" kind="plain" onPress={() => confirmRemove(item)} accessibilityLabel={`Remove ${item.name}`} />
        </View>
      ))}
      <View style={styles.row}>
        <Field value={name} onChangeText={setName} placeholder={placeholder} maxLength={30} style={styles.grow} accessibilityLabel={`New ${kind === 'income' ? 'money in' : 'bill'} name`} />
        <Field value={amount} onChangeText={setAmount} placeholder="$0" keyboardType="decimal-pad" style={styles.amount} accessibilityLabel={`New ${kind === 'income' ? 'money in' : 'bill'} amount`} />
      </View>
      <Button label="+ Add" onPress={add} disabled={!canAdd} accessibilityLabel={`Add ${kind === 'income' ? 'money in' : 'bill'}`} />
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, paddingTop: 4, paddingBottom: 40, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { textAlign: 'center' },
  center: { alignItems: 'center', gap: 4 },
  centerText: { textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1, minWidth: 0 },
  amount: { width: 120, textAlign: 'right' },
  jarName: { gap: 4 },
  jarBlock: { gap: 8 },
  rowTight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pencil: { paddingHorizontal: 8 },
});
