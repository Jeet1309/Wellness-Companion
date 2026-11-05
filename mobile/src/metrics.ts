import type { ExerciseEntry, FoodEntry, NutrientTotals, Profile } from './types';
import { emptyTotals } from './types';
import { localDateKey } from './date';

export function sumNutrition(entries: FoodEntry[]): NutrientTotals {
  return entries.reduce<NutrientTotals>((totals, entry) => ({
    calories: totals.calories + entry.calories,
    protein: totals.protein + entry.protein,
    carbs: totals.carbs + entry.carbs,
    fat: totals.fat + entry.fat,
    fibre: totals.fibre + entry.fibre,
  }), { ...emptyTotals });
}

export function sumActiveCalories(entries: ExerciseEntry[]): number {
  return entries.reduce((sum, entry) => sum + entry.active_calories, 0);
}

export function calculateBmi(profile: Profile): number | null {
  if (!profile.heightCm || !profile.weightKg || profile.heightCm <= 0 || profile.weightKg <= 0) return null;
  const heightM = profile.heightCm / 100;
  return profile.weightKg / (heightM * heightM);
}

export function calculateBmr(profile: Profile): number | null {
  if (profile.bmrMethod === 'custom') return profile.customBmr && profile.customBmr > 0 ? profile.customBmr : null;
  if (!profile.age || !profile.heightCm || !profile.weightKg || profile.bmrMethod === 'unset') return null;
  const base = 10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age;
  return profile.bmrMethod === 'male' ? base + 5 : base - 161;
}

export function restingEnergyForDate(dailyBmr: number, dateKey: string, now = new Date()): number {
  const today = localDateKey(now);
  if (dateKey < today) return Math.round(dailyBmr);
  if (dateKey > today) return 0;
  const minutesElapsed = now.getHours() * 60 + now.getMinutes();
  return Math.round(dailyBmr * minutesElapsed / 1440);
}

export function estimateActiveCalories(weightKg: number | null, durationMin: number, met: number): number {
  if (!weightKg || weightKg <= 0 || durationMin <= 0 || met <= 1) return 0;
  return Math.round((met - 1) * 3.5 * weightKg / 200 * durationMin);
}

const MET_PATTERNS: Array<{ pattern: RegExp; met: number }> = [
  { pattern: /\bjump\s?rope\b|\bskipping\b|\bskip\s?rope\b/i, met: 11.0 },
  { pattern: /\bstair\s?mill\b|\bstairmaster\b|\bstair\s?treadmill\b/i, met: 9.3 },
  { pattern: /\bstairs?\b|\bstep\s?mill\b/i, met: 6.8 },
  { pattern: /\btabata\b|\bburpees?\b/i, met: 11.0 },
  { pattern: /\bhiit\b|\bintervals?\b/i, met: 7.0 },
  { pattern: /\bcalisthenics\b|\bbodyweight\b|\bbody\s?weight\b/i, met: 3.8 },
  { pattern: /\bcrossfit\b|\bcircuit\b|\bsupersets?\b/i, met: 5.8 },
  { pattern: /\bboxing\b|\bkickboxing\b|\bmuay\s?thai\b/i, met: 7.8 },
  { pattern: /\bswimming\b|\bswim\b/i, met: 5.8 },
  { pattern: /\browing\b|\brower\b/i, met: 7.0 },
  { pattern: /\bspin\b|\bcycling\b|\bbike\b|\bbicycle\b/i, met: 7.0 },
  { pattern: /\brunning\b|\brun\b|\bjogging\b|\bjog\b/i, met: 9.3 },
  { pattern: /\belliptical\b/i, met: 5.0 },
  { pattern: /\bhiking\b|\bhike\b|\btrekking\b|\bbackpacking\b/i, met: 6.0 },
  { pattern: /\bwalking\b|\bwalk\b/i, met: 3.8 },
  { pattern: /\bbasketball\b/i, met: 7.5 },
  { pattern: /\bsoccer\b|\bfootball\b/i, met: 7.0 },
  { pattern: /\btennis\b/i, met: 6.8 },
  { pattern: /\bbadminton\b/i, met: 5.5 },
  { pattern: /\bvolleyball\b/i, met: 4.0 },
  { pattern: /\byoga\b/i, met: 2.3 },
  { pattern: /\bpilates\b/i, met: 2.8 },
  { pattern: /\bdancing\b|\bdance\b|\bzumba\b|\baerobics\b/i, met: 4.8 },
  { pattern: /\bstrength\b|\bweight\s?training\b|\blifting\b|\blift\b|\bgym\b|\bresistance\b|\bsquats?\b|\bdeadlifts?\b|\bbench\b/i, met: 3.5 },
  { pattern: /\bstretching\b|\bstretch\b|\bmobility\b/i, met: 2.3 },
  { pattern: /\bgardening\b|\bgarden\b/i, met: 3.8 },
  { pattern: /\bcleaning\b|\bhousework\b|\bvacuuming\b|\bmopping\b/i, met: 3.3 },
];

export function inferMet(name: string): number {
  const value = name.trim();
  if (!value) return 3.5;
  for (const { pattern, met } of MET_PATTERNS) {
    if (pattern.test(value)) return met;
  }
  return 3.5;
}

export function metIntensity(met: number): 'light' | 'moderate' | 'vigorous' {
  if (met >= 6.5) return 'vigorous';
  if (met >= 4.5) return 'moderate';
  return 'light';
}

export function energyBalance(caloriesIn: number, caloriesOut: number): number {
  return caloriesIn - caloriesOut;
}
