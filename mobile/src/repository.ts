import type { SQLiteDatabase } from 'expo-sqlite';
import { initializeDatabase } from './database';
import type {
  CalendarEvent,
  ChatMessage,
  ChatSession,
  ExerciseEntry,
  FoodEntry,
  MealType,
  Profile,
  ProposedAction,
} from './types';
import { defaultProfile } from './types';
import { estimateActiveCalories, inferMet } from './metrics';
import { isValidDateKey, isValidEventInterval } from './validation';
import { findExerciseMatch, MATCH_CONFIDENCE } from './presetSearch';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function getProfile(db: SQLiteDatabase): Promise<Profile> {
  const row = await db.getFirstAsync<{
    age: number | null;
    height_cm: number | null;
    weight_kg: number | null;
    units: 'metric' | 'imperial';
    calorie_target: number;
    protein_target: number;
    carbs_target: number;
    fat_target: number;
    fibre_target: number;
    bmr_method: Profile['bmrMethod'];
    custom_bmr: number | null;
    timezone: string;
  }>('SELECT * FROM profile WHERE id = 1');

  if (!row) return defaultProfile;
  return {
    age: row.age,
    heightCm: row.height_cm,
    weightKg: row.weight_kg,
    units: row.units,
    calorieTarget: row.calorie_target,
    proteinTarget: row.protein_target,
    carbsTarget: row.carbs_target,
    fatTarget: row.fat_target,
    fibreTarget: row.fibre_target,
    bmrMethod: row.bmr_method,
    customBmr: row.custom_bmr,
    timezone: row.timezone,
  };
}

export async function saveProfile(db: SQLiteDatabase, profile: Profile): Promise<void> {
  await db.runAsync(
    `UPDATE profile SET age = ?, height_cm = ?, weight_kg = ?, units = ?, calorie_target = ?,
     protein_target = ?, carbs_target = ?, fat_target = ?, fibre_target = ?, bmr_method = ?,
     custom_bmr = ?, timezone = ? WHERE id = 1`,
    profile.age,
    profile.heightCm,
    profile.weightKg,
    profile.units,
    profile.calorieTarget,
    profile.proteinTarget,
    profile.carbsTarget,
    profile.fatTarget,
    profile.fibreTarget,
    profile.bmrMethod,
    profile.customBmr,
    profile.timezone,
  );
}

export async function listFoodForDate(db: SQLiteDatabase, dateKey: string, limit = 100): Promise<FoodEntry[]> {
  return db.getAllAsync<FoodEntry>(
    'SELECT * FROM food_entries WHERE date_key = ? ORDER BY created_at DESC LIMIT ?',
    dateKey,
    limit,
  );
}

export async function listRecentFood(db: SQLiteDatabase, limit = 20): Promise<FoodEntry[]> {
  return db.getAllAsync<FoodEntry>(
    'SELECT * FROM food_entries ORDER BY date_key DESC, created_at DESC LIMIT ?',
    limit,
  );
}

export async function getNutritionByDateRange(db: SQLiteDatabase, fromDate: string, toDate: string): Promise<Array<{ date_key: string; calories: number; protein: number; carbs: number; fat: number; fibre: number }>> {
  return db.getAllAsync(
    `SELECT date_key, SUM(calories) AS calories, SUM(protein) AS protein, SUM(carbs) AS carbs,
      SUM(fat) AS fat, SUM(fibre) AS fibre FROM food_entries
     WHERE date_key BETWEEN ? AND ? GROUP BY date_key ORDER BY date_key ASC`,
    fromDate,
    toDate,
  );
}

