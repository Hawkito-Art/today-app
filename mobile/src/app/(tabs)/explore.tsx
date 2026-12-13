import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { DaySummary } from '@/api/types';
import { DayRow } from '@/components/day-row';
import { OfflineBanner } from '@/components/offline-banner';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useDaysByMonth, useSearchDays } from '@/hooks/use-api';
import { useTheme } from '@/hooks/use-theme';
import { monthCells, shiftMonth, WEEKDAYS, weeksOf } from '@/lib/calendar';
import { calendarDate, monthName } from '@/lib/dates';

const OFFICIAL_GREEN = '#1B5E20';

export default function ExploreScreen() {
  const theme = useTheme();
  const today = calendarDate();

  const [month, setMonth] = useState(today.month);
  const [selectedDay, setSelectedDay] = useState(today.day);
  const [query, setQuery] = useState('');

  const monthQuery = useDaysByMonth(month);
  const search = useSearchDays(query);

  const byDay = useMemo(() => {
    const map = new Map<number, DaySummary[]>();
    for (const item of monthQuery.data?.items ?? []) {
      const list = map.get(item.day) ?? [];
      list.push(item);
      map.set(item.day, list);
    }
    return map;
  }, [monthQuery.data]);

  const weeks = useMemo(() => weeksOf(monthCells(month)), [month]);
  const entries = byDay.get(selectedDay) ?? [];

  function goToMonth(delta: number) {
    const next = shiftMonth(month, delta);
    setMonth(next);
    setSelectedDay(next === today.month ? today.day : 1);
  }

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <OfflineBanner />

          <View
            style={[
              styles.searchBox,
              { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
            ]}>
            <ThemedText type="small" themeColor="textSecondary">
              🔍
            </ThemedText>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar un día (ej. coral)"
              placeholderTextColor={theme.textSecondary}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              style={[styles.searchInput, { color: theme.text }]}
            />
            {query.length > 0 ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" onPress={() => setQuery('')}>
                <ThemedText type="small" themeColor="textSecondary">
                  ✕
                </ThemedText>
              </Pressable>
            ) : null}
          </View>

          {search.active ? (
            <View style={styles.results}>
              <ThemedText type="small" themeColor="textSecondary">
                {search.loading
                  ? `Buscando «${search.query}»…`
                  : `${search.data?.count ?? 0} ${(search.data?.count ?? 0) === 1 ? 'resultado' : 'resultados'}`}
              </ThemedText>

              {search.error ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {search.error}
                </ThemedText>
              ) : null}

              {!search.loading && (search.data?.count ?? 0) === 0 && !search.error ? (
                <ThemedText type="small" themeColor="textSecondary">
                  No hay días que coincidan con «{search.query}».
                </ThemedText>
              ) : null}

              {(search.data?.items ?? []).map((item) => (
                <DayRow key={item.id} day={item} />
              ))}
            </View>
          ) : (
            <View style={styles.calendarBlock}>
              <View style={styles.monthNav}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mes anterior"
                  hitSlop={12}
                  onPress={() => goToMonth(-1)}>
                  <ThemedText style={styles.navGlyph}>‹</ThemedText>
                </Pressable>

                <View style={styles.monthCenter}>
                  <ThemedText style={styles.monthLabel}>{monthName(month)}</ThemedText>
                  {month !== today.month ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setMonth(today.month);
                        setSelectedDay(today.day);
                      }}>
                      <ThemedText type="small" themeColor="textSecondary">
                        volver a hoy
                      </ThemedText>
                    </Pressable>
                  ) : null}
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mes siguiente"
                  hitSlop={12}
                  onPress={() => goToMonth(1)}>
                  <ThemedText style={styles.navGlyph}>›</ThemedText>
                </Pressable>
              </View>

              <View style={styles.weekRow}>
                {WEEKDAYS.map((weekday) => (
                  <View key={weekday} style={styles.cell}>
                    <ThemedText type="small" themeColor="textSecondary">
                      {weekday}
                    </ThemedText>
                  </View>
                ))}
              </View>

              {weeks.map((week, weekIndex) => (
                <View key={weekIndex} style={styles.weekRow}>
                  {week.map((day, dayIndex) => {
                    if (day === null) {
                      return <View key={`blank-${weekIndex}-${dayIndex}`} style={styles.cell} />;
                    }

                    const isSelected = day === selectedDay;
                    const hasEntries = byDay.has(day);

                    return (
                      <Pressable
                        key={day}
                        accessibilityRole="button"
                        accessibilityLabel={`${day} de ${monthName(month)}${hasEntries ? ', con días' : ''}`}
                        onPress={() => setSelectedDay(day)}
                        style={[styles.cell, styles.dayCell, isSelected && { backgroundColor: theme.text }]}>
                        <ThemedText style={[styles.cellText, isSelected && { color: theme.background }]}>
                          {day}
                        </ThemedText>
                        <View
                          style={[
                            styles.dot,
                            {
                              backgroundColor: hasEntries
                                ? isSelected
                                  ? theme.background
                                  : OFFICIAL_GREEN
                                : 'transparent',
                            },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              ))}

              <View style={styles.dayHeader}>
                <ThemedText style={styles.dayTitle}>
                  {selectedDay} de {monthName(month)}
                </ThemedText>
                {entries.length > 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {entries.length} {entries.length === 1 ? 'día' : 'días'}
                  </ThemedText>
                ) : null}
              </View>

              {monthQuery.loading && !monthQuery.data ? (
                <View style={styles.loading}>
                  <ActivityIndicator color={theme.text} />
                </View>
              ) : monthQuery.error ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {monthQuery.error}
                </ThemedText>
              ) : entries.length > 0 ? (
                <View style={styles.entries}>
                  {entries.map((item) => (
                    <DayRow key={item.id} day={item} />
                  ))}
                </View>
              ) : (
                <ThemedText type="small" themeColor="textSecondary">
                  {byDay.size === 0
                    ? `Todavía no hay días cargados en ${monthName(month)}.`
                    : `No hay días cargados para el ${selectedDay} de ${monthName(month)}.`}
                </ThemedText>
              )}
            </View>
          )}
        </ScrollView>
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
    gap: Spacing.four,
    padding: Spacing.four,
    paddingBottom: Spacing.six,
  },
  searchBox: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: Spacing.one,
  },
  results: {
    gap: Spacing.two,
  },
  calendarBlock: {
    gap: Spacing.two,
  },
  monthNav: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  monthCenter: {
    alignItems: 'center',
  },
  monthLabel: {
    fontSize: 20,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  navGlyph: {
    fontSize: 28,
    fontWeight: '600',
  },
  weekRow: {
    flexDirection: 'row',
  },
  cell: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingVertical: Spacing.one,
  },
  dayCell: {
    borderRadius: 10,
  },
  cellText: {
    fontSize: 15,
    fontWeight: '500',
  },
  dot: {
    borderRadius: 2,
    height: 4,
    marginTop: 2,
    width: 4,
  },
  dayHeader: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  dayTitle: {
    fontSize: 18,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  entries: {
    gap: Spacing.two,
  },
  loading: {
    paddingVertical: Spacing.four,
  },
});
