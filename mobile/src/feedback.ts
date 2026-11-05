import type { SQLiteDatabase } from 'expo-sqlite';
import { getSettings, setSettings } from './repository';

export type AiOutput = {
  id: string;
  created_at: string;
  source: 'chat' | 'photo';
  lane: 'text' | 'vision';
  model: string;
  prompt_version: string;
  chat_message_id: string | null;
  record_id: string | null;
  record_kind: 'food' | 'exercise' | 'event' | null;
  input_json: string;
  context_json: string;
  raw_json: string;
  preset_json: string;
  final_json: string;
  image_path: string | null;
};

export type AiFeedback = {
  id: string;
  created_at: string;
  output_id: string;
  scope: 'record' | 'item';
  item_index: number;
  item_name: string;
  rating: 1 | -1;
  reasons_json: string;
  comment: string;
};

export const AI_FEEDBACK_REASONS = {
  chatFood: ['Wrong name', 'Wrong portion', 'Wrong nutrition', 'Missed item', 'Ignored preset', 'Other'],
  photoFood: ['Wrong name', 'Wrong portion', 'Wrong nutrition', 'Missed item', 'Not in photo', 'Other'],
  exercise: ['Wrong exercise', 'Wrong duration', 'Wrong calories', 'Other'],
} as const;

