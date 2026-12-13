import { Pressable, StyleSheet } from 'react-native';

import type { DaySummary } from '@/api/types';
import { ThemedText } from '@/components/themed-text';
import { useFavoriteStore } from '@/lib/favorites';

/** Heart toggle for a day's detail header. */
export function FavoriteButton({ day }: { day: DaySummary }) {
  const { isFavorite, toggleFavorite } = useFavoriteStore();
  const saved = isFavorite(day.id);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? 'Quitar de favoritos' : 'Guardar en favoritos'}
      accessibilityState={{ selected: saved }}
      hitSlop={12}
      onPress={() => void toggleFavorite(day)}
      style={styles.button}>
      <ThemedText style={[styles.glyph, saved && styles.saved]}>{saved ? '♥' : '♡'}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  glyph: {
    fontSize: 24,
    lineHeight: 28,
  },
  saved: {
    color: '#D32F2F',
  },
});
