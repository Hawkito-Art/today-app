import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { api } from '@/api/client';
import { sentenceFor } from '@/lib/dates';
import {
  planReminders,
  reminderTitle,
  upcomingDates,
  type ReminderSettings,
} from '@/lib/reminders';

const CHANNEL_ID = 'recordatorio-diario';

// Pin foreground behaviour instead of relying on the platform default: the daily
// reminder is only useful if it is actually visible and audible.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type ScheduleResult = {
  scheduled: number;
  reason: 'ok' | 'disabled' | 'denied' | 'error';
  message?: string;
};

async function ensureChannel() {
  if (Platform.OS !== 'android') {
    return;
  }
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Recordatorio diario',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

/**
 * Rebuild the whole horizon: cancel what is pending and schedule one
 * notification per upcoming date that actually has observances.
 *
 * The app calls this on launch and whenever the settings change, which is what
 * keeps the 30-day window from running dry.
 */
export async function rescheduleReminders(
  settings: ReminderSettings,
  options: { requestPermission?: boolean } = {}
): Promise<ScheduleResult> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();

    if (!settings.enabled) {
      return { scheduled: 0, reason: 'disabled' };
    }

    await ensureChannel();

    let granted = (await Notifications.getPermissionsAsync()).granted;
    if (!granted && options.requestPermission) {
      granted = (await Notifications.requestPermissionsAsync()).granted;
    }
    if (!granted) {
      return { scheduled: 0, reason: 'denied' };
    }

    const now = new Date();
    const dateKeys = upcomingDates(now).map((item) => item.dateKey);
    const namesByDate = await api.namesByDates(dateKeys);
    const plans = planReminders(namesByDate, settings, now);

    for (const plan of plans) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: reminderTitle(plan.names),
          body: sentenceFor(plan.names),
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: plan.fireAt,
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        },
      });
    }

    return { scheduled: plans.length, reason: 'ok' };
  } catch (error) {
    return {
      scheduled: 0,
      reason: 'error',
      message: error instanceof Error ? error.message : 'No se pudieron programar los avisos',
    };
  }
}

export async function scheduledCount(): Promise<number> {
  try {
    return (await Notifications.getAllScheduledNotificationsAsync()).length;
  } catch {
    return 0;
  }
}
