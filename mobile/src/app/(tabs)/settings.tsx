import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { rescheduleReminders, scheduledCount, type ScheduleResult } from '@/lib/notifications';
import { DEFAULT_SETTINGS, HORIZON_DAYS, type ReminderSettings } from '@/lib/reminders';
import { loadSettings, saveSettings } from '@/lib/settings';

const HOURS = Array.from({ length: 24 }, (_, index) => index);
const MINUTES = [0, 15, 30, 45];

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function describe(result: ScheduleResult): string {
  switch (result.reason) {
    case 'ok':
      return result.scheduled === 0
        ? 'No hay días cargados en los próximos días, así que no se programó ningún aviso.'
        : `${result.scheduled} avisos programados para los próximos ${HORIZON_DAYS} días.`;
    case 'disabled':
      return 'Recordatorio desactivado.';
    case 'denied':
      return 'Falta el permiso de notificaciones. Activalo en los ajustes del sistema.';
    default:
      return result.message ?? 'No se pudieron programar los avisos.';
  }
}

export default function SettingsScreen() {
  const theme = useTheme();
  const [settings, setSettings] = useState<ReminderSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState('Cargando…');
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const stored = await loadSettings();
      if (cancelled) {
        return;
      }
      setSettings(stored);

      const pending = await scheduledCount();
      if (cancelled) {
        return;
      }
      setStatus(
        pending > 0
          ? `${pending} avisos pendientes.`
          : stored.enabled
            ? 'Activado, pero no hay avisos programados.'
            : 'Recordatorio desactivado.'
      );
    })();

    return () => {
      cancelled = true;
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  function apply(next: ReminderSettings) {
    setSettings(next);
    void saveSettings(next);

    if (timer.current) {
      clearTimeout(timer.current);
    }
    // Tapping through hours should not rebuild the horizon on every tap.
    timer.current = setTimeout(() => void run(next), 500);
  }

  async function run(next: ReminderSettings) {
    setBusy(true);
    const result = await rescheduleReminders(next, { requestPermission: next.enabled });
    setBusy(false);
    setStatus(describe(result));
  }

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.switchRow}>
            <View style={styles.switchLabel}>
              <ThemedText style={styles.label}>Recordatorio diario</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Un solo aviso por día con todos los días de esa fecha.
              </ThemedText>
            </View>
            <Switch
              value={settings.enabled}
              onValueChange={(enabled) => apply({ ...settings, enabled })}
              trackColor={{ true: '#1B5E20' }}
            />
          </View>

          <View style={styles.timeHeader}>
            <ThemedText type="small" themeColor="textSecondary">
              Hora del aviso
            </ThemedText>
            <ThemedText style={styles.time}>{pad(settings.hour)}:{pad(settings.minute)}</ThemedText>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.chips}>
              {HOURS.map((hour) => {
                const selected = hour === settings.hour;
                return (
                  <Pressable
                    key={hour}
                    accessibilityRole="button"
                    accessibilityLabel={`Hora ${hour}`}
                    accessibilityState={{ selected }}
                    onPress={() => apply({ ...settings, hour })}
                    style={[
                      styles.chip,
                      { backgroundColor: selected ? theme.text : theme.backgroundElement },
                    ]}>
                    <ThemedText
                      type="small"
                      style={{ color: selected ? theme.background : theme.text }}>
                      {pad(hour)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View style={styles.chips}>
            {MINUTES.map((minute) => {
              const selected = minute === settings.minute;
              return (
                <Pressable
                  key={minute}
                  accessibilityRole="button"
                  accessibilityLabel={`Minutos ${minute}`}
                  accessibilityState={{ selected }}
                  onPress={() => apply({ ...settings, minute })}
                  style={[
                    styles.chip,
                    { backgroundColor: selected ? theme.text : theme.backgroundElement },
                  ]}>
                  <ThemedText
                    type="small"
                    style={{ color: selected ? theme.background : theme.text }}>
                    :{pad(minute)}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.status, { backgroundColor: theme.backgroundElement }]}>
            <View style={styles.statusRow}>
              {busy ? <ActivityIndicator size="small" color={theme.text} /> : null}
              <ThemedText type="small" themeColor="textSecondary">
                {status}
              </ThemedText>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => void run(settings)}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: pressed ? theme.backgroundSelected : theme.backgroundElement },
            ]}>
            <ThemedText type="smallBold">Reprogramar ahora</ThemedText>
          </Pressable>

          <ThemedText type="small" themeColor="textSecondary">
            Los avisos se agendan para los próximos {HORIZON_DAYS} días cada vez que abrís la app.
            Si no la abrís en ese plazo, dejan de llegar hasta la próxima vez que la abras.
          </ThemedText>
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
  switchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.three,
  },
  switchLabel: {
    flex: 1,
    gap: Spacing.one,
  },
  label: {
    fontSize: 18,
    fontWeight: '700',
  },
  timeHeader: {
    alignItems: 'baseline',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  time: {
    fontSize: 24,
    fontWeight: '700',
  },
  chips: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  chip: {
    alignItems: 'center',
    borderRadius: 10,
    justifyContent: 'center',
    minWidth: 44,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.two,
  },
  status: {
    borderRadius: 12,
    padding: Spacing.three,
  },
  statusRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  button: {
    alignItems: 'center',
    borderRadius: 12,
    padding: Spacing.three,
  },
});