export async function createFoodEntry(
  db: SQLiteDatabase,
  input: Omit<FoodEntry, 'id' | 'created_at'>,
): Promise<string> {
  const id = makeId('food');
  await db.runAsync(
    `INSERT INTO food_entries (id, date_key, created_at, meal, name, portion, calories, protein, carbs, fat, fibre, source, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.date_key,
    new Date().toISOString(),
    input.meal,
    input.name,
    input.portion,
    input.calories,
    input.protein,
    input.carbs,
    input.fat,
    input.fibre,
    input.source,
    input.notes,
  );
  return id;
}

export async function updateFoodEntry(db: SQLiteDatabase, id: string, input: Omit<FoodEntry, 'id' | 'created_at' | 'source'>): Promise<void> {
  await db.runAsync(
    `UPDATE food_entries SET date_key = ?, meal = ?, name = ?, portion = ?, calories = ?, protein = ?, carbs = ?, fat = ?, fibre = ?, notes = ?
     WHERE id = ?`,
    input.date_key,
    input.meal,
    input.name,
    input.portion,
    input.calories,
    input.protein,
    input.carbs,
    input.fat,
    input.fibre,
    input.notes,
    id,
  );
}

export async function deleteFoodEntry(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM food_entries WHERE id = ?', id);
}

export async function listExerciseForDate(db: SQLiteDatabase, dateKey: string, limit = 100): Promise<ExerciseEntry[]> {
  return db.getAllAsync<ExerciseEntry>(
    'SELECT * FROM exercise_entries WHERE date_key = ? ORDER BY created_at DESC LIMIT ?',
    dateKey,
    limit,
  );
}

export async function listRecentExercise(db: SQLiteDatabase, limit = 30): Promise<ExerciseEntry[]> {
  return db.getAllAsync<ExerciseEntry>(
    'SELECT * FROM exercise_entries ORDER BY date_key DESC, created_at DESC LIMIT ?',
    limit,
  );
}

export async function getEnergyHistory(db: SQLiteDatabase, fromDate: string, toDate: string): Promise<Array<{ date_key: string; calories_in: number; active_calories: number }>> {
  const food = await db.getAllAsync<{ date_key: string; total: number }>(
    `SELECT date_key, SUM(calories) AS total FROM food_entries
     WHERE date_key BETWEEN ? AND ? GROUP BY date_key`,
    fromDate,
    toDate,
  );
  const activity = await db.getAllAsync<{ date_key: string; total: number }>(
    `SELECT date_key, SUM(active_calories) AS total FROM exercise_entries
     WHERE date_key BETWEEN ? AND ? GROUP BY date_key`,
    fromDate,
    toDate,
  );
  const rows = new Map<string, { date_key: string; calories_in: number; active_calories: number }>();
  for (const item of food) rows.set(item.date_key, { date_key: item.date_key, calories_in: item.total || 0, active_calories: 0 });
  for (const item of activity) {
    const row = rows.get(item.date_key) ?? { date_key: item.date_key, calories_in: 0, active_calories: 0 };
    row.active_calories = item.total || 0;
    rows.set(item.date_key, row);
  }
  return [...rows.values()].sort((a, b) => a.date_key.localeCompare(b.date_key));
}

export async function createExerciseEntry(
  db: SQLiteDatabase,
  input: Omit<ExerciseEntry, 'id' | 'created_at'>,
): Promise<string> {
  const id = makeId('exercise');
  await db.runAsync(
    `INSERT INTO exercise_entries (id, date_key, created_at, name, duration_min, distance_km, sets, reps, weight_kg, met, active_calories, source, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.date_key,
    new Date().toISOString(),
    input.name,
    input.duration_min,
    input.distance_km,
    input.sets,
    input.reps,
    input.weight_kg,
    input.met,
    input.active_calories,
    input.source,
    input.notes,
  );
  await db.runAsync('INSERT OR IGNORE INTO exercise_catalog (id, name, met, custom) VALUES (?, ?, ?, 1)', makeId('exercise-type'), input.name.trim(), input.met);
  return id;
}

export async function updateExerciseEntry(db: SQLiteDatabase, id: string, input: Omit<ExerciseEntry, 'id' | 'created_at' | 'source'>): Promise<void> {
  await db.runAsync(
    `UPDATE exercise_entries SET date_key = ?, name = ?, duration_min = ?, distance_km = ?, sets = ?, reps = ?, weight_kg = ?, met = ?, active_calories = ?, notes = ?
     WHERE id = ?`,
    input.date_key,
    input.name,
    input.duration_min,
    input.distance_km,
    input.sets,
    input.reps,
    input.weight_kg,
    input.met,
    input.active_calories,
    input.notes,
    id,
  );
  await db.runAsync('INSERT OR IGNORE INTO exercise_catalog (id, name, met, custom) VALUES (?, ?, ?, 1)', makeId('exercise-type'), input.name.trim(), input.met);
}

export type FoodPreset = {
  id: string;
  name: string;
  kcal100: number;
  protein100: number;
  carbs100: number;
  fat100: number;
  fibre100: number;
  grams: number;
  portion: string;
  custom: number;
  keywords: string;
};

export async function listFoodPresets(db: SQLiteDatabase): Promise<FoodPreset[]> {
  return db.getAllAsync<FoodPreset>('SELECT * FROM food_presets ORDER BY custom ASC, name ASC LIMIT 500');
}

export async function upsertFoodPreset(db: SQLiteDatabase, input: Omit<FoodPreset, 'custom'> & { custom?: number }): Promise<void> {
  await db.runAsync(
    `INSERT INTO food_presets (id, name, kcal100, protein100, carbs100, fat100, fibre100, grams, portion, custom, keywords)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, kcal100 = excluded.kcal100, protein100 = excluded.protein100,
       carbs100 = excluded.carbs100, fat100 = excluded.fat100, fibre100 = excluded.fibre100, grams = excluded.grams,
       portion = excluded.portion, keywords = excluded.keywords`,
    input.id,
    input.name.trim(),
    input.kcal100,
    input.protein100,
    input.carbs100,
    input.fat100,
    input.fibre100,
    input.grams,
    input.portion.trim(),
    input.custom ?? 1,
    input.keywords.trim(),
  );
}

export async function deleteFoodPreset(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM food_presets WHERE id = ?', id);
}

export async function upsertExercisePreset(db: SQLiteDatabase, input: { id?: string; name: string; met: number; keywords?: string }): Promise<void> {
  const id = input.id ?? `exercise-${Date.now()}`;
  await db.runAsync(
    `INSERT INTO exercise_catalog (id, name, met, custom, keywords) VALUES (?, ?, ?, 1, ?)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, met = excluded.met, keywords = excluded.keywords`,
    id,
    input.name.trim(),
    input.met,
    input.keywords?.trim() ?? '',
  );
}

export async function updateExerciseCatalog(db: SQLiteDatabase, id: string, name: string, met: number, keywords = ''): Promise<void> {
  await db.runAsync('UPDATE exercise_catalog SET name = ?, met = ?, keywords = ? WHERE id = ?', name.trim(), met, keywords.trim(), id);
}

export async function deleteExerciseCatalogItem(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM exercise_catalog WHERE id = ?', id);
}

export async function getCatalogMet(db: SQLiteDatabase, name: string): Promise<number | null> {
  const row = await db.getFirstAsync<{ met: number }>('SELECT met FROM exercise_catalog WHERE lower(name) = lower(?) LIMIT 1', name.trim());
  if (row) return row.met;
  const presets = await listExerciseCatalog(db);
  const match = findExerciseMatch(name, presets);
  return match && match.confidence >= MATCH_CONFIDENCE ? match.preset.met : null;
}

export async function getSettings(db: SQLiteDatabase): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export async function setSettings(db: SQLiteDatabase, entries: Record<string, string>): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [key, value] of Object.entries(entries)) {
      await db.runAsync(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        key,
        value,
      );
    }
  });
}

