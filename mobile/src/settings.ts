import type { SQLiteDatabase } from 'expo-sqlite';
import { getSettings, setSettings } from './repository';

export type LaneSettings = { endpoint: string; model: string; apiKey: string };
export type AppSettings = {
  text: LaneSettings;
  vision: LaneSettings;
  baseUrl: string;
  directMode: boolean;
  retentionDays: number;
};

export const DEFAULT_SETTINGS: AppSettings = {
  text: { endpoint: '', model: '', apiKey: '' },
  vision: { endpoint: '', model: '', apiKey: '' },
  baseUrl: '',
  directMode: true,
  retentionDays: 30,
};

export async function loadAppSettings(db: SQLiteDatabase): Promise<AppSettings> {
  const raw = await getSettings(db);
  const lane = (name: 'text' | 'vision'): LaneSettings => ({
    endpoint: raw[`ai.${name}.endpoint`] ?? '',
    model: raw[`ai.${name}.model`] ?? '',
    apiKey: raw[`ai.${name}.apiKey`] ?? '',
  });
  return {
    text: lane('text'),
    vision: lane('vision'),
    baseUrl: raw['ai.baseUrl'] ?? '',
    directMode: raw['ai.directMode'] !== '0',
    retentionDays: Number(raw['chat.retentionDays']) > 0 ? Number(raw['chat.retentionDays']) : 30,
  };
}

export async function saveAppSettings(db: SQLiteDatabase, settings: AppSettings): Promise<void> {
  await setSettings(db, {
    'ai.text.endpoint': settings.text.endpoint.trim(),
    'ai.text.model': settings.text.model.trim(),
    'ai.text.apiKey': settings.text.apiKey.trim(),
    'ai.vision.endpoint': settings.vision.endpoint.trim(),
    'ai.vision.model': settings.vision.model.trim(),
    'ai.vision.apiKey': settings.vision.apiKey.trim(),
    'ai.baseUrl': settings.baseUrl.trim(),
    'ai.directMode': settings.directMode ? '1' : '0',
    'chat.retentionDays': String(Math.max(1, Math.round(settings.retentionDays))),
  });
}

export function laneOverride(lane: LaneSettings): { endpoint?: string; model?: string; apiKey?: string } {
  return {
    endpoint: lane.endpoint.trim() || undefined,
    model: lane.model.trim() || undefined,
    apiKey: lane.apiKey.trim() || undefined,
  };
}

