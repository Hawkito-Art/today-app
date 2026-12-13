import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { DaySummary } from '@/api/types';
import { OfficialBadge } from '@/components/official-badge';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { monthName } from '@/lib/dates';

export function DayCard({ day }: { day: DaySummary }) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={day.name}
      onPress={() => router.push({ pathname: '/day/[id]', params: { id: String(day.id) } })}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement,
          borderColor: theme.backgroundSelected,
        },
      ]}>
      <View style={styles.header}>
        {day.official ? <OfficialBadge /> : null}
        <ThemedText type="small" themeColor="textSecondary">
          {day.day} de {monthName(day.month)}
        </ThemedText>
      </View>

      <ThemedText style={styles.name}>{day.name}</ThemedText>

      {day.summary ? (
        <ThemedText type="small" themeColor="textSecondary" numberOfLines={3}>
          {day.summary}
        </ThemedText>
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          Toca para ver por qué se celebra
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  name: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 26,
  },
});