export async function listExerciseCatalog(db: SQLiteDatabase): Promise<Array<{ id: string; name: string; met: number; custom: number; keywords: string }>> {
  return db.getAllAsync('SELECT id, name, met, custom, keywords FROM exercise_catalog ORDER BY custom ASC, name ASC LIMIT 100');
}

export async function deleteExerciseEntry(db: SQLiteDatabase, id: string): Promise<void> {
  await db.runAsync('DELETE FROM exercise_entries WHERE id = ?', id);
}

export async function listEventsForDate(db: SQLiteDatabase, dateKey: string): Promise<CalendarEvent[]> {
  const weekday = new Date(`${dateKey}T12:00:00`).getDay();
  return db.getAllAsync<CalendarEvent>(
    `SELECT e.id, ? AS date_key, e.date_key AS series_date_key,
      COALESCE(x.title, e.title) AS title,
      COALESCE(x.start_time, e.start_time) AS start_time,
      COALESCE(x.end_time, e.end_time) AS end_time,
      COALESCE(x.location, e.location) AS location,
      COALESCE(x.notes, e.notes) AS notes,
      e.recurrence_weekday
     FROM calendar_events e
     LEFT JOIN calendar_event_exceptions x ON x.event_id = e.id AND x.date_key = ?
     WHERE ((e.recurrence_weekday IS NULL AND e.date_key = ?)
       OR (e.recurrence_weekday = ? AND e.date_key <= ?))
       AND COALESCE(x.cancelled, 0) = 0
     ORDER BY COALESCE(x.start_time, e.start_time) ASC LIMIT 100`,
    dateKey,
    dateKey,
    dateKey,
    weekday,
    dateKey,
  );
}

