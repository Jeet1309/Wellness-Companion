import { Platform } from 'react-native';
import type { ProposedAction } from './types';
import { directChat, directMeal } from './directAi';
import type { LaneSettings } from './settings';

const defaultBaseUrl = process.env.EXPO_PUBLIC_API_URL
  ?? (Platform.OS === 'android' ? 'http://10.0.2.2:4242' : 'http://localhost:4242');
let apiBaseUrl = defaultBaseUrl;

export function setApiBaseUrl(url: string | null): void {
  const value = url?.trim();
  apiBaseUrl = value ? value.replace(/\/$/, '') : defaultBaseUrl;
}
const apiAccessToken = process.env.EXPO_PUBLIC_API_TOKEN;

type AiRuntime = { direct: boolean; text: LaneSettings; vision: LaneSettings };
const emptyLane: LaneSettings = { endpoint: '', model: '', apiKey: '' };
let aiRuntime: AiRuntime = { direct: false, text: emptyLane, vision: emptyLane };

export function setAiSettings(settings: { directMode: boolean; text: LaneSettings; vision: LaneSettings }): void {
  aiRuntime = {
    direct: settings.directMode,
    text: { ...settings.text },
    vision: { ...settings.vision, apiKey: settings.vision.apiKey || settings.text.apiKey },
  };
}

export type ChatApiResponse = {
  reply: string;
  proposedAction?: ProposedAction | null;
  model?: string;
  promptVersion?: string;
};

export type MealEstimateItem = {
  name: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
};

export type MealEstimateResponse = {
  foods: MealEstimateItem[];
  note: string;
  model?: string;
  promptVersion?: string;
  raw?: { foods: MealEstimateItem[]; note: string };
};

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apiAccessToken ? { Authorization: `Bearer ${apiAccessToken}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok) throw new Error(result?.error || `Assistant request failed (${response.status}).`);
  return result as T;
}

export function requestChat(body: {
  sessionId: string;
  sessionTitle: string;
  localDate: string;
  sentAt: string;
  timezone: string;
  profile: {
    calorieTarget: number | null;
    proteinTarget: number | null;
    carbsTarget: number | null;
    fatTarget: number | null;
    fibreTarget: number | null;
    age: number | null;
    heightCm: number | null;
    weightKg: number | null;
    bmrMethod: string;
  };
  recentFood: Array<{ dateKey: string; name: string; calories: number; protein: number; carbs: number; fat: number; fibre: number }>;
  recentExercise: Array<{ dateKey: string; name: string; durationMin: number; distanceKm: number | null; sets: number | null; reps: number | null; weightKg: number | null; activeCalories: number }>;
  nutritionByDay: Array<{ dateKey: string; calories: number; protein: number; carbs: number; fat: number; fibre: number }>;
  upcomingCalendar: Array<{ dateKey: string; title: string; startTime: string; endTime: string; location: string }>;
  recentMessages: Array<{ role: 'user' | 'assistant'; body: string; localDate: string }>;
  userMessage: string;
  presets?: {
    foods: Array<{ name: string; kcal100: number; protein100: number; carbs100: number; fat100: number; fibre100: number; portion: string; grams: number; keywords?: string }>;
    exercises: Array<{ name: string; met: number }>;
  };
  ai?: { endpoint?: string; model?: string; apiKey?: string };
}): Promise<ChatApiResponse> {
  if (aiRuntime.direct) return directChat(body, aiRuntime.text);
  return postJson('/api/chat', body);
}

export function requestMealEstimate(body: {
  sessionId: string;
  imageDataUrl: string;
  dateKey: string;
  meal: string;
  note: string;
  timezone: string;
  profile: { age: number | null; heightCm: number | null; weightKg: number | null };
  foodPresets?: Array<{ name: string; kcal100: number; protein100: number; carbs100: number; fat100: number; fibre100: number; portion: string; grams: number; keywords?: string }>;
  ai?: { endpoint?: string; model?: string; apiKey?: string };
}): Promise<MealEstimateResponse> {
  if (aiRuntime.direct) return directMeal(body, aiRuntime.vision);
  return postJson('/api/meal-estimate', body);
}

export async function checkApiHealth(): Promise<boolean> {
  if (aiRuntime.direct) return true;
  try {
    const response = await fetch(`${apiBaseUrl}/health`);
    return response.ok;
  } catch {
    return false;
  }
}
