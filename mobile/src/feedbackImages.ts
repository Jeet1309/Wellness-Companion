import type { SQLiteDatabase } from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImageManipulator from 'expo-image-manipulator';
import { setAiOutputImage } from './feedback';

const IMAGE_DIR = `${FileSystem.documentDirectory ?? ''}ai-feedback/images/`;

async function ensureImageDir(): Promise<void> {
  if (!FileSystem.documentDirectory) throw new Error('Local storage is unavailable.');
  await FileSystem.makeDirectoryAsync(IMAGE_DIR, { intermediates: true }).catch(() => undefined);
}

export async function attachEstimateImage(db: SQLiteDatabase, outputId: string, uri: string): Promise<void> {
  await ensureImageDir();
  const resized = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: 512 } }],
    { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG },
  );
  const destination = `${IMAGE_DIR}${outputId}.jpg`;
  await FileSystem.copyAsync({ from: resized.uri, to: destination });
  await setAiOutputImage(db, outputId, destination);
}

export async function cleanupFeedbackImages(db: SQLiteDatabase): Promise<void> {
  if (!FileSystem.documentDirectory) return;
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const rows = await db.getAllAsync<{ id: string; image_path: string }>(
    `SELECT o.id, o.image_path FROM ai_outputs o
     LEFT JOIN ai_feedback f ON f.output_id = o.id
     WHERE o.image_path IS NOT NULL AND o.created_at < ? AND f.id IS NULL`,
    cutoff,
  );
  for (const row of rows) {
    await FileSystem.deleteAsync(row.image_path, { idempotent: true }).catch(() => undefined);
    await db.runAsync('UPDATE ai_outputs SET image_path = NULL WHERE id = ?', row.id);
  }
}