export async function listCalendarWindow(db: SQLiteDatabase, fromDate: string, days: number): Promise<CalendarEvent[]> {
  const dayKeys = Array.from({ length: days }, (_, index) => {
    const date = new Date(`${fromDate}T12:00:00`);
    date.setDate(date.getDate() + index);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
  const byDay = await Promise.all(dayKeys.map((key) => listEventsForDate(db, key)));
  return byDay.flat().slice(0, 70);
}

export async function listEventCountsForRange(db: SQLiteDatabase, fromDate: string, toDate: string): Promise<Record<string, number>> {
  const series = await db.getAllAsync<{ id: string; date_key: string; recurrence_weekday: number | null }>(
    `SELECT id, date_key, recurrence_weekday FROM calendar_events
     WHERE (recurrence_weekday IS NULL AND date_key BETWEEN ? AND ?)
        OR (recurrence_weekday IS NOT NULL AND date_key <= ?)
     LIMIT 300`,
    fromDate,
    toDate,
    toDate,
  );
  const exceptions = await db.getAllAsync<{ event_id: string; date_key: string; cancelled: number }>(
    'SELECT event_id, date_key, cancelled FROM calendar_event_exceptions WHERE date_key BETWEEN ? AND ?',
    fromDate,
    toDate,
  );
  const exceptionMap = new Map(exceptions.map((item) => [`${item.event_id}:${item.date_key}`, item.cancelled]));
  const counts: Record<string, number> = {};
  const cursor = new Date(`${fromDate}T12:00:00`);
  const end = new Date(`${toDate}T12:00:00`);
  while (cursor <= end) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
    const weekday = cursor.getDay();
    counts[key] = series.filter((event) => {
      const happens = event.recurrence_weekday === null
        ? event.date_key === key
        : event.date_key <= key && event.recurrence_weekday === weekday;
      return happens && exceptionMap.get(`${event.id}:${key}`) !== 1;
    }).length;
    cursor.setDate(cursor.getDate() + 1);
  }
  return counts;
}

export async function createCalendarEvent(
  db: SQLiteDatabase,
  input: Omit<CalendarEvent, 'id'>,
): Promise<string> {
  const id = makeId('event');
  await db.runAsync(
    `INSERT INTO calendar_events (id, date_key, title, start_time, end_time, location, notes, recurrence_weekday)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.date_key,
    input.title,
    input.start_time,
    input.end_time,
    input.location,
    input.notes,
    input.recurrence_weekday,
  );
  return id;
}

export async function updateCalendarSeries(db: SQLiteDatabase, id: string, input: Omit<CalendarEvent, 'id'>): Promise<void> {
  await db.runAsync(
    `UPDATE calendar_events SET date_key = ?, title = ?, start_time = ?, end_time = ?, location = ?, notes = ?, recurrence_weekday = ? WHERE id = ?`,
    input.date_key,
    input.title,
    input.start_time,
    input.end_time,
    input.location,
    input.notes,
    input.recurrence_weekday,
    id,
  );
}

export async function saveCalendarOccurrence(db: SQLiteDatabase, eventId: string, dateKey: string, input: Omit<CalendarEvent, 'id' | 'recurrence_weekday'>): Promise<void> {
  await db.runAsync(
    `INSERT INTO calendar_event_exceptions (event_id, date_key, cancelled, title, start_time, end_time, location, notes)
     VALUES (?, ?, 0, ?, ?, ?, ?, ?)
     ON CONFLICT(event_id, date_key) DO UPDATE SET cancelled = 0, title = excluded.title, start_time = excluded.start_time, end_time = excluded.end_time, location = excluded.location, notes = excluded.notes`,
    eventId,
    dateKey,
    input.title,
    input.start_time,
    input.end_time,
    input.location,
    input.notes,
  );
}

export async function cancelEventOccurrence(db: SQLiteDatabase, eventId: string, dateKey: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO calendar_event_exceptions (event_id, date_key, cancelled) VALUES (?, ?, 1)
     ON CONFLICT(event_id, date_key) DO UPDATE SET cancelled = 1`,
    eventId,
    dateKey,
  );
}

export async function deleteCalendarSeries(db: SQLiteDatabase, eventId: string): Promise<void> {
  await db.runAsync('DELETE FROM calendar_events WHERE id = ?', eventId);
}

export async function listChatSessions(db: SQLiteDatabase): Promise<ChatSession[]> {
  return db.getAllAsync<ChatSession>('SELECT * FROM chat_sessions ORDER BY updated_at DESC LIMIT 20');
}

export async function createChatSession(db: SQLiteDatabase, title = 'New conversation'): Promise<string> {
  const id = makeId('chat');
  const now = new Date().toISOString();
  await db.runAsync('INSERT INTO chat_sessions (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)', id, title, now, now);
  return id;
}

export async function renameChatSession(db: SQLiteDatabase, id: string, title: string): Promise<void> {
  await db.runAsync('UPDATE chat_sessions SET title = ?, updated_at = ? WHERE id = ?', title, new Date().toISOString(), id);
}

export async function listMessages(db: SQLiteDatabase, sessionId: string, limit = 60, beforeCreatedAt?: string): Promise<ChatMessage[]> {
  const messages = beforeCreatedAt
    ? await db.getAllAsync<ChatMessage>(
      'SELECT * FROM chat_messages WHERE session_id = ? AND created_at < ? ORDER BY created_at DESC LIMIT ?',
      sessionId,
      beforeCreatedAt,
      limit,
    )
    : await db.getAllAsync<ChatMessage>(
      'SELECT * FROM chat_messages WHERE session_id = ? ORDER BY created_at DESC LIMIT ?',
      sessionId,
      limit,
    );
  return messages.reverse();
}

export async function createChatMessage(
  db: SQLiteDatabase,
  input: Omit<ChatMessage, 'id' | 'created_at'>,
): Promise<string> {
  const id = makeId('message');
  const createdAt = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO chat_messages (id, session_id, role, body, created_at, local_date, sent_at, timezone, action_json, action_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.session_id,
    input.role,
    input.body,
    createdAt,
    input.local_date,
    input.sent_at ?? createdAt,
    input.timezone ?? null,
    input.action_json,
    input.action_status,
  );
  await db.runAsync('UPDATE chat_sessions SET updated_at = ? WHERE id = ?', createdAt, input.session_id);
  return id;
}

export async function confirmChatAction(db: SQLiteDatabase, messageId: string, action: ProposedAction): Promise<void> {
  await db.withTransactionAsync(async () => {
    const created = await saveProposedAction(db, action);
    await db.runAsync('UPDATE chat_messages SET created_record_id = ?, created_record_kind = ? WHERE id = ?', created.id, created.kind, messageId);
    await setMessageActionStatus(db, messageId, 'confirmed');
  });
}

const RECORD_TABLES: Record<string, string> = {
  food: 'food_entries',
  exercise: 'exercise_entries',
  event: 'calendar_events',
};

export async function undoChatAction(db: SQLiteDatabase, messageId: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ created_record_id: string | null; created_record_kind: string | null }>(
      'SELECT created_record_id, created_record_kind FROM chat_messages WHERE id = ?',
      messageId,
    );
    const table = row?.created_record_kind ? RECORD_TABLES[row.created_record_kind] : undefined;
    if (row?.created_record_id && table) {
      await db.runAsync(`DELETE FROM ${table} WHERE id = ?`, row.created_record_id);
    }
    await db.runAsync('UPDATE chat_messages SET created_record_id = NULL, created_record_kind = NULL WHERE id = ?', messageId);
    await setMessageActionStatus(db, messageId, 'dismissed');
  });
}

