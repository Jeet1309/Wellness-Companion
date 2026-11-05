import type { SQLiteDatabase } from 'expo-sqlite';
import { defaultProfile } from './types';
import { estimateActiveCalories, inferMet } from './metrics';
import { FOOD_CATALOG } from './foodCatalog';
import { EXERCISE_CATALOG } from './exerciseCatalog';

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((version?.user_version ?? 0) < 1) {
    await db.execAsync(`
    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      age INTEGER,
      height_cm REAL,
      weight_kg REAL,
      units TEXT NOT NULL DEFAULT 'metric',
      calorie_target REAL,
      protein_target REAL,
      carbs_target REAL,
      fat_target REAL,
      fibre_target REAL,
      bmr_method TEXT NOT NULL DEFAULT 'unset',
      custom_bmr REAL,
      timezone TEXT NOT NULL DEFAULT 'UTC'
    );
    CREATE TABLE IF NOT EXISTS food_entries (
      id TEXT PRIMARY KEY NOT NULL,
      date_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      meal TEXT NOT NULL,
      name TEXT NOT NULL,
      portion TEXT NOT NULL DEFAULT '',
      calories REAL NOT NULL DEFAULT 0,
      protein REAL NOT NULL DEFAULT 0,
      carbs REAL NOT NULL DEFAULT 0,
      fat REAL NOT NULL DEFAULT 0,
      fibre REAL NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'manual',
      notes TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS food_entries_date_idx ON food_entries(date_key, created_at DESC);
    CREATE TABLE IF NOT EXISTS exercise_entries (
      id TEXT PRIMARY KEY NOT NULL,
      date_key TEXT NOT NULL,
      created_at TEXT NOT NULL,
      name TEXT NOT NULL,
      duration_min REAL NOT NULL DEFAULT 0,
      distance_km REAL,
      sets REAL,
      reps REAL,
      weight_kg REAL,
      met REAL NOT NULL DEFAULT 3.5,
      active_calories REAL NOT NULL DEFAULT 0,
      source TEXT NOT NULL DEFAULT 'manual',
      notes TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS exercise_entries_date_idx ON exercise_entries(date_key, created_at DESC);
    CREATE TABLE IF NOT EXISTS exercise_catalog (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL UNIQUE,
      met REAL NOT NULL DEFAULT 4,
      custom INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS calendar_events (
      id TEXT PRIMARY KEY NOT NULL,
      date_key TEXT NOT NULL,
      title TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      recurrence_weekday INTEGER
    );
    CREATE INDEX IF NOT EXISTS calendar_events_date_idx ON calendar_events(date_key, start_time);
    CREATE TABLE IF NOT EXISTS calendar_event_exceptions (
      event_id TEXT NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
      date_key TEXT NOT NULL,
      cancelled INTEGER NOT NULL DEFAULT 0,
      title TEXT,
      start_time TEXT,
      end_time TEXT,
      location TEXT,
      notes TEXT,
      PRIMARY KEY(event_id, date_key)
    );
    CREATE INDEX IF NOT EXISTS calendar_event_exceptions_date_idx ON calendar_event_exceptions(date_key);
    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY NOT NULL,
      session_id TEXT NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      local_date TEXT NOT NULL,
      action_json TEXT,
      action_status TEXT NOT NULL DEFAULT 'none'
    );
    CREATE INDEX IF NOT EXISTS chat_messages_session_idx ON chat_messages(session_id, created_at);
    `);
    await db.execAsync('PRAGMA user_version = 1;');
  }

  const currentVersion = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (currentVersion < 2) {
    await db.execAsync(`
      ALTER TABLE chat_messages ADD COLUMN sent_at TEXT;
      ALTER TABLE chat_messages ADD COLUMN timezone TEXT;
    `);
    const legacyProfile = await db.getFirstAsync<{ weight_kg: number | null }>('SELECT weight_kg FROM profile WHERE id = 1');
    const legacyRows = await db.getAllAsync<{ id: string; name: string; duration_min: number }>(
      "SELECT id, name, duration_min FROM exercise_entries WHERE source = 'chat' AND met = 4",
    );
    for (const row of legacyRows) {
      const met = inferMet(row.name);
      await db.runAsync('UPDATE exercise_entries SET met = ?, active_calories = ? WHERE id = ?', met, estimateActiveCalories(legacyProfile?.weight_kg ?? null, row.duration_min, met), row.id);
    }
    await db.execAsync('PRAGMA user_version = 2;');
  }

  const afterV2 = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (afterV2 < 3) {
    await db.execAsync(`
      ALTER TABLE chat_messages ADD COLUMN created_record_id TEXT;
      ALTER TABLE chat_messages ADD COLUMN created_record_kind TEXT;
    `);
    await db.execAsync('PRAGMA user_version = 3;');
  }

  const afterV3 = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (afterV3 < 4) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS food_presets (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL UNIQUE,
        kcal100 REAL NOT NULL DEFAULT 0,
        protein100 REAL NOT NULL DEFAULT 0,
        carbs100 REAL NOT NULL DEFAULT 0,
        fat100 REAL NOT NULL DEFAULT 0,
        fibre100 REAL NOT NULL DEFAULT 0,
        grams REAL NOT NULL DEFAULT 100,
        portion TEXT NOT NULL DEFAULT '100 g',
        custom INTEGER NOT NULL DEFAULT 0
      );
    `);
    for (const food of FOOD_CATALOG) {
      const id = `food-${food.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      await db.runAsync(
        'INSERT OR IGNORE INTO food_presets (id, name, kcal100, protein100, carbs100, fat100, fibre100, grams, portion, custom) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
        id, food.name, food.kcal100, food.protein100, food.carbs100, food.fat100, food.fibre100, food.grams, food.portion,
      );
    }
    await db.runAsync("INSERT OR IGNORE INTO settings (key, value) VALUES ('chat.retentionDays', '30')");
    await db.runAsync("INSERT OR IGNORE INTO settings (key, value) VALUES ('ai.baseUrl', '')");
    for (const lane of ['text', 'vision']) {
      for (const key of ['endpoint', 'model', 'apiKey']) {
        await db.runAsync('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', `ai.${lane}.${key}`, '');
      }
    }
    await db.execAsync('PRAGMA user_version = 4;');
  }

  const afterV4 = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (afterV4 < 5) {
    await db.runAsync('DELETE FROM food_presets WHERE custom = 0');
    for (const food of FOOD_CATALOG) {
      const id = `food-${food.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      await db.runAsync(
        'INSERT OR REPLACE INTO food_presets (id, name, kcal100, protein100, carbs100, fat100, fibre100, grams, portion, custom) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
        id, food.name, food.kcal100, food.protein100, food.carbs100, food.fat100, food.fibre100, food.grams, food.portion,
      );
    }
    await db.execAsync('PRAGMA user_version = 5;');
  }

  const afterV5 = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (afterV5 < 6) {
    const corrected: Array<[string, number]> = [['run', 9.3], ['walk', 3.8], ['cycling', 7.0], ['strength training', 3.5]];
    for (const [name, met] of corrected) {
      await db.runAsync('UPDATE exercise_catalog SET met = ? WHERE lower(name) = ? AND custom = 0', met, name);
    }
    await db.execAsync('PRAGMA user_version = 6;');
  }

  const afterV6 = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (afterV6 < 7) {
    for (const food of FOOD_CATALOG) {
      await db.runAsync('DELETE FROM food_presets WHERE name = ?', food.name);
    }
    await db.runAsync('DELETE FROM food_presets WHERE custom = 0');
    for (const food of FOOD_CATALOG) {
      const id = `food-${food.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      await db.runAsync(
        'INSERT OR REPLACE INTO food_presets (id, name, kcal100, protein100, carbs100, fat100, fibre100, grams, portion, custom) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
        id, food.name, food.kcal100, food.protein100, food.carbs100, food.fat100, food.fibre100, food.grams, food.portion,
      );
    }

    for (const name of ['QAP2Run', 'Run 2', 'Run 2 km', 'Squats']) {
      await db.runAsync('DELETE FROM exercise_catalog WHERE lower(name) = lower(?)', name);
    }
    await db.runAsync('DELETE FROM exercise_catalog WHERE custom = 0');
    for (const exercise of EXERCISE_CATALOG) {
      const id = `exercise-${exercise.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      await db.runAsync('INSERT OR IGNORE INTO exercise_catalog (id, name, met, custom) VALUES (?, ?, ?, 0)', id, exercise.name, exercise.met);
    }

    await db.runAsync("DELETE FROM food_entries WHERE name LIKE 'QAP%'");
    await db.runAsync("DELETE FROM exercise_entries WHERE name LIKE 'QAP%'");
    await db.execAsync('PRAGMA user_version = 7;');
  }

  const afterV7 = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (afterV7 < 8) {
    await db.execAsync(`
      ALTER TABLE food_presets ADD COLUMN keywords TEXT NOT NULL DEFAULT '';
      ALTER TABLE exercise_catalog ADD COLUMN keywords TEXT NOT NULL DEFAULT '';
    `);
    await db.execAsync('PRAGMA user_version = 8;');
  }

  const afterV8Feedback = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (afterV8Feedback < 9) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS ai_feedback (
        id TEXT PRIMARY KEY NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        source TEXT NOT NULL,
        response_id TEXT NOT NULL,
        session_id TEXT,
        lane TEXT NOT NULL,
        model TEXT NOT NULL DEFAULT '',
        prompt_version TEXT NOT NULL DEFAULT '',
        rating INTEGER,
        reasons TEXT NOT NULL DEFAULT '',
        comment TEXT NOT NULL DEFAULT '',
        input_text TEXT NOT NULL DEFAULT '',
        input_meta_json TEXT NOT NULL DEFAULT '{}',
        output_json TEXT NOT NULL DEFAULT '{}',
        edited_json TEXT NOT NULL DEFAULT '',
        outcome TEXT NOT NULL DEFAULT 'pending',
        app_version TEXT NOT NULL DEFAULT '',
        exported_at TEXT
      );
      CREATE UNIQUE INDEX IF NOT EXISTS ai_feedback_response_idx ON ai_feedback(source, response_id);
      CREATE INDEX IF NOT EXISTS ai_feedback_created_idx ON ai_feedback(created_at);
    `);
    await db.execAsync('PRAGMA user_version = 9;');
  }

  const afterV8 = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  if (afterV8 < 9) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS ai_outputs (
        id TEXT PRIMARY KEY NOT NULL,
        created_at TEXT NOT NULL,
        source TEXT NOT NULL,
        lane TEXT NOT NULL,
        model TEXT NOT NULL DEFAULT '',
        prompt_version TEXT NOT NULL DEFAULT '',
        chat_message_id TEXT,
        record_id TEXT,
        record_kind TEXT,
        input_json TEXT NOT NULL DEFAULT '{}',
        context_json TEXT NOT NULL DEFAULT '{}',
        raw_json TEXT NOT NULL DEFAULT '{}',
        preset_json TEXT NOT NULL DEFAULT '[]',
        final_json TEXT NOT NULL DEFAULT '{}',
        image_path TEXT
      );
      CREATE INDEX IF NOT EXISTS ai_outputs_record_idx ON ai_outputs(record_id);
      CREATE INDEX IF NOT EXISTS ai_outputs_message_idx ON ai_outputs(chat_message_id);
      CREATE INDEX IF NOT EXISTS ai_outputs_created_idx ON ai_outputs(created_at);
      CREATE TABLE IF NOT EXISTS ai_feedback (
        id TEXT PRIMARY KEY NOT NULL,
        created_at TEXT NOT NULL,
        output_id TEXT NOT NULL REFERENCES ai_outputs(id) ON DELETE CASCADE,
        scope TEXT NOT NULL,
        item_index INTEGER NOT NULL DEFAULT -1,
        item_name TEXT NOT NULL DEFAULT '',
        rating INTEGER NOT NULL,
        reasons_json TEXT NOT NULL DEFAULT '[]',
        comment TEXT NOT NULL DEFAULT ''
      );
      CREATE UNIQUE INDEX IF NOT EXISTS ai_feedback_unique_idx ON ai_feedback(output_id, scope, item_index);
      CREATE INDEX IF NOT EXISTS ai_feedback_created_idx ON ai_feedback(created_at);
    `);
    await db.execAsync('PRAGMA user_version = 9;');
  }

  // Repair databases created by older feedback experiments. Some had a different
  // ai_feedback schema while user_version was already 9, which skipped the v9 block.
  const foodColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(food_presets)');
  if (!foodColumns.some((column) => column.name === 'keywords')) {
    await db.execAsync("ALTER TABLE food_presets ADD COLUMN keywords TEXT NOT NULL DEFAULT '';");
  }
  const exerciseColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(exercise_catalog)');
  if (!exerciseColumns.some((column) => column.name === 'keywords')) {
    await db.execAsync("ALTER TABLE exercise_catalog ADD COLUMN keywords TEXT NOT NULL DEFAULT '';");
  }

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS ai_outputs (
      id TEXT PRIMARY KEY NOT NULL,
      created_at TEXT NOT NULL,
      source TEXT NOT NULL,
      lane TEXT NOT NULL,
      model TEXT NOT NULL DEFAULT '',
      prompt_version TEXT NOT NULL DEFAULT '',
      chat_message_id TEXT,
      record_id TEXT,
      record_kind TEXT,
      input_json TEXT NOT NULL DEFAULT '{}',
      context_json TEXT NOT NULL DEFAULT '{}',
      raw_json TEXT NOT NULL DEFAULT '{}',
      preset_json TEXT NOT NULL DEFAULT '[]',
      final_json TEXT NOT NULL DEFAULT '{}',
      image_path TEXT
    );
    CREATE INDEX IF NOT EXISTS ai_outputs_record_idx ON ai_outputs(record_id);
    CREATE INDEX IF NOT EXISTS ai_outputs_message_idx ON ai_outputs(chat_message_id);
    CREATE INDEX IF NOT EXISTS ai_outputs_created_idx ON ai_outputs(created_at);
  `);

  const feedbackColumns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(ai_feedback)');
  if (feedbackColumns.length > 0 && !feedbackColumns.some((column) => column.name === 'output_id')) {
    const legacyName = `ai_feedback_legacy_${Date.now()}`;
    await db.execAsync(`ALTER TABLE ai_feedback RENAME TO ${legacyName};`);
  }
  const afterRename = await db.getAllAsync<{ name: string }>('PRAGMA table_info(ai_feedback)');
  if (afterRename.length === 0) {
    await db.execAsync(`
      CREATE TABLE ai_feedback (
        id TEXT PRIMARY KEY NOT NULL,
        created_at TEXT NOT NULL,
        output_id TEXT NOT NULL REFERENCES ai_outputs(id) ON DELETE CASCADE,
        scope TEXT NOT NULL,
        item_index INTEGER NOT NULL DEFAULT -1,
        item_name TEXT NOT NULL DEFAULT '',
        rating INTEGER NOT NULL,
        reasons_json TEXT NOT NULL DEFAULT '[]',
        comment TEXT NOT NULL DEFAULT ''
      );
    `);
  }
  await db.execAsync(`
    DROP INDEX IF EXISTS ai_feedback_unique_idx;
    CREATE UNIQUE INDEX ai_feedback_unique_idx ON ai_feedback(output_id, scope, item_index);
    CREATE INDEX IF NOT EXISTS ai_feedback_created_idx ON ai_feedback(created_at);
  `);

  const retentionSetting = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'chat.retentionDays'");
  const retentionDays = Number(retentionSetting?.value) > 0 ? Number(retentionSetting?.value) : 30;
  const retentionCutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000).toISOString();
  await db.runAsync('DELETE FROM chat_sessions WHERE updated_at < ?', retentionCutoff);
  await db.runAsync('DELETE FROM chat_messages WHERE session_id NOT IN (SELECT id FROM chat_sessions)');

  await db.runAsync(
    `INSERT OR IGNORE INTO profile (id, age, height_cm, weight_kg, units, calorie_target, protein_target, carbs_target, fat_target, fibre_target, bmr_method, custom_bmr, timezone)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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

  const count = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM chat_sessions');
  if (count?.count === 0) {
    const now = new Date().toISOString();
    await db.runAsync('INSERT INTO chat_sessions (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)', 'food-today', 'Food today', now, now);
    await db.runAsync('INSERT INTO chat_sessions (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)', 'training-progress', 'Training progress', now, now);
    await db.runAsync('INSERT INTO chat_sessions (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)', 'meal-planning', 'Meal planning', now, now);
  }

  const exerciseCount = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM exercise_catalog');
  if (exerciseCount?.count === 0) {
    const exercises: Array<[string, number]> = [['Run', 9.3], ['Walk', 3.8], ['Cycling', 7.0], ['Strength training', 3.5]];
    for (const [name, met] of exercises) {
      await db.runAsync('INSERT OR IGNORE INTO exercise_catalog (id, name, met, custom) VALUES (?, ?, ?, 0)', `builtin-${name.toLowerCase().replaceAll(' ', '-')}`, name, met);
    }
  }

}
