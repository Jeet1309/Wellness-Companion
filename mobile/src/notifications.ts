import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { localDateKey, shiftDateKey } from './date';
import { sumNutrition } from './metrics';
import { getProfile, listEventsForDate, listFoodForDate } from './repository';
import { feedbackExportStatus } from './feedback';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const CHANNEL = 'wellness-reminders';

let syncing = false;
let channelUnavailable = false;

type Lead = { hoursBefore: number; at: 'event' | 'morning' };

function categoryLeads(title: string): Lead[] {
  const text = title.toLowerCase();
  if (/\b(test|exam|quiz|presentation|viva|demo|midterm|final)\b/.test(text)) {
    return [{ hoursBefore: 48, at: 'morning' }, { hoursBefore: 24, at: 'morning' }];
  }
  if (/\b(birthday|anniversary)\b/.test(text)) {
    return [{ hoursBefore: 24, at: 'morning' }, { hoursBefore: 4, at: 'event' }];
  }
  if (/\b(class|lecture|seminar|lab|tutorial|workshop)\b/.test(text)) {
    return [{ hoursBefore: 1, at: 'event' }];
  }
  if (/\b(appointment|interview|doctor|dentist|meeting)\b/.test(text)) {
    return [{ hoursBefore: 24, at: 'morning' }, { hoursBefore: 1, at: 'event' }];
  }
  return [{ hoursBefore: 0.5, at: 'event' }];
}

function eventStart(dateKey: string, startTime: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour, minute] = startTime.split(':').map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

function morningOf(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9, 0, 0, 0);
}

export function configureNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android' || channelUnavailable) return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: undefined,
    });
  } catch (error) {
    channelUnavailable = true;
    console.warn('[reminders] channel unavailable in this runtime', error);
  }
}

export async function syncReminders(db: SQLiteDatabase): Promise<void> {
  if (syncing) return;
  syncing = true;
  try {
    if (!(await ensurePermission())) { console.warn('[reminders] permission not granted'); return; }
    await ensureChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();

  const now = new Date();
  const today = localDateKey(now);
  const profile = await getProfile(db);
  const foods = await listFoodForDate(db, today);
  const totals = sumNutrition(foods);

  const calorieLeft = profile.calorieTarget === null ? null : Math.max(0, Math.round(profile.calorieTarget - totals.calories));
  const proteinLeft = profile.proteinTarget === null ? null : Math.max(0, Math.round(profile.proteinTarget - totals.protein));
  const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0, 0, 0);
  if ((calorieLeft ?? 0) > 0 || (proteinLeft ?? 0) > 0) {
    if (evening.getTime() > now.getTime()) {
      const parts: string[] = [];
      if (calorieLeft) parts.push(`${calorieLeft.toLocaleString()} kcal`);
      if (proteinLeft) parts.push(`${proteinLeft} g protein`);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Still room today',
          body: `${parts.join(' and ')} left to hit your targets.`,
          data: { kind: 'goal' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: evening },
      });
    }
  }

  let scheduled = 0;
  for (let offset = 0; offset < 14 && scheduled < 40; offset += 1) {
    const dateKey = shiftDateKey(today, offset);
    const events = await listEventsForDate(db, dateKey);
    for (const event of events) {
      const start = eventStart(event.date_key ?? dateKey, event.start_time);
      for (const lead of categoryLeads(event.title)) {
        const when = lead.at === 'morning' ? morningOf(new Date(start.getTime() - lead.hoursBefore * HOUR)) : new Date(start.getTime() - lead.hoursBefore * HOUR);
        if (when.getTime() <= now.getTime() + 60 * 1000) continue;
        const label = lead.hoursBefore >= 24
          ? `${Math.round(lead.hoursBefore / 24)} day${lead.hoursBefore >= 48 ? 's' : ''} before`
          : lead.hoursBefore >= 1
            ? `${lead.hoursBefore} hour${lead.hoursBefore >= 2 ? 's' : ''} before`
            : 'soon';
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `${event.title} ${label}`,
            body: `Starts at ${event.start_time}${event.location ? ` · ${event.location}` : ''}.`,
            data: { kind: 'event', dateKey },
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
        });
        scheduled += 1;
        if (scheduled >= 40) break;
      }
      if (scheduled >= 40) break;
    }
  }
    const feedback = await feedbackExportStatus(db);
    if (feedback.due) {
      const nowDate = new Date();
      const next = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate(), 19, 0, 0, 0);
      if (next.getTime() <= nowDate.getTime()) next.setDate(next.getDate() + (7 - next.getDay()) % 7 || 7);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Weekly AI review due',
          body: 'Export your feedback pack from Settings and run the review skill.',
          data: { kind: 'feedback-review' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: next },
      });
    }
  } finally {
    syncing = false;
  }
}