export async function deleteChatSession(db: SQLiteDatabase, sessionId: string): Promise<void> {
  await db.runAsync('DELETE FROM chat_sessions WHERE id = ?', sessionId);
}

export async function setMessageActionStatus(
  db: SQLiteDatabase,
  id: string,
  status: ChatMessage['action_status'],
): Promise<void> {
  await db.runAsync('UPDATE chat_messages SET action_status = ? WHERE id = ?', status, id);
}

export async function saveProposedAction(db: SQLiteDatabase, action: ProposedAction): Promise<{ id: string; kind: ProposedAction['kind'] }> {
  if (!isValidDateKey(action.dateKey)) throw new Error('The proposed date is not a real calendar date.');
  if (action.kind === 'food') {
    const aliases: Record<string, 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'> = {
      breakfast: 'Breakfast', brunch: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', supper: 'Dinner', snack: 'Snack', snacks: 'Snack', dessert: 'Snack', treat: 'Snack',
    };
    const meal = aliases[String(action.meal).trim().toLowerCase()] ?? 'Snack';
    const id = await createFoodEntry(db, {
      date_key: action.dateKey,
      meal,
      name: action.name,
      portion: action.portion,
      calories: action.calories,
      protein: action.protein,
      carbs: action.carbs,
      fat: action.fat,
      fibre: action.fibre,
      source: 'chat',
      notes: action.notes ?? '',
    });
    return { id, kind: 'food' };
  } else if (action.kind === 'exercise') {
    const profile = await getProfile(db);
    const duration = action.durationMin ?? 0;
    const met = (await getCatalogMet(db, action.name)) ?? inferMet(action.name);
    const id = await createExerciseEntry(db, {
      date_key: action.dateKey,
      name: action.name,
      duration_min: duration,
      distance_km: action.distanceKm ?? null,
      sets: action.sets ?? null,
      reps: action.reps ?? null,
      weight_kg: action.weightKg ?? null,
      met,
      active_calories: action.activeCalories ?? estimateActiveCalories(profile.weightKg, duration, met),
      source: 'chat',
      notes: profile.weightKg ? `Active calories estimated at ${met} MET from your saved weight; review in Energy.` : 'Add your weight in Profile to estimate active calories.',
    });
    return { id, kind: 'exercise' };
  } else {
    if (!isValidEventInterval(action.startTime, action.endTime)) throw new Error('The proposed event needs valid start and end times, with the end later than the start.');
    const id = await createCalendarEvent(db, {
      date_key: action.dateKey,
      title: action.title,
      start_time: action.startTime,
      end_time: action.endTime,
      location: action.location ?? '',
      notes: action.notes ?? '',
      recurrence_weekday: null,
    });
    return { id, kind: 'event' };
  }
}

