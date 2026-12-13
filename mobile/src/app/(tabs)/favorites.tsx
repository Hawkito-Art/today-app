import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayRow } from '@/components/day-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useFavoriteStore } from '@/lib/favorites';
import { sortByDate } from '@/lib/favorites-state';

export default function FavoritesScreen() {
  const { favorites, toggleFavorite } = useFavoriteStore();
  const sorted = useMemo(() => sortByDate(favorites), [favorites]);

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        {sorted.length === 0 ? (
          <View style={styles.empty}>
            <ThemedText type="subtitle" style={styles.emptyTitle}>
              Todavía no guardaste ninguno
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Abrí cualquier día y tocá el corazón arriba a la derecha. Los guardados quedan acá y
              se ordenan por fecha.
            </ThemedText>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <ThemedText type="small" themeColor="textSecondary">
              {sorted.length} {sorted.length === 1 ? 'día guardado' : 'días guardados'}
            </ThemedText>

            {sorted.map((day) => (
              <View key={day.id} style={styles.row}>
                <View style={styles.rowMain}>
                  <DayRow day={day} showDate />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar ${day.name} de favoritos`}
                  hitSlop={10}
                  onPress={() => void toggleFavorite(day)}
                  style={styles.removeButton}>
                  <ThemedText style={styles.removeGlyph}>♥</ThemedText>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  safeArea: {
    alignSelf: 'center',
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  content: {
    gap: Spacing.two,
    padding: Spacing.four,
    paddingBottom: Spacing.six,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  rowMain: {
    flex: 1,
  },
  removeButton: {
    padding: Spacing.two,
  },
  removeGlyph: {
    color: '#D32F2F',
    fontSize: 20,
  },
  empty: {
    gap: Spacing.two,
    padding: Spacing.four,
  },
  emptyTitle: {
    fontSize: 22,
  },
});
