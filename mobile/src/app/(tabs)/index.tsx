import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { API_BASE_URL } from '@/api/client';
import { DayCard } from '@/components/day-card';
import { OfflineBanner } from '@/components/offline-banner';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useDaysByDate } from '@/hooks/use-api';
import { useTheme } from '@/hooks/use-theme';
import { calendarDate, longDate, sentenceFor } from '@/lib/dates';

export default function TodayScreen() {
  const theme = useTheme();
  const today = calendarDate();
  const { data, error, loading, refresh } = useDaysByDate(today.month, today.day);

  const days = data?.items ?? [];
  const headline = loading && days.length === 0 ? 'Buscando qué se celebra hoy…' : sentenceFor(days.map((day) => day.name));

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <FlatList
          data={days}
          keyExtractor={(day) => String(day.id)}
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={theme.text} />}
          ListHeaderComponent={
            <View style={styles.header}>
              <OfflineBanner />
              <ThemedText type="small" themeColor="textSecondary">
                {longDate().toUpperCase()}
              </ThemedText>
              <ThemedText style={styles.headline}>{headline}</ThemedText>
            </View>
          }
          ListEmptyComponent={
            loading ? undefined : (
              <View style={[styles.empty, { borderColor: theme.backgroundSelected }]}>
                <ThemedText type="subtitle" style={styles.emptyTitle}>
                  Sin efemérides cargadas
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {error
                    ? `${error}\n\nAPI: ${API_BASE_URL}`
                    : 'Todavía no hay días internacionales para esta fecha en la base de datos.'}
                </ThemedText>
              </View>
            )
          }
          ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
          renderItem={({ item }) => <DayCard day={item} />}
        />

        {error && days.length > 0 ? (
          <View style={styles.footer}>
            <ThemedText type="small" themeColor="textSecondary">
              {error} · API: {API_BASE_URL}
            </ThemedText>
          </View>
        ) : null}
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
    padding: Spacing.four,
    paddingBottom: Spacing.six,
  },
  header: {
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  headline: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
  },
  empty: {
    borderRadius: 16,
    borderWidth: 1,
    gap: Spacing.two,
    padding: Spacing.four,
  },
  emptyTitle: {
    fontSize: 20,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
  },
});
