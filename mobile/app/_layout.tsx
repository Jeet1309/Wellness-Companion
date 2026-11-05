import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { Outfit_700Bold } from '@expo-google-fonts/outfit';
import { useFonts } from 'expo-font';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import 'react-native-reanimated';
import { initializeDatabase } from '@/src/database';
import { colors } from '@/src/theme';
import { configureNotifications, syncReminders } from '@/src/notifications';
import { maybeAutoBackup } from '@/src/backup';
import { loadAppSettings } from '@/src/settings';
import { setAiSettings, setApiBaseUrl } from '@/src/api';
import { FeedbackPrompt } from '@/src/FeedbackPrompt';

SplashScreen.preventAutoHideAsync();
configureNotifications();

function ReminderSync() {
  const db = useSQLiteContext();
  useEffect(() => {
    const applySettings = async () => {
      const settings = await loadAppSettings(db);
      setApiBaseUrl(settings.baseUrl || null);
      setAiSettings(settings);
    };
    const run = () => {
      void applySettings().catch((error) => console.warn('[settings]', error));
      void maybeAutoBackup(db).catch((error) => console.warn('[backup]', error));
      void syncReminders(db).catch((error) => console.warn('[reminders]', error));
    };
    run();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    const timer = setInterval(run, 10 * 60 * 1000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [db]);
  return null;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Outfit_700Bold,
  });

  useEffect(() => {
    if (fontError) throw fontError;
    if (fontsLoaded) void SplashScreen.hideAsync();
  }, [fontError, fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
      <SQLiteProvider databaseName="wellness-companion.db" onInit={initializeDatabase}>
        <ReminderSync />
        <FeedbackPrompt />
        <StatusBar style="dark" />
        <Stack screenOptions={{ contentStyle: { backgroundColor: colors.ground }, headerShown: false }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profile" options={{ presentation: 'card' }} />
          <Stack.Screen name="settings" options={{ presentation: 'card' }} />
        </Stack>
      </SQLiteProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}


