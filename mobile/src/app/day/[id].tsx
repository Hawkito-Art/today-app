import { Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { DayDetail } from '@/api/types';
import { FavoriteButton } from '@/components/favorite-button';
import { OfficialBadge } from '@/components/official-badge';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useDay } from '@/hooks/use-api';
import { useTheme } from '@/hooks/use-theme';
import { monthName } from '@/lib/dates';
import { shareDay } from '@/lib/share';

export default function DayDetailScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Number(params.id);
  const { data: day, error, loading } = useDay(Number.isFinite(id) ? id : 0);

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen
        options={{
          title: day?.name ?? 'Detalle',
          headerRight: day ? () => <FavoriteButton day={day} /> : undefined,
        }}
      />
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        {loading && !day ? (
          <View style={styles.centered}>
            <ActivityIndicator color={theme.text} />
          </View>
        ) : day ? (
          <DayContent day={day} />
        ) : (
          <View style={styles.centered}>
            <ThemedText type="small" themeColor="textSecondary">
              {error ?? 'No se encontró este día'}
            </ThemedText>
          </View>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

function DayContent({ day }: { day: DayDetail }) {
  const theme = useTheme();
  const curiosities = day.curiosities ?? [];
  const tags = day.tags ?? [];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.badges}>
        {day.official ? <OfficialBadge label="DÍA OFICIAL ONU" /> : null}
        <ThemedText type="small" themeColor="textSecondary">
          {day.day} de {monthName(day.month)}
        </ThemedText>
      </View>

      <ThemedText style={styles.title}>{day.name}</ThemedText>

      {day.summary ? (
        <ThemedText themeColor="textSecondary" style={styles.summary}>
          {day.summary}
        </ThemedText>
      ) : null}

      {day.why ? (
        <Section title="Por qué se celebra">
          <ThemedText style={styles.body}>{day.why}</ThemedText>
        </Section>
      ) : null}

      {curiosities.length > 0 ? (
        <Section title="Curiosidades">
          {curiosities.map((item, index) => (
            <View key={index} style={styles.bulletRow}>
              <ThemedText style={styles.bullet}>•</ThemedText>
              <ThemedText style={styles.body}>{item}</ThemedText>
            </View>
          ))}
        </Section>
      ) : null}

      {day.proclaimed_by || day.since ? (
        <Section title="Datos">
          {day.proclaimed_by ? (
            <ThemedText type="small" themeColor="textSecondary">
              Proclamado por {day.proclaimed_by}
              {day.since ? ` en ${day.since}` : ''}
            </ThemedText>
          ) : null}
          {tags.length > 0 ? (
            <View style={styles.tags}>
              {tags.map((tag) => (
                <View key={tag} style={[styles.tag, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {tag}
                  </ThemedText>
                </View>
              ))}
            </View>
          ) : null}
        </Section>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => void shareDay(day)}
          style={({ pressed }) => [
            styles.actionButton,
            { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
          ]}>
          <ThemedText type="smallBold">Compartir</ThemedText>
        </Pressable>

        {day.url ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => Linking.openURL(day.url as string)}
            style={({ pressed }) => [
              styles.actionButton,
              { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
            ]}>
            <ThemedText type="smallBold">Ver la fuente original</ThemedText>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <ThemedText style={styles.sectionTitle}>{title}</ThemedText>
      {children}
    </View>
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
  centered: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.four,
  },
  content: {
    gap: Spacing.four,
    padding: Spacing.four,
    paddingBottom: Spacing.six,
  },
  badges: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 36,
  },
  summary: {
    lineHeight: 22,
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  body: {
    flexShrink: 1,
    lineHeight: 24,
  },
  bulletRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  bullet: {
    lineHeight: 24,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tag: {
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  actions: {
    gap: Spacing.two,
  },
  actionButton: {
    alignItems: 'center',
    borderRadius: 12,
    padding: Spacing.three,
  },
});
