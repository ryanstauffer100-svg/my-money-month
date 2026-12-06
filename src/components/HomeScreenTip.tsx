// WEB ONLY: a small tip telling iPhone friends to add the app to their Home Screen.
// It shows only in iPhone Safari when the app was NOT opened from the Home Screen.
// Why it matters: Safari may clear a website's saved data if it isn't opened for a
// while, but an app added to the Home Screen keeps its data.
import { Platform, StyleSheet } from 'react-native';

import { Card, T } from './ui';

function inIphoneSafariTab(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  // `standalone` only exists in iPhone/iPad Safari: false in a tab, true from the Home Screen.
  return (navigator as Navigator & { standalone?: boolean }).standalone === false;
}

export function HomeScreenTip() {
  if (!inIphoneSafariTab()) return null;
  return (
    <Card soft style={styles.card}>
      <T bold size={18}>📲 Keep your budget safe</T>
      <T size={16}>
        Tap <T bold size={16}>Share</T> (the square with the arrow), then <T bold size={16}>Add to Home Screen</T>.
        Open it from there so Safari keeps your data.
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: 4 } });
