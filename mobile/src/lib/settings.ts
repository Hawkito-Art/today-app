import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_SETTINGS, parseSettings, type ReminderSettings } from '@/lib/reminders';

const STORAGE_KEY = 'reminder:v1';

export async function loadSettings(): Promise<ReminderSettings> {
  try {
    return parseSettings(await AsyncStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: ReminderSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // The screen keeps the in-memory value; the next change retries the write.
  }
}
