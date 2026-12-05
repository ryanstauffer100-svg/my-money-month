// The suggestion shown on the food and gas jars, with a "Use this" button
// and a plain-language reason.
import { StyleSheet, View } from 'react-native';

import { formatCents } from '../budget/money';
import { applyEssential, EssentialSuggestion, MAX_ADJUST_PERCENT, STARTING_SHARE } from '../budget/suggest';
import { useBudget } from '../state/BudgetProvider';
import { useColors } from '../theme';
import { Button, T } from './ui';

const pct = (n: number) => `${Math.abs(n)}%`;

/** The reasons, one short line each. */
export function essentialReasons(e: EssentialSuggestion): string[] {
  const lines: string[] = [];
  if (e.basis === 'guess') {
    const savings = e.savingsUsed!;
    lines.push(
      `🌱 Starting guess: ${STARTING_SHARE[e.kind]}% of ${formatCents(e.guessFrom!)}` +
        ` (money after bills, minus ${savings.percent !== null ? `${savings.percent}% savings` : 'your savings goal'})`,
    );
  } else {
    lines.push(`📊 Average of ${e.monthsUsed} ${e.monthsUsed === 1 ? 'month' : 'months'}: ${formatCents(e.average!)}`);
    if (e.changePercent !== null && e.changePercent !== 0) {
      const dir = e.changePercent > 0 ? 'up' : 'down';
      lines.push(
        `💵 Money after bills ${dir} ${pct(e.changePercent)} → ${e.adjustPercent! > 0 ? '+' : '−'}${pct(e.adjustPercent!)}` +
          (e.capped ? ` (max ${MAX_ADJUST_PERCENT}%)` : ' (half the change)'),
      );
    } else if (e.changePercent === 0) {
      lines.push('💵 Money after bills is the same, so no change');
    }
  }
  if (e.lowered > 0) lines.push(`✂️ Lowered ${formatCents(e.lowered)} so your needs fit`);
  return lines;
}

export function EssentialHint({ suggestion, planned }: { suggestion: EssentialSuggestion; planned: number }) {
  const { update } = useBudget();
  const c = useColors();
  const using = planned === suggestion.amount;
  return (
    <View style={[styles.box, { backgroundColor: c.soft, borderColor: c.line }]}>
      <View style={styles.row}>
        <T style={styles.grow}>
          💡 <T bold>{formatCents(suggestion.amount)}</T>
          {suggestion.basis === 'guess' ? ' (starting guess)' : ' suggested'}
        </T>
        {using ? (
          <T tone="good" bold>✅ Using</T>
        ) : (
          <Button
            label="Use this"
            onPress={() => update((st) => applyEssential(st, suggestion))}
            accessibilityLabel={`Use ${formatCents(suggestion.amount)}`}
          />
        )}
      </View>
      {essentialReasons(suggestion).map((line) => (
        <T key={line} tone="mute" size={14}>{line}</T>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 2, borderRadius: 16, padding: 10, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grow: { flex: 1, minWidth: 0 },
});
