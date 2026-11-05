import * as FileSystem from 'expo-file-system/legacy';
import type { SQLiteDatabase } from 'expo-sqlite';
import { exportLocalRecords, importLocalRecords } from './repository';

const KEEP = 7;

function baseDir(): string | null {
  return FileSystem.documentDirectory ? `${FileSystem.documentDirectory}backups/` : null;
}

function todayStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

async function ensureDir(): Promise<string> {
  const dir = baseDir();
  if (!dir) throw new Error('File storage is not available on this device.');
  const info = await FileSystem.getInfoAsync(dir);
  if (!info.exists) await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  return dir;
}

export type BackupItem = { name: string; uri: string; date: string; size: number };

export async function listBackups(): Promise<BackupItem[]> {
  try {
    const dir = await ensureDir();
    const names = await FileSystem.readDirectoryAsync(dir);
    const items: BackupItem[] = [];
    for (const name of names) {
      if (!name.endsWith('.json')) continue;
      const uri = `${dir}${name}`;
      const info = await FileSystem.getInfoAsync(uri);
      items.push({
        name,
        uri,
        date: name.replace('wellness-', '').replace('.json', ''),
        size: info.exists && !info.isDirectory ? info.size ?? 0 : 0,
      });
    }
    return items.sort((a, b) => b.name.localeCompare(a.name));
  } catch {
    return [];
  }
}

async function pruneBackups(): Promise<void> {
  const items = await listBackups();
  for (const item of items.slice(KEEP)) {
    await FileSystem.deleteAsync(item.uri, { idempotent: true });
  }
}

export async function createBackup(db: SQLiteDatabase): Promise<string> {
  const dir = await ensureDir();
  const data = await exportLocalRecords(db);
  const uri = `${dir}wellness-${todayStamp()}.json`;
  await FileSystem.writeAsStringAsync(uri, JSON.stringify(data));
  await pruneBackups();
  return uri;
}

export async function maybeAutoBackup(db: SQLiteDatabase): Promise<void> {
  try {
    const dir = await ensureDir();
    const uri = `${dir}wellness-${todayStamp()}.json`;
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists) await createBackup(db);
  } catch {
    // Backup is best-effort; the app still works without file storage.
  }
}

export async function restoreBackup(db: SQLiteDatabase, uri: string): Promise<void> {
  const raw = await FileSystem.readAsStringAsync(uri);
  const parsed = JSON.parse(raw) as unknown;
  await importLocalRecords(db, parsed);
}
