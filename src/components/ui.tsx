// Small building blocks shared by every screen, so the look stays consistent.
import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, TextProps, View, ViewStyle } from 'react-native';

import { centsToInput, Cents, parseDollars } from '../budget/money';
import { fonts, radius, TAP_HEIGHT, useColors } from '../theme';

export function Card({ children, soft, style }: { children: ReactNode; soft?: boolean; style?: ViewStyle }) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: soft ? c.soft : c.card, borderColor: c.line }, style]}>{children}</View>
  );
}

/** Text in the app font. tone: 'main' | 'mute' | 'accent' | 'good' | 'bad' */
export function T({
  tone = 'main',
  bold,
  size = 17,
  style,
  ...rest
}: TextProps & { tone?: 'main' | 'mute' | 'accent' | 'good' | 'bad'; bold?: boolean; size?: number }) {
  const c = useColors();
  const color = { main: c.fg, mute: c.mute, accent: c.accent, good: c.good, bad: c.bad }[tone];
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      style={[{ color, fontSize: size, fontFamily: bold ? fonts.bold : fonts.regular }, style]}
      {...rest}
    />
  );
}

export function Button({
  label,
  onPress,
  kind = 'soft',
  accessibilityLabel,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'soft' | 'solid' | 'plain';
  accessibilityLabel?: string;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const c = useColors();
  const bg = kind === 'solid' ? c.accent : kind === 'soft' ? c.soft : 'transparent';
  const fg = kind === 'solid' ? c.card : c.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, borderColor: kind === 'plain' ? 'transparent' : c.line, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Text maxFontSizeMultiplier={1.4} style={{ color: fg, fontFamily: fonts.bold, fontSize: 18 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A plain text box in the app's style. */
export function Field(props: React.ComponentProps<typeof TextInput>) {
  const c = useColors();
  return (
    <TextInput
      placeholderTextColor={c.mute}
      maxFontSizeMultiplier={1.4}
      {...props}
      style={[styles.field, { color: c.fg, borderColor: c.line, backgroundColor: c.card }, props.style]}
    />
  );
}

/**
 * A dollar box that saves when you're done typing (or press Done).
 * It turns the text into cents with parseDollars, so there's no rounding.
 */
export function MoneyField({
  value,
  onChange,
  accessibilityLabel,
  style,
}: {
  value: Cents;
  onChange: (cents: Cents) => void;
  accessibilityLabel: string;
  style?: ViewStyle;
}) {
  const [text, setText] = useState(centsToInput(value));
  useEffect(() => setText(centsToInput(value)), [value]);
  const commit = () => {
    const cents = text.trim() === '' ? 0 : parseDollars(text);
    if (cents === null) setText(centsToInput(value)); // not a valid amount: put the old one back
    else if (cents !== value) onChange(cents);
  };
  return (
    <Field
      value={text}
      onChangeText={setText}
      onBlur={commit}
      onSubmitEditing={commit}
      keyboardType="decimal-pad"
      returnKeyType="done"
      placeholder="$0"
      selectTextOnFocus
      accessibilityLabel={accessibilityLabel}
      style={[styles.money, style]}
    />
  );
}

/** Progress bar: mint while OK, red when over. fill is 0 to 1. */
export function Bar({ fill, over }: { fill: number; over: boolean }) {
  const c = useColors();
  return (
    <View style={[styles.bar, { backgroundColor: c.soft }]}>
      <View style={{ width: `${Math.round(fill * 100)}%`, height: '100%', backgroundColor: over ? c.bad : c.good, borderRadius: 8 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: radius.card, padding: 16, gap: 10 },
  button: {
    minHeight: TAP_HEIGHT,
    paddingHorizontal: 18,
    borderRadius: radius.button,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    minHeight: TAP_HEIGHT,
    borderWidth: 2,
    borderRadius: radius.button,
    paddingHorizontal: 14,
    fontFamily: fonts.regular,
    fontSize: 18,
  },
  money: { width: 120, textAlign: 'right' },
  bar: { height: 14, borderRadius: 8, overflow: 'hidden' },
  choices: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1,
    minHeight: TAP_HEIGHT,
    borderRadius: radius.button,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggle: { alignSelf: 'flex-start', borderWidth: 2, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, minHeight: 36, justifyContent: 'center' },
});

/** A row of big buttons where exactly one is chosen (like 5% / 10% / 20%). */
export function Choice<V extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: V; label: string; accessibilityLabel?: string }[];
  value: V | null;
  onChange: (v: V) => void;
  label: string;
}) {
  const c = useColors();
  return (
    <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={o.accessibilityLabel ?? o.label}
            onPress={() => onChange(o.value)}
            style={[styles.choice, { backgroundColor: selected ? c.accent : c.soft, borderColor: selected ? c.accent : c.line }]}
          >
            <Text maxFontSizeMultiplier={1.4} style={{ color: selected ? c.card : c.accent, fontFamily: fonts.bold, fontSize: 17 }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small on/off pill, e.g. 🏠 Need / 🎈 Want. */
export function Toggle({
  on,
  onLabel,
  offLabel,
  onPress,
  accessibilityLabel,
}: {
  on: boolean;
  onLabel: string;
  offLabel: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={8}
      style={[styles.toggle, { backgroundColor: on ? c.soft : c.card, borderColor: on ? c.accent : c.line }]}
    >
      <Text maxFontSizeMultiplier={1.4} style={{ color: on ? c.accent : c.mute, fontFamily: fonts.bold, fontSize: 15 }}>
        {on ? onLabel : offLabel}
      </Text>
    </Pressable>
  );
}
