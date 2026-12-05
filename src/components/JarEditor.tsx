// MAKE YOUR OWN JARS: the "+ Add your own jar" form under the jar list, and the
// ✏️ editor on each jar (new name, new emoji, or remove).
// The starter jars (Groceries, Gas, Shopping, Fun) stay; these are extra.
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, Keyboard, StyleSheet, View } from 'react-native';

import { addJar, removeJar, renameJar, setJarPlan } from '../budget/budget';
import { parseDollars } from '../budget/money';
import type { Jar } from '../budget/types';
import { makeId, NAME_MAX_LENGTH } from '../budget/util';
import { useBudget } from '../state/BudgetProvider';
import { Button, Field, T } from './ui';

export const JAR_EMOJIS = ['💖', '🎮', '🎁', '☕', '💅', '🐶', '📚', '🚌', '🎵', '👟'];

function EmojiPicker({ value, onChange }: { value: string; onChange: (e: string) => void }) {
  return (
    <View style={styles.emojis} accessibilityRole="radiogroup" accessibilityLabel="Jar emoji">
      {JAR_EMOJIS.map((e) => (
        <Button
          key={e}
          label={e}
          kind={e === value ? 'solid' : 'soft'}
          onPress={() => onChange(e)}
          accessibilityLabel={`Emoji ${e}`}
          style={styles.emoji}
        />
      ))}
    </View>
  );
}

/** The "+ Add your own jar" button, which opens a small form. */
export function NewJar() {
  const { update } = useBudget();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(JAR_EMOJIS[0]);
  const [amount, setAmount] = useState('');
  const cents = amount.trim() === '' ? 0 : parseDollars(amount);
  const valid = name.trim() !== '' && cents !== null;

  if (!open) return <Button label="+ Add your own jar" onPress={() => setOpen(true)} />;

  const close = () => {
    setOpen(false);
    setName('');
    setAmount('');
    setEmoji(JAR_EMOJIS[0]);
    Keyboard.dismiss();
  };
  const add = () => {
    if (!valid) return;
    const id = makeId();
    update((st) => setJarPlan(addJar(st, name, emoji, () => id), id, cents));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    close();
  };

  return (
    <View style={styles.box}>
      <T bold size={19}>✨ New jar</T>
      <EmojiPicker value={emoji} onChange={setEmoji} />
      <Field value={name} onChangeText={setName} placeholder="Name (like Coffee)" maxLength={NAME_MAX_LENGTH} accessibilityLabel="New jar name" />
      <Field value={amount} onChangeText={setAmount} placeholder="Amount this month (optional)" keyboardType="decimal-pad" accessibilityLabel="New jar amount" />
      <View style={styles.row}>
        <Button label="Cancel" kind="plain" onPress={close} />
        <Button label="+ Add jar" kind="solid" onPress={add} disabled={!valid} style={styles.grow} />
      </View>
    </View>
  );
}

/** The editor that opens under a jar when you tap ✏️. */
export function EditJar({ jar, onDone }: { jar: Jar; onDone: () => void }) {
  const { update } = useBudget();
  const [name, setName] = useState(jar.name);
  const [emoji, setEmoji] = useState(jar.emoji);

  const save = () => {
    if (name.trim() === '') return;
    update((st) => renameJar(st, jar.id, name, emoji));
    Keyboard.dismiss();
    onDone();
  };
  const remove = () =>
    Alert.alert(
      `Remove ${jar.name}?`,
      jar.spent > 0 ? 'What you already spent from it still counts until the month ends.' : undefined,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            update((st) => removeJar(st, jar.id));
            onDone();
          },
        },
      ],
    );

  return (
    <View style={styles.box}>
      <EmojiPicker value={emoji} onChange={setEmoji} />
      <Field value={name} onChangeText={setName} maxLength={NAME_MAX_LENGTH} accessibilityLabel={`New name for ${jar.name}`} />
      <View style={styles.row}>
        <Button label="🗑️ Remove" kind="plain" onPress={remove} accessibilityLabel={`Remove ${jar.name} jar`} />
        <Button label="Save" kind="solid" onPress={save} disabled={name.trim() === ''} style={styles.grow} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 10 },
  emojis: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emoji: { width: 52, paddingHorizontal: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grow: { flex: 1 },
});
