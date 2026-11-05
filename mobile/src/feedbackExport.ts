import type { SQLiteDatabase } from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import Constants from 'expo-constants';
import { zipSync, strToU8 } from 'fflate';
import { fromByteArray, toByteArray } from 'base64-js';
import { feedbackExportStatus, markFeedbackExported, listFeedbackForOutputs, type AiFeedback, type AiOutput } from './feedback';
import { PROMPT_VERSION } from './knowledge';
import { listExerciseCatalog, listFoodPresets } from './repository';

export type FeedbackPackResult = { uri: string; selected: number; bad: number; good: number; inferred: number };

function eligibleBad(feedback: AiFeedback[]): boolean {
  return feedback.some((item) => item.rating === -1);
}

function explicitGood(feedback: AiFeedback[]): boolean {
  return feedback.length > 0 && feedback.every((item) => item.rating === 1);
}

export async function cleanupOldFeedbackPacks(): Promise<void> {
  if (!FileSystem.cacheDirectory) return;
  try {
    const names = await FileSystem.readDirectoryAsync(FileSystem.cacheDirectory);
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const name of names) {
      if (!name.startsWith('wellness-feedback-') || !name.endsWith('.zip')) continue;
      const uri = `${FileSystem.cacheDirectory}${name}`;
      const info = await FileSystem.getInfoAsync(uri);
      if (info.exists && info.modificationTime && info.modificationTime * 1000 < cutoff) {
        await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
      }
    }
  } catch {
    // cache cleanup is best effort
  }
}

export async function exportFeedbackPack(db: SQLiteDatabase): Promise<FeedbackPackResult> {
  const status = await feedbackExportStatus(db);
  const since = status.lastExportAt ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const outputs = await db.getAllAsync<AiOutput>('SELECT * FROM ai_outputs WHERE created_at >= ? ORDER BY created_at DESC LIMIT 500', since);
  const feedback = await listFeedbackForOutputs(db, outputs.map((output) => output.id));
  const grouped: Record<string, AiFeedback[]> = {};
  for (const item of feedback) (grouped[item.output_id] ??= []).push(item);

  const bad = outputs.filter((output) => eligibleBad(grouped[output.id] ?? []));
  const good = outputs.filter((output) => explicitGood(grouped[output.id] ?? []));
  const goodTarget = Math.min(25, Math.max(5, Math.ceil(good.length * 0.2)));
  const selectedGood = good.slice(0, goodTarget);
  const selectedIds = new Set([...bad, ...selectedGood].map((output) => output.id));
  const unrated = outputs.filter((output) => output.record_id && !grouped[output.id] && !selectedIds.has(output.id));
  const inferred = unrated.slice(0, Math.max(0, goodTarget - selectedGood.length));
  for (const output of inferred) selectedIds.add(output.id);

  const selected = outputs.filter((output) => selectedIds.has(output.id));
  if (!selected.length) throw new Error('No AI feedback or AI-created logs to export yet.');

  const [foods, exercises] = await Promise.all([listFoodPresets(db), listExerciseCatalog(db)]);
  const manifest = {
    format: 'wellness-companion-ai-feedback-v1',
    exportedAt: new Date().toISOString(),
    appVersion: Constants.expoConfig?.version ?? '1.0.0',
    promptVersion: PROMPT_VERSION,
    sampling: { allBad: true, goodTarget, explicitGood: selectedGood.length, inferredGood: inferred.length },
    presetCounts: { foods: foods.length, exercises: exercises.length },
  };
  const records = selected.map((output) => ({
    output,
    feedback: grouped[output.id] ?? [],
    inferredGood: inferred.some((item) => item.id === output.id),
  }));

  const files: Record<string, Uint8Array> = {
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
    'feedback.json': strToU8(JSON.stringify(records, null, 2)),
    'presets.json': strToU8(JSON.stringify({ foods, exercises }, null, 2)),
  };
  let imageCount = 0;
  for (const output of selected) {
    if (output.source !== 'photo' || !output.image_path) continue;
    try {
      const base64 = await FileSystem.readAsStringAsync(output.image_path, { encoding: FileSystem.EncodingType.Base64 });
      files[`images/${output.id}.jpg`] = toByteArray(base64);
      imageCount += 1;
    } catch {
      // image missing; feedback still exports
    }
  }
  const zipped = zipSync(files, { level: 6 });
  const stamp = new Date().toISOString().slice(0, 10);
  const uri = `${FileSystem.cacheDirectory ?? ''}wellness-feedback-${stamp}.zip`;
  await FileSystem.writeAsStringAsync(uri, fromByteArray(zipped), { encoding: FileSystem.EncodingType.Base64 });

  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this device.');
  await Sharing.shareAsync(uri, { mimeType: 'application/zip', dialogTitle: 'Export AI feedback pack' });
  await markFeedbackExported(db);

  return { uri, selected: selected.length, bad: bad.length, good: selectedGood.length, inferred: inferred.length };
}
