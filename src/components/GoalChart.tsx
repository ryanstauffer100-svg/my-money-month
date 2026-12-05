// Line graph of a goal's saved amount over time, with a dashed target line
// until the goal is reached. Touch and drag to read the amount on any day.
//
// Follows the chart rules: 2px line in the theme color, a faint wash under it,
// a dot for today with a ring in the card color, one solid hairline baseline,
// and text in text colors (never the line color).
import { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { dayKey, daysBetween, dayToDate, shortDay } from '../budget/dates';
import { formatCents } from '../budget/money';
import type { Cents } from '../budget/money';
import { useColors } from '../theme';
import { T } from './ui';

const HEIGHT = 150;
const PAD = { top: 14, bottom: 6, left: 4, right: 10 };

export function GoalChart({
  points,
  target,
  reached,
}: {
  points: { day: string; saved: Cents }[];
  target: Cents;
  reached: boolean;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const [touchX, setTouchX] = useState<number | null>(null);

  const first = points[0].day;
  const last = points[points.length - 1].day;
  const spanDays = Math.max(1, daysBetween(first, last));
  const maxSaved = Math.max(...points.map((p) => p.saved));
  const yMax = Math.max(target, maxSaved, 1) * 1.08;

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (day: string) => PAD.left + (daysBetween(first, day) / spanDays) * plotW;
  const y = (cents: Cents) => PAD.top + plotH - (Math.max(0, cents) / yMax) * plotH;
  const baseY = y(0);

  // A "step" line: the amount stays flat between changes, then jumps on the day it changed.
  let line = `M ${x(points[0].day)} ${y(points[0].saved)}`;
  for (const p of points.slice(1)) line += ` H ${x(p.day)} V ${y(p.saved)}`;
  const end = points[points.length - 1];
  const area = `${line} V ${baseY} H ${x(first)} Z`;

  // Touch readout: the amount on the day under your finger.
  const readout = (() => {
    if (touchX === null || plotW === 0) return null;
    const ratio = Math.min(1, Math.max(0, (touchX - PAD.left) / plotW));
    const dayOffset = Math.round(ratio * spanDays);
    const date = dayToDate(first);
    date.setDate(date.getDate() + dayOffset);
    const day = dayKey(date);
    const saved = [...points].reverse().find((p) => p.day <= day)?.saved ?? 0;
    return { day, saved, x: x(day) };
  })();

  const description =
    `Saved over time, from ${shortDay(first)} to ${shortDay(last)}: ` +
    `now ${formatCents(end.saved)}` +
    (reached ? ', goal reached.' : ` of a ${formatCents(target)} goal.`);

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={description}>
      <View style={styles.readoutRow}>
        <T tone="mute" size={14}>
          {readout ? `${shortDay(readout.day)}: ` : 'Saved over time'}
          {readout && <T bold size={14}>{formatCents(readout.saved)}</T>}
        </T>
        {!reached && <T tone="mute" size={14}>- - Goal {formatCents(target)}</T>}
      </View>
      <View
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => true}
        onResponderGrant={(e) => setTouchX(e.nativeEvent.locationX)}
        onResponderMove={(e) => setTouchX(e.nativeEvent.locationX)}
        onResponderRelease={() => setTouchX(null)}
        onResponderTerminate={() => setTouchX(null)}
        style={{ height: HEIGHT }}
      >
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {/* baseline: one recessive solid hairline */}
            <Line x1={PAD.left} x2={width - PAD.right} y1={baseY} y2={baseY} stroke={c.line} strokeWidth={1} />
            {/* target: dashed, until the goal is reached */}
            {!reached && (
              <Line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(target)}
                y2={y(target)}
                stroke={c.mute}
                strokeWidth={1.5}
                strokeDasharray="6 5"
              />
            )}
            <Path d={area} fill={c.accent} fillOpacity={0.1} />
            <Path d={line} stroke={c.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
            {readout && (
              <Line x1={readout.x} x2={readout.x} y1={PAD.top} y2={baseY} stroke={c.mute} strokeWidth={1} />
            )}
            {/* today: a dot with a ring in the card color */}
            <Circle cx={x(end.day)} cy={y(end.saved)} r={6} fill={c.card} />
            <Circle cx={x(end.day)} cy={y(end.saved)} r={4.5} fill={c.accent} />
          </Svg>
        )}
      </View>
      <View style={styles.axis}>
        <T tone="mute" size={13}>{shortDay(first)}</T>
        <T tone="mute" size={13}>Today</T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readoutRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
});