const FEEDBACK_DAY = 7;

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function createAiOutput(
  db: SQLiteDatabase,
  input: {
    source: 'chat' | 'photo';
    lane: 'text' | 'vision';
    model?: string;
    promptVersion?: string;
    chatMessageId?: string | null;
    recordId?: string | null;
    recordKind?: 'food' | 'exercise' | 'event' | null;
    input: unknown;
    context: unknown;
    raw: unknown;
    preset: unknown;
    final: unknown;
    imagePath?: string | null;
  },
): Promise<string> {
  const id = newId('ai-output');
  await db.runAsync(
    `INSERT INTO ai_outputs (id, created_at, source, lane, model, prompt_version, chat_message_id, record_id, record_kind, input_json, context_json, raw_json, preset_json, final_json, image_path)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    new Date().toISOString(),
    input.source,
    input.lane,
    input.model?.trim() ?? '',
    input.promptVersion?.trim() ?? '',
    input.chatMessageId ?? null,
    input.recordId ?? null,
    input.recordKind ?? null,
    JSON.stringify(input.input ?? {}),
    JSON.stringify(input.context ?? {}),
    JSON.stringify(input.raw ?? {}),
    JSON.stringify(input.preset ?? []),
    JSON.stringify(input.final ?? {}),
    input.imagePath ?? null,
  );
  return id;
}

export async function setAiOutputRecord(
  db: SQLiteDatabase,
  outputId: string,
  recordId: string,
  recordKind: 'food' | 'exercise' | 'event',
  finalValue: unknown,
): Promise<void> {
  await db.runAsync(
    'UPDATE ai_outputs SET record_id = ?, record_kind = ?, final_json = ? WHERE id = ?',
    recordId,
    recordKind,
    JSON.stringify(finalValue ?? {}),
    outputId,
  );
}

export async function setAiOutputImage(db: SQLiteDatabase, outputId: string, imagePath: string): Promise<void> {
  await db.runAsync('UPDATE ai_outputs SET image_path = ? WHERE id = ?', imagePath, outputId);
}

export async function linkAiOutputForMessage(db: SQLiteDatabase, messageId: string, finalValue: unknown): Promise<void> {
  await db.runAsync(
    `UPDATE ai_outputs
     SET record_id = (SELECT created_record_id FROM chat_messages WHERE id = ?),
         record_kind = (SELECT created_record_kind FROM chat_messages WHERE id = ?),
         final_json = ?
     WHERE chat_message_id = ?`,
    messageId,
    messageId,
    JSON.stringify(finalValue ?? {}),
    messageId,
  );
}

export async function clearAiOutputForMessage(db: SQLiteDatabase, messageId: string): Promise<void> {
  await db.runAsync('UPDATE ai_outputs SET record_id = NULL, record_kind = NULL WHERE chat_message_id = ?', messageId);
}

export async function saveAiFeedback(
  db: SQLiteDatabase,
  input: {
    outputId: string;
    scope: 'record' | 'item';
    itemIndex?: number;
    itemName?: string;
    rating: 1 | -1;
    reasons?: string[];
    comment?: string;
  },
): Promise<void> {
  const itemIndex = input.scope === 'item' ? input.itemIndex ?? 0 : -1;
  await db.runAsync(
    `INSERT INTO ai_feedback (id, created_at, output_id, scope, item_index, item_name, rating, reasons_json, comment)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(output_id, scope, item_index) DO UPDATE SET
       rating = excluded.rating, reasons_json = excluded.reasons_json, comment = excluded.comment,
       item_name = excluded.item_name, created_at = excluded.created_at`,
    newId('ai-feedback'),
    new Date().toISOString(),
    input.outputId,
    input.scope,
    itemIndex,
    input.itemName?.trim() ?? '',
    input.rating,
    JSON.stringify(input.reasons ?? []),
    input.comment?.trim() ?? '',
  );
}

export async function updateAiOutputFinalForRecord(db: SQLiteDatabase, recordId: string, finalValue: unknown): Promise<void> {
  await db.runAsync('UPDATE ai_outputs SET final_json = ? WHERE record_id = ?', JSON.stringify(finalValue ?? {}), recordId);
}

export async function clearAiFeedback(db: SQLiteDatabase, outputId: string, scope: 'record' | 'item', itemIndex = -1): Promise<void> {
  await db.runAsync('DELETE FROM ai_feedback WHERE output_id = ? AND scope = ? AND item_index = ?', outputId, scope, itemIndex);
}

export async function listFeedbackForOutputs(db: SQLiteDatabase, outputIds: string[]): Promise<AiFeedback[]> {
  if (!outputIds.length) return [];
  const placeholders = outputIds.map(() => '?').join(', ');
  return db.getAllAsync<AiFeedback>(`SELECT * FROM ai_feedback WHERE output_id IN (${placeholders})`, ...outputIds);
}

export async function listAiOutputsForRecords(db: SQLiteDatabase, recordIds: string[]): Promise<AiOutput[]> {
  if (!recordIds.length) return [];
  const placeholders = recordIds.map(() => '?').join(', ');
  return db.getAllAsync<AiOutput>(`SELECT * FROM ai_outputs WHERE record_id IN (${placeholders})`, ...recordIds);
}

export async function feedbackExportStatus(db: SQLiteDatabase): Promise<{ due: boolean; lastExportAt: string | null; firstOutputAt: string | null }> {
  const settings = await getSettings(db);
  const lastExportAt = settings['feedback.lastExportAt'] ?? null;
  const first = await db.getFirstAsync<{ created_at: string }>('SELECT created_at FROM ai_outputs ORDER BY created_at ASC LIMIT 1');
  const anchor = lastExportAt ?? first?.created_at ?? null;
  const due = anchor ? Date.now() - Date.parse(anchor) >= FEEDBACK_DAY * 24 * 60 * 60 * 1000 : false;
  return { due, lastExportAt, firstOutputAt: first?.created_at ?? null };
}

export async function markFeedbackPrompted(db: SQLiteDatabase): Promise<void> {
  await setSettings(db, { 'feedback.lastPromptAt': new Date().toISOString() });
}

export async function feedbackPromptDue(db: SQLiteDatabase): Promise<boolean> {
  const status = await feedbackExportStatus(db);
  if (!status.due) return false;
  const settings = await getSettings(db);
  const lastPrompt = settings['feedback.lastPromptAt'] ?? null;
  if (!lastPrompt) return true;
  return Date.now() - Date.parse(lastPrompt) >= 24 * 60 * 60 * 1000;
}

export async function markFeedbackExported(db: SQLiteDatabase): Promise<void> {
  await setSettings(db, { 'feedback.lastExportAt': new Date().toISOString() });
}
