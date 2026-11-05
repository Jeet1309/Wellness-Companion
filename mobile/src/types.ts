export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export type Profile = {
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  units: 'metric' | 'imperial';
  calorieTarget: number | null;
  proteinTarget: number | null;
  carbsTarget: number | null;
  fatTarget: number | null;
  fibreTarget: number | null;
  bmrMethod: 'male' | 'female' | 'custom' | 'unset';
  customBmr: number | null;
  timezone: string;
};

export type FoodEntry = {
  id: string;
  date_key: string;
  created_at: string;
  meal: MealType;
  name: string;
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  source: 'manual' | 'photo' | 'chat';
  notes: string;
};

export type ExerciseEntry = {
  id: string;
  date_key: string;
  created_at: string;
  name: string;
  duration_min: number;
  distance_km: number | null;
  sets: number | null;
  reps: number | null;
  weight_kg: number | null;
  met: number;
  active_calories: number;
  source: 'manual' | 'chat';
  notes: string;
};

export type CalendarEvent = {
  id: string;
  date_key: string;
  series_date_key?: string;
  title: string;
  start_time: string;
  end_time: string;
  location: string;
  notes: string;
  recurrence_weekday: number | null;
};

export type ChatSession = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type ProposedAction =
  | {
      kind: 'food';
      name: string;
      meal: MealType;
      portion: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fibre: number;
      dateKey: string;
      notes?: string;
    }
  | {
      kind: 'exercise';
      name: string;
      durationMin: number;
      dateKey: string;
      distanceKm?: number;
      sets?: number;
      reps?: number;
      weightKg?: number;
      activeCalories?: number;
      notes?: string;
    }
  | {
      kind: 'event';
      title: string;
      dateKey: string;
      startTime: string;
      endTime: string;
      location?: string;
      notes?: string;
    };

export type ChatMessage = {
  id: string;
  session_id: string;
  role: 'user' | 'assistant';
  body: string;
  created_at: string;
  local_date: string;
  sent_at?: string | null;
  timezone?: string | null;
  action_json: string | null;
  created_record_id?: string | null;
  created_record_kind?: string | null;
  action_status: 'none' | 'pending' | 'confirmed' | 'dismissed';
};

export type NutrientTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
};

export const emptyTotals: NutrientTotals = {
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fibre: 0,
};

export const defaultProfile: Profile = {
  age: null,
  heightCm: null,
  weightKg: null,
  units: 'metric',
  calorieTarget: null,
  proteinTarget: null,
  carbsTarget: null,
  fatTarget: null,
  fibreTarget: null,
  bmrMethod: 'unset',
  customBmr: null,
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
};
