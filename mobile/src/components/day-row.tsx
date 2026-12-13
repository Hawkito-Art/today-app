import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DaySummary } from '@/api/types';
import { OfficialBadge } from '@/components/official-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { monthName } from '@/lib/dates';

/** Compact entry used by the month browser and the search results. */
export function DayRow({ day, showDate = false }: { day: DaySummary; showDate?: boolean }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={day.name}
      onPress={() => router.push({ pathname: '/day/[id]', params: { id: String(day.id) } })}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: theme.backgroundSelected,
        },
      ]}>
      <View style={styles.body}>
        {showDate ? (
          <ThemedText type="small" themeColor="textSecondary">
            {day.day} de {monthName(day.month)}
          </ThemedText>
        ) : null}
        <View style={styles.titleRow}>
          {day.official ? <OfficialBadge /> : null}
          <ThemedText style={styles.name}>{day.name}</ThemedText>
        </View>
        {day.summary ? (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {day.summary}
          </ThemedText>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    borderRadius: 12,
    borderWidth: 1,
    padding: Spacing.three,
  },
  body: {
    gap: Spacing.one,
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  name: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
});