export async function exportLocalRecords(db: SQLiteDatabase): Promise<Record<string, unknown>> {
  const [profile, foods, exercises, exerciseCatalog, events, eventExceptions, sessions, messages] = await Promise.all([
    getProfile(db),
    db.getAllAsync('SELECT * FROM food_entries ORDER BY date_key, created_at'),
    db.getAllAsync('SELECT * FROM exercise_entries ORDER BY date_key, created_at'),
    db.getAllAsync('SELECT * FROM exercise_catalog ORDER BY name'),
    db.getAllAsync('SELECT * FROM calendar_events ORDER BY date_key, start_time'),
    db.getAllAsync('SELECT * FROM calendar_event_exceptions ORDER BY date_key'),
    db.getAllAsync('SELECT * FROM chat_sessions ORDER BY created_at'),
    db.getAllAsync('SELECT * FROM chat_messages ORDER BY created_at'),
  ]);
  return { format: 'wellness-companion-export-v1', exportedAt: new Date().toISOString(), profile, foods, exercises, exerciseCatalog, events, eventExceptions, sessions, messages };
}

export async function importLocalRecords(db: SQLiteDatabase, payload: unknown): Promise<void> {
  const data = payload as Record<string, unknown> | null;
  if (!data || data.format !== 'wellness-companion-export-v1') {
    throw new Error('This file is not a Wellness Companion backup.');
  }
  const rows = (key: string): Array<Record<string, unknown>> => Array.isArray(data[key]) ? data[key] as Array<Record<string, unknown>> : [];

  const inserts: Array<[string, Array<Record<string, unknown>>]> = [
    ['chat_sessions', rows('sessions')],
    ['calendar_events', rows('events')],
    ['exercise_catalog', rows('exerciseCatalog')],
    ['food_entries', rows('foods')],
    ['exercise_entries', rows('exercises')],
    ['chat_messages', rows('messages')],
    ['calendar_event_exceptions', rows('eventExceptions')],
  ];

  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM chat_messages;
      DELETE FROM calendar_event_exceptions;
      DELETE FROM exercise_entries;
      DELETE FROM food_entries;
      DELETE FROM calendar_events;
      DELETE FROM chat_sessions;
      DELETE FROM exercise_catalog WHERE custom = 1;
    `);

    const profile = data.profile as Record<string, unknown> | null;
    if (profile && typeof profile === 'object') {
      await db.runAsync(
        `UPDATE profile SET age = ?, height_cm = ?, weight_kg = ?, units = ?, calorie_target = ?,
         protein_target = ?, carbs_target = ?, fat_target = ?, fibre_target = ?, bmr_method = ?, custom_bmr = ?, timezone = ? WHERE id = 1`,
        (profile.age as number | null) ?? null,
        (profile.heightCm as number | null) ?? null,
        (profile.weightKg as number | null) ?? null,
        (profile.units as string | null) ?? 'metric',
        (profile.calorieTarget as number | null) ?? null,
        (profile.proteinTarget as number | null) ?? null,
        (profile.carbsTarget as number | null) ?? null,
        (profile.fatTarget as number | null) ?? null,
        (profile.fibreTarget as number | null) ?? null,
        (profile.bmrMethod as string | null) ?? 'unset',
        (profile.customBmr as number | null) ?? null,
        (profile.timezone as string | null) ?? 'UTC',
      );
    }

    for (const [table, tableRows] of inserts) {
      for (const row of tableRows) {
        const columns = Object.keys(row);
        if (!columns.length) continue;
        const placeholders = columns.map(() => '?').join(', ');
        await db.runAsync(
          `INSERT OR REPLACE INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`,
          ...columns.map((column) => row[column] as string | number | null),
        );
      }
    }
  });
}

export async function deleteAllLocalRecords(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    DELETE FROM food_entries;
    DELETE FROM exercise_entries;
    DELETE FROM calendar_events;
    DELETE FROM chat_sessions;
    DELETE FROM exercise_catalog WHERE custom = 1;
  `);
  await db.runAsync(
    `UPDATE profile SET age = ?, height_cm = ?, weight_kg = ?, units = ?, calorie_target = ?,
     protein_target = ?, carbs_target = ?, fat_target = ?, fibre_target = ?, bmr_method = ?, custom_bmr = ?, timezone = ? WHERE id = 1`,
    defaultProfile.age,
    defaultProfile.heightCm,
    defaultProfile.weightKg,
    defaultProfile.units,
    defaultProfile.calorieTarget,
    defaultProfile.proteinTarget,
    defaultProfile.carbsTarget,
    defaultProfile.fatTarget,
    defaultProfile.fibreTarget,
    defaultProfile.bmrMethod,
    defaultProfile.customBmr,
    defaultProfile.timezone,
  );
  await initializeDatabase(db);
}
