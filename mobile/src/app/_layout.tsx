import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { rescheduleReminders } from '@/lib/notifications';
import { loadSettings } from '@/lib/settings';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  // Opening the app is what keeps the notification horizon from running dry.
  useEffect(() => {
    void (async () => {
      const settings = await loadSettings();
      if (settings.enabled) {
        await rescheduleReminders(settings);
      }
    })();
  }, []);

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="day/[id]" options={{ title: 'Detalle' }} />
      </Stack>
    </ThemeProvider>
  );
}
