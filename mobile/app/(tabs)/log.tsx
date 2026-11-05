import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Card, EmptyState, Page, PrimaryButton, ScreenHeader, Segmented, SectionTitle, TextField } from '@/src/ui';
import { currentTimezone, dateFromKey, formatDay, localDateKey, shiftDateKey, startOfMonthKey, startOfWeekKey } from '@/src/date';
import { colors, radius, spacing } from '@/src/theme';
import { createExerciseEntry, createFoodEntry, deleteExerciseEntry, deleteFoodEntry, getProfile, listExerciseCatalog, listExerciseForDate, listFoodForDate, listFoodPresets, listRecentFood, updateExerciseEntry, updateFoodEntry } from '@/src/repository';
import { estimateActiveCalories, inferMet, metIntensity } from '@/src/metrics';
import { requestMealEstimate, type MealEstimateItem } from '@/src/api';
import type { ExerciseEntry, FoodEntry, MealType, Profile } from '@/src/types';
import { isValidDateKey, parseDecimal } from '@/src/validation';
import type { CatalogFood } from '@/src/foodCatalog';
import { laneOverride, loadAppSettings } from '@/src/settings';
import { compactFood, findExerciseMatch, findFoodMatch, MATCH_CONFIDENCE, nutritionForPortion } from '@/src/presetSearch';
import { deriveBaseline, gramsForPortion, parseAmountUnit, parseGrams, portionForGrams, scaleNutrients, singularUnit, stripPortionGrams, type FoodBaseline } from '@/src/portion';
import { useLocalDay } from '@/src/useLocalDay';
import { createAiOutput, listAiOutputsForRecords, listFeedbackForOutputs, setAiOutputRecord, updateAiOutputFinalForRecord, type AiFeedback, type AiOutput } from '@/src/feedback';
import { FeedbackRow } from '@/src/FeedbackRow';
import { attachEstimateImage, cleanupFeedbackImages } from '@/src/feedbackImages';

type Section = 'food' | 'exercise';
type EstimateItemDraft = {
  name: string;
  portion: string;
  grams: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fibre: string;
  base: FoodBaseline | null;
  feedbackIndex: number;
};

type EstimateDraft = {
  name: string;
  portion: string;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  fibre: string;
  note: string;
  items: EstimateItemDraft[];
};

const meals: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const PHOTO_NOTE_LIMIT = 120;

function numberValue(value: string): number {
  return parseDecimal(value) ?? 0;
}

function MealTypePicker({ value, onChange }: { value: MealType; onChange: (meal: MealType) => void }) {
  return <View style={styles.mealPicker}>{meals.map((meal) => <Pressable key={meal} onPress={() => onChange(meal)} style={[styles.mealOption, meal === value && styles.mealOptionActive]}><AppText variant="small" color={meal === value ? colors.ink : colors.muted}>{meal}</AppText></Pressable>)}</View>;
}

export default function LogScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const { action, date, t } = useLocalSearchParams<{ action?: string; date?: string; t?: string }>();
  const handledIntent = useRef('');
  const todayKey = useLocalDay();
  const [section, setSection] = useState<Section>('food');
  const [dateKey, setDateKey] = useState(() => localDateKey());
  const dateRef = useRef(dateKey);
  const previousToday = useRef(todayKey);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(() => startOfMonthKey(localDateKey()));
  dateRef.current = dateKey;
  const [foods, setFoods] = useState<FoodEntry[]>([]);
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [form, setForm] = useState<'food' | 'exercise' | null>(null);
  const [estimate, setEstimate] = useState<EstimateDraft | null>(null);
  const [estimateOutputId, setEstimateOutputId] = useState<string | null>(null);
  const [aiOutputs, setAiOutputs] = useState<Record<string, AiOutput>>({});
  const [feedbackByOutput, setFeedbackByOutput] = useState<Record<string, AiFeedback[]>>({});
  const [detailsOutput, setDetailsOutput] = useState<AiOutput | null>(null);
  const [editingFoodId, setEditingFoodId] = useState<string | null>(null);
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [exerciseCatalog, setExerciseCatalog] = useState<Array<{ id: string; name: string; met: number; custom: number }>>([]);
  const [foodPresets, setFoodPresets] = useState<CatalogFood[]>([]);
  const [foodSuggestions, setFoodSuggestions] = useState<FoodEntry[]>([]);
  const [meal, setMeal] = useState<MealType>('Lunch');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<{ base64: string; mimeType: string; uri: string } | null>(null);
  const [photoNote, setPhotoNote] = useState('');
  const [foodName, setFoodName] = useState('');
  const [portion, setPortion] = useState('');
  const [grams, setGrams] = useState('');
  const [foodBaseline, setFoodBaseline] = useState<FoodBaseline | null>(null);
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [fibre, setFibre] = useState('');
  const [notes, setNotes] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [exerciseName, setExerciseName] = useState('');
  const [duration, setDuration] = useState('');
  const [distance, setDistance] = useState('');
  const [sets, setSets] = useState('');
  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [exerciseNotes, setExerciseNotes] = useState('');
  const [activeCaloriesInput, setActiveCaloriesInput] = useState('');
  const [caloriesTouched, setCaloriesTouched] = useState(false);

  const refresh = useCallback(async (date: string) => {
    const [foodRows, exerciseRows, nextProfile, exerciseTypes, recentFoods, presets] = await Promise.all([
      listFoodForDate(db, date),
      listExerciseForDate(db, date),
      getProfile(db),
      listExerciseCatalog(db),
      listRecentFood(db, 8),
      listFoodPresets(db),
    ]);
    setFoods(foodRows);
    setExercises(exerciseRows);
    setProfile(nextProfile);
    setExerciseCatalog(exerciseTypes);
    setFoodSuggestions(recentFoods);
    setFoodPresets(presets);
    const recordPairs = [
      ...foodRows.map((row) => ({ id: row.id, kind: 'food' as const })),
      ...exerciseRows.map((row) => ({ id: row.id, kind: 'exercise' as const })),
    ];
    const outputs = await listAiOutputsForRecords(db, recordPairs.map((pair) => pair.id));
    const feedback = await listFeedbackForOutputs(db, outputs.map((output) => output.id));
    setAiOutputs(Object.fromEntries(outputs.filter((output) => output.record_id).map((output) => [output.record_id as string, output])));
    const grouped: Record<string, AiFeedback[]> = {};
    for (const item of feedback) (grouped[item.output_id] ??= []).push(item);
    setFeedbackByOutput(grouped);
    void cleanupFeedbackImages(db).catch((error) => console.warn('[feedback] image cleanup failed', error));
  }, [db]);

  useFocusEffect(useCallback(() => {
    void refresh(dateRef.current);
  }, [refresh]));

  const resetFoodForm = () => {
    setFoodName(''); setPortion(''); setGrams(''); setFoodBaseline(null); setCalories(''); setProtein(''); setCarbs(''); setFat(''); setFibre(''); setNotes(''); setMeal('Lunch'); setCatalogQuery('');
  };

  const resetExerciseForm = () => {
    setExerciseName(''); setDuration(''); setDistance(''); setSets(''); setReps(''); setWeight(''); setExerciseNotes(''); setActiveCaloriesInput(''); setCaloriesTouched(false);
  };

  const foodDraftDirty = Boolean(foodName.trim() || portion.trim() || calories || protein || carbs || fat || fibre || notes.trim());
  const exerciseDraftDirty = Boolean(exerciseName.trim() || duration || distance || sets || reps || weight || exerciseNotes.trim());

  const closeForm = (dirty: boolean, onDiscard: () => void) => {
    if (!dirty) {
      onDiscard();
      setForm(null);
      return;
    }
    Alert.alert('Discard this entry?', 'The details you entered have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => { onDiscard(); setForm(null); } },
    ]);
  };

  const saveFood = async (source: 'manual' | 'photo' = 'manual', override?: EstimateDraft, photoOutputId?: string | null) => {
    const name = override?.name ?? foodName.trim();
    if (!name) {
      Alert.alert('Food name needed', 'Add a name before saving this food.');
      return;
    }
    const entry = {
      date_key: dateKey,
      meal,
      name,
      portion: override?.portion ?? portion.trim(),
      calories: numberValue(override?.calories ?? calories),
      protein: numberValue(override?.protein ?? protein),
      carbs: numberValue(override?.carbs ?? carbs),
      fat: numberValue(override?.fat ?? fat),
      fibre: numberValue(override?.fibre ?? fibre),
      source,
      notes: override?.note ?? notes.trim(),
    };
    if (editingFoodId) {
      const { source: _source, ...editable } = entry;
      await updateFoodEntry(db, editingFoodId, editable);
      await updateAiOutputFinalForRecord(db, editingFoodId, entry).catch((error) => console.warn('[feedback] final update failed', error));
    } else {
      const entryId = await createFoodEntry(db, entry);
      if (source === 'photo' && photoOutputId) {
        const finalSnapshot = override ? { ...entry, items: override.items, note: override.note } : entry;
        await setAiOutputRecord(db, photoOutputId, entryId, 'food', finalSnapshot).catch((error) => console.warn('[feedback] link failed', error));
      }
    }
    setForm(null);
    setEstimate(null);
    setEstimateOutputId(null);
    setPhotoUri(null);
    setEditingFoodId(null);
    resetFoodForm();
    await refresh(dateKey);
  };

  const saveExercise = async () => {
    if (!exerciseName.trim()) {
      Alert.alert('Exercise name needed', 'Choose or enter an exercise name.');
      return;
    }
    const durationMin = numberValue(duration);
    const exerciseMatch = findExerciseMatch(exerciseName, exerciseCatalog);
    const metValue = exerciseMatch && exerciseMatch.confidence >= MATCH_CONFIDENCE ? exerciseMatch.preset.met : inferMet(exerciseName);
    const autoCalories = estimateActiveCalories(profile?.weightKg ?? null, durationMin, metValue);
    const activeCalories = parseDecimal(activeCaloriesInput) ?? autoCalories;
    const entry = {
      date_key: dateKey,
      name: exerciseName.trim(),
      duration_min: durationMin,
      distance_km: numberValue(distance) || null,
      sets: numberValue(sets) || null,
      reps: numberValue(reps) || null,
      weight_kg: numberValue(weight) || null,
      met: metValue,
      active_calories: activeCalories,
      source: 'manual' as const,
      notes: exerciseNotes.trim(),
    };
    if (editingExerciseId) {
      const { source: _source, ...editable } = entry;
      await updateExerciseEntry(db, editingExerciseId, editable);
    } else {
      await createExerciseEntry(db, entry);
    }
    setForm(null);
    setEditingExerciseId(null);
    resetExerciseForm();
    await refresh(dateKey);
  };

  const choosePhotoSource = () => {
    Alert.alert('Add a meal photo', 'Choose a source.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Camera', onPress: () => void choosePhoto('camera') },
      { text: 'Photo library', onPress: () => void choosePhoto('library') },
    ]);
  };

  const choosePhoto = async (source: 'camera' | 'library' = 'library') => {
    const permission = source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(source === 'camera' ? 'Camera access needed' : 'Photo access needed', source === 'camera' ? 'Allow camera access to take a meal photo.' : 'Allow photo library access to select a meal image.');
      return;
    }
    const result = source === 'camera'
      ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.72, base64: true })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, quality: 0.72, base64: true });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    if (!asset.base64) {
      Alert.alert('Photo unavailable', 'The selected image could not be prepared.');
      return;
    }
    setPhotoUri(asset.uri);
    setPhotoNote('');
    setPendingPhoto({ base64: asset.base64, mimeType: asset.mimeType || 'image/jpeg', uri: asset.uri });
  };

  const runEstimate = async () => {
    const photo = pendingPhoto;
    if (!photo) return;
    setPendingPhoto(null);
    setPhotoBusy(true);
    try {
      const settings = await loadAppSettings(db);
      const estimateResult = await requestMealEstimate({
        sessionId: `meal-estimate-${dateKey}`,
        imageDataUrl: `data:${photo.mimeType};base64,${photo.base64}`,
        dateKey,
        meal,
        note: photoNote.trim().slice(0, PHOTO_NOTE_LIMIT),
        timezone: currentTimezone(),
        profile: { age: profile?.age ?? null, heightCm: profile?.heightCm ?? null, weightKg: profile?.weightKg ?? null },
        foodPresets: foodPresets.map(compactFood),
        ai: laneOverride(settings.vision),
      });
      console.info('[photo-model]', (estimateResult.foods ?? []).map((food) => `${food.name} | ${food.portion} | ${food.calories} kcal`));
      const appliedPresets: string[] = [];
      const decisions: Array<{ item: string; preset: string | null; confidence: number; used: boolean; grams: string }> = [];
      const rawFoods = estimateResult.foods ?? [];
      const items: EstimateItemDraft[] = rawFoods.map((item, index) => {
        const itemGrams = parseGrams(item.portion);
        const match = findFoodMatch(item.name, foodPresets);
        const presetNutrition = match && match.confidence >= MATCH_CONFIDENCE
          ? nutritionForPortion(match.preset, item.portion)
          : null;
        decisions.push({
          item: item.name,
          preset: match?.preset.name ?? null,
          confidence: match ? Number(match.confidence.toFixed(2)) : 0,
          used: Boolean(presetNutrition),
          grams: presetNutrition ? String(Math.round(presetNutrition.grams)) : itemGrams ? String(Math.round(itemGrams)) : '',
        });
        if (match && presetNutrition) {
          appliedPresets.push(match.preset.name);
          const basePortion = parseAmountUnit(match.preset.portion);
          const base = {
            gramsPerUnit: basePortion ? match.preset.grams / basePortion.amount : match.preset.grams,
            unit: basePortion ? basePortion.unit : singularUnit(match.preset.portion),
            per100: {
              kcal: match.preset.kcal100,
              protein: match.preset.protein100,
              carbs: match.preset.carbs100,
              fat: match.preset.fat100,
              fibre: match.preset.fibre100,
            },
          };
          return {
            name: match.preset.name,
            portion: stripPortionGrams(item.portion),
            grams: String(Math.round(presetNutrition.grams)),
            calories: String(presetNutrition.kcal),
            protein: String(presetNutrition.protein),
            carbs: String(presetNutrition.carbs),
            fat: String(presetNutrition.fat),
            fibre: String(presetNutrition.fibre),
            base,
            feedbackIndex: index,
          };
        }
        const per100 = itemGrams
          ? {
            kcal: item.calories / (itemGrams / 100),
            protein: item.protein / (itemGrams / 100),
            carbs: item.carbs / (itemGrams / 100),
            fat: item.fat / (itemGrams / 100),
            fibre: item.fibre / (itemGrams / 100),
          }
          : null;
        return {
          name: item.name,
          portion: stripPortionGrams(item.portion),
          grams: itemGrams ? String(Math.round(itemGrams)) : '',
          calories: String(item.calories),
          protein: String(item.protein),
          carbs: String(item.carbs),
          fat: String(item.fat),
          fibre: String(item.fibre),
          base: per100 ? deriveBaseline(item.portion, per100) : null,
          feedbackIndex: index,
        };
      });
      console.info('[photo-presets]', decisions);
      let outputId: string | null = null;
      try {
        outputId = await createAiOutput(db, {
          source: 'photo',
          lane: 'vision',
          model: estimateResult.model,
          promptVersion: estimateResult.promptVersion,
          input: { meal, note: photoNote.trim().slice(0, PHOTO_NOTE_LIMIT), dateKey },
          context: { foodPresets: foodPresets.map(compactFood), profile: { age: profile?.age ?? null, heightCm: profile?.heightCm ?? null, weightKg: profile?.weightKg ?? null } },
          raw: estimateResult.raw ?? { foods: rawFoods, note: estimateResult.note },
          preset: decisions,
          final: items,
        });
        setEstimateOutputId(outputId);
        void attachEstimateImage(db, outputId, photo.uri).catch((error) => console.warn('[feedback] image save failed', error));
      } catch (error) {
        console.warn('[feedback] could not record photo output', error);
        setEstimateOutputId(null);
      }
      const presetNote = appliedPresets.length
        ? ` Preset values applied for: ${[...new Set(appliedPresets)].join(', ')}.`
        : '';
      const note = `${estimateResult.note || 'Photo estimate. Review portions and hidden ingredients before saving.'}${presetNote}`;
      setEstimate(aggregateItems(items, note));
    } catch (error) {
      Alert.alert('Estimate unavailable', error instanceof Error ? `${error.message}\n\nYou can still enter this meal manually.` : 'The photo service is unavailable. You can still enter this meal manually.');
      setFoodName('');
      setForm('food');
    } finally {
      setPhotoBusy(false);
    }
  };

  useEffect(() => {
    if (!action && !date) return;
    const stamp = `${action ?? ''}:${date ?? ''}:${t ?? ''}`;
    if (handledIntent.current === stamp) return;
    handledIntent.current = stamp;
    if (date && isValidDateKey(date)) {
      setDateKey(date);
      void refresh(date);
    } else if (dateKey !== todayKey) {
      setDateKey(todayKey);
      void refresh(todayKey);
    }
    if (!action) return;
    if (action === 'exercise') {
      setSection('exercise');
      setEditingExerciseId(null);
      resetExerciseForm();
      setForm('exercise');
    } else if (action === 'scan') {
      setSection('food');
      choosePhotoSource();
    } else {
      setSection('food');
      setEditingFoodId(null);
      resetFoodForm();
      setForm('food');
    }
  }, [action, date, t]);

  useEffect(() => {
    const previous = previousToday.current;
    previousToday.current = todayKey;
    if (previous !== todayKey && dateKey === previous) {
      setDateKey(todayKey);
      void refresh(todayKey);
    }
  }, [todayKey]);

  const aggregateItems = (items: EstimateItemDraft[], note: string): EstimateDraft => {
    const total = (field: 'calories' | 'protein' | 'carbs' | 'fat' | 'fibre') => items.reduce((sum, item) => sum + (parseDecimal(item[field]) ?? 0), 0);
    const macro = (field: 'protein' | 'carbs' | 'fat' | 'fibre') => String(Number(total(field).toFixed(1)));
    return {
      name: items.map((item) => item.name).join(' + ') || 'Meal estimate',
      portion: items.map((item) => `${item.name}: ${item.portion}`).join('; '),
      calories: String(Math.round(total('calories'))),
      protein: macro('protein'),
      carbs: macro('carbs'),
      fat: macro('fat'),
      fibre: macro('fibre'),
      note,
      items,
    };
  };

  const updateEstimateItem = (index: number, patch: Partial<EstimateItemDraft>) => {
    setEstimate((current) => {
      if (!current) return current;
      const items = current.items.map((item, position) => position === index ? { ...item, ...patch } : item);
      return aggregateItems(items, current.note);
    });
  };

  const changeItemPortion = (index: number, text: string) => {
    setEstimate((current) => {
      if (!current) return current;
      const item = current.items[index];
      let patch: Partial<EstimateItemDraft> = { portion: text };
      if (item.base) {
        const nextGrams = gramsForPortion(item.base, text);
        if (nextGrams) {
          const scaled = scaleNutrients(item.base, nextGrams);
          patch = {
            portion: text,
            grams: String(Math.round(nextGrams)),
            calories: String(scaled.kcal),
            protein: String(scaled.protein),
            carbs: String(scaled.carbs),
            fat: String(scaled.fat),
            fibre: String(scaled.fibre),
          };
        }
      }
      const items = current.items.map((entry, position) => position === index ? { ...entry, ...patch } : entry);
      return aggregateItems(items, current.note);
    });
  };

  const changeItemGrams = (index: number, text: string) => {
    setEstimate((current) => {
      if (!current) return current;
      const item = current.items[index];
      let patch: Partial<EstimateItemDraft> = { grams: text };
      if (item.base) {
        const nextGrams = parseDecimal(text);
        if (nextGrams) {
          const scaled = scaleNutrients(item.base, nextGrams);
          patch = {
            grams: text,
            portion: portionForGrams(item.base, nextGrams),
            calories: String(scaled.kcal),
            protein: String(scaled.protein),
            carbs: String(scaled.carbs),
            fat: String(scaled.fat),
            fibre: String(scaled.fibre),
          };
        }
      }
      const items = current.items.map((entry, position) => position === index ? { ...entry, ...patch } : entry);
      return aggregateItems(items, current.note);
    });
  };

  const removeEstimateItem = (index: number) => {
    setEstimate((current) => {
      if (!current) return current;
      const items = current.items.filter((_, position) => position !== index);
      return items.length ? aggregateItems(items, current.note) : null;
    });
  };

  const removeFood = (id: string) => Alert.alert('Delete food entry?', 'This removes the entry from your log.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await deleteFoodEntry(db, id); await refresh(dateKey); } },
  ]);

  const removeExercise = (id: string) => Alert.alert('Delete exercise?', 'This removes the workout entry from your log.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await deleteExerciseEntry(db, id); await refresh(dateKey); } },
  ]);

  const editFood = (entry: FoodEntry) => {
    setEditingFoodId(entry.id);
    setMeal(entry.meal);
    setFoodName(entry.name);
    setPortion(entry.portion);
    const entryGrams = parseGrams(entry.portion);
    setGrams(entryGrams ? String(Math.round(entryGrams)) : '');
    const per100 = entryGrams
      ? { kcal: entry.calories / (entryGrams / 100), protein: entry.protein / (entryGrams / 100), carbs: entry.carbs / (entryGrams / 100), fat: entry.fat / (entryGrams / 100), fibre: entry.fibre / (entryGrams / 100) }
      : null;
    setFoodBaseline(per100 ? deriveBaseline(entry.portion, per100) : null);
    setCalories(String(entry.calories));
    setProtein(String(entry.protein));
    setCarbs(String(entry.carbs));
    setFat(String(entry.fat));
    setFibre(String(entry.fibre));
    setNotes(entry.notes);
    setForm('food');
  };

  const editExercise = (entry: ExerciseEntry) => {
    setEditingExerciseId(entry.id);
    setExerciseName(entry.name);
    setDuration(String(entry.duration_min));
    setDistance(entry.distance_km ? String(entry.distance_km) : '');
    setSets(entry.sets ? String(entry.sets) : '');
    setReps(entry.reps ? String(entry.reps) : '');
    setWeight(entry.weight_kg ? String(entry.weight_kg) : '');
    setExerciseNotes(entry.notes);
    setActiveCaloriesInput(String(entry.active_calories));
    setCaloriesTouched(true);
    setForm('exercise');
  };

  const changeDateTo = async (next: string) => {
    setDateKey(next);
    await refresh(next);
  };

  const changeDate = async (delta: number) => {
    await changeDateTo(shiftDateKey(dateKey, delta));
  };

  const shiftPickerMonth = (delta: number) => {
    const date = dateFromKey(startOfMonthKey(pickerMonth));
    date.setMonth(date.getMonth() + delta);
    setPickerMonth(startOfMonthKey(localDateKey(date)));
  };

  const pickerDays = Array.from({ length: 42 }, (_, index) => shiftDateKey(startOfWeekKey(pickerMonth), index));

  const catalogResults = catalogQuery.trim().length >= 2
    ? foodPresets.filter((food) => food.name.toLowerCase().includes(catalogQuery.trim().toLowerCase())).slice(0, 8)
    : [];

  const applyNutrients = (base: FoodBaseline, gramsValue: number) => {
    const scaled = scaleNutrients(base, gramsValue);
    setCalories(String(scaled.kcal));
    setProtein(String(scaled.protein));
    setCarbs(String(scaled.carbs));
    setFat(String(scaled.fat));
    setFibre(String(scaled.fibre));
  };

  const changePortionText = (text: string) => {
    setPortion(text);
    if (!foodBaseline) return;
    const nextGrams = gramsForPortion(foodBaseline, text);
    if (!nextGrams) return;
    setGrams(String(Math.round(nextGrams)));
    applyNutrients(foodBaseline, nextGrams);
  };

  const changeGramsText = (text: string) => {
    setGrams(text);
    if (!foodBaseline) return;
    const nextGrams = parseDecimal(text);
    if (!nextGrams) return;
    setPortion(portionForGrams(foodBaseline, nextGrams));
    applyNutrients(foodBaseline, nextGrams);
  };

  const addCatalogFood = (food: CatalogFood) => {
    const parsed = parseAmountUnit(food.portion);
    const unit = parsed ? parsed.unit : singularUnit(food.portion);
    const base: FoodBaseline = {
      gramsPerUnit: parsed ? food.grams / parsed.amount : food.grams,
      unit,
      per100: { kcal: food.kcal100, protein: food.protein100, carbs: food.carbs100, fat: food.fat100, fibre: food.fibre100 },
    };
    setFoodName(food.name);
    setFoodBaseline(base);
    setPortion(`${parsed ? parsed.amount : 1} ${unit}`);
    setGrams(String(food.grams));
    applyNutrients(base, food.grams);
    setCatalogQuery('');
  };

  const previewMet = (() => {
    const match = findExerciseMatch(exerciseName, exerciseCatalog);
    return match && match.confidence >= MATCH_CONFIDENCE ? match.preset.met : inferMet(exerciseName);
  })();
  const previewCalories = estimateActiveCalories(profile?.weightKg ?? null, numberValue(duration), previewMet);

  useEffect(() => {
    if (caloriesTouched) return;
    setActiveCaloriesInput(previewCalories > 0 ? String(previewCalories) : '');
  }, [previewCalories, caloriesTouched]);

  return (
    <Page header={<ScreenHeader title="Journal" subtitle={formatDay(dateKey)} right={<Pressable onPress={() => void changeDateTo(localDateKey())}><AppText variant="caption" color={colors.secondary}>Today</AppText></Pressable>} />}>
      {photoBusy ? <View style={styles.busyBanner}><ActivityIndicator size="small" color={colors.ink} /><AppText variant="small" style={{ marginLeft: 10 }}>Estimating your meal in the background...</AppText></View> : null}

      <View style={styles.dateNav}>
        <Pressable onPress={() => void changeDate(-1)} style={styles.dateArrow}><AppText variant="title">&#8249;</AppText></Pressable>
        <Pressable onPress={() => { setPickerMonth(startOfMonthKey(dateKey)); setPickerOpen(true); }} hitSlop={8}>
          <AppText variant="caption">{formatDay(dateKey, { weekday: 'short', month: 'short', day: 'numeric' })}</AppText>
        </Pressable>
        <Pressable onPress={() => void changeDate(1)} style={styles.dateArrow}><AppText variant="title">&#8250;</AppText></Pressable>
      </View>
      <Segmented items={[{ value: 'food', label: 'Food' }, { value: 'exercise', label: 'Exercise' }]} value={section} onChange={setSection} />

      {section === 'food' ? (
        <>
          <View style={styles.actionButtons}>
            <PrimaryButton label="Add food manually" onPress={() => { setEditingFoodId(null); resetFoodForm(); setForm('food'); }} tone="dark" style={{ flex: 1 }} />
            <PrimaryButton label="Photo estimate" onPress={() => { setEditingFoodId(null); choosePhotoSource(); }} tone="accent" style={{ flex: 1 }} />
          </View>
          <SectionTitle title="Meals" action={<AppText variant="small" color={colors.muted}>{foods.length} {foods.length === 1 ? 'entry' : 'entries'}</AppText>} />
          {foods.length === 0 ? <EmptyState title="No food logged yet" detail="Add a meal manually or review an estimate from a photo." /> : foods.map((entry) => (
            <Pressable key={entry.id} onPress={() => editFood(entry)} onLongPress={() => removeFood(entry.id)}>
              <Card style={styles.entryCard}>
                <View style={styles.entryTop}><AppText variant="caption" style={styles.entryTitle}>{entry.meal}</AppText><AppText variant="caption" color={colors.secondary} style={styles.entryCalories}>{Math.round(entry.calories)} kcal</AppText></View>
                <AppText variant="title" style={{ marginTop: 5 }}>{entry.name}</AppText>
                <AppText variant="small" color={colors.muted} style={{ marginTop: 4 }}>{entry.portion || 'Portion not specified'}{entry.source === 'photo' ? '  /  photo estimate' : ''}</AppText>
                <AppText variant="small" color={colors.secondary} style={{ marginTop: 8 }}>{Math.round(entry.protein)}g protein  /  {Math.round(entry.carbs)}g carbs  /  {Math.round(entry.fat)}g fat  /  {Math.round(entry.fibre)}g fibre</AppText>
                {aiOutputs[entry.id] ? (
                  aiOutputs[entry.id].source === 'chat'
                    ? <View><FeedbackRow outputId={aiOutputs[entry.id].id} scope="record" kind="chatFood" initial={feedbackByOutput[aiOutputs[entry.id].id]?.find((item) => item.scope === 'record')} /><Pressable onPress={() => setDetailsOutput(aiOutputs[entry.id])} style={styles.aiDetailsLink}><AppText variant="small" color={colors.secondary}>AI details · model and preset</AppText></Pressable></View>
                    : <Pressable onPress={() => setDetailsOutput(aiOutputs[entry.id])} style={styles.aiDetailsLink}><AppText variant="small" color={colors.secondary}>AI details · rated in photo estimate</AppText></Pressable>
                ) : null}
              </Card>
            </Pressable>
          ))}
          <AppText variant="small" color={colors.muted} style={styles.hint}>Long-press an entry to delete it.</AppText>
        </>
      ) : (
        <>
          <PrimaryButton label="Log exercise" onPress={() => { setEditingExerciseId(null); resetExerciseForm(); setForm('exercise'); }} tone="dark" style={{ marginBottom: 20 }} />
          <SectionTitle title="Workout" action={<AppText variant="small" color={colors.muted}>{exercises.length} {exercises.length === 1 ? 'entry' : 'entries'}</AppText>} />
          {exercises.length === 0 ? <EmptyState title="No exercise logged" detail="Add a custom exercise or log a workout with sets, reps, time, or distance." /> : exercises.map((entry) => (
            <Pressable key={entry.id} onPress={() => editExercise(entry)} onLongPress={() => removeExercise(entry.id)}>
              <Card style={styles.entryCard}>
                <View style={styles.entryTop}><AppText variant="title" style={styles.entryTitle} numberOfLines={2}>{entry.name}</AppText><AppText variant="caption" color={colors.secondary} style={styles.entryCalories}>{entry.active_calories} kcal*</AppText></View>
                <AppText variant="small" color={colors.muted} style={{ marginTop: 5 }}>{entry.duration_min ? `${entry.duration_min} min` : ''}{entry.distance_km ? `  /  ${entry.distance_km} km` : ''}{entry.sets ? `  /  ${entry.sets} sets x ${entry.reps || '-'} reps` : ''}{entry.weight_kg ? `  /  ${entry.weight_kg} kg` : ''}</AppText>
                <AppText variant="small" color={colors.secondary} style={{ marginTop: 7 }}>{entry.notes || (entry.active_calories ? 'Estimated activity calories' : 'Calories not estimated')}</AppText>
                {aiOutputs[entry.id] ? (
                  aiOutputs[entry.id].source === 'chat'
                    ? <View><FeedbackRow outputId={aiOutputs[entry.id].id} scope="record" kind="exercise" initial={feedbackByOutput[aiOutputs[entry.id].id]?.find((item) => item.scope === 'record')} /><Pressable onPress={() => setDetailsOutput(aiOutputs[entry.id])} style={styles.aiDetailsLink}><AppText variant="small" color={colors.secondary}>AI details · model and preset</AppText></Pressable></View>
                    : <Pressable onPress={() => setDetailsOutput(aiOutputs[entry.id])} style={styles.aiDetailsLink}><AppText variant="small" color={colors.secondary}>AI details</AppText></Pressable>
                ) : null}
              </Card>
            </Pressable>
          ))}
          {exercises.length > 0 ? <AppText variant="small" color={colors.muted} style={styles.hint}>*Activity calories are estimates. Long-press to delete.</AppText> : null}
        </>
      )}

      <Modal visible={form === 'food'} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => closeForm(foodDraftDirty, resetFoodForm)}>
        <View style={styles.modalRoot}>
          <KeyboardAwareScrollView style={{ flex: 1 }} contentContainerStyle={[styles.modalContent, { paddingTop: 22 + insets.top }]} bottomOffset={28} keyboardShouldPersistTaps="handled">
            <ScreenHeader title={editingFoodId ? 'Edit food' : 'Add food'} subtitle={formatDay(dateKey)} right={<Pressable onPress={() => closeForm(foodDraftDirty, resetFoodForm)}><AppText variant="caption" color={colors.secondary}>Close</AppText></Pressable>} />
            <MealTypePicker value={meal} onChange={setMeal} />
            {foodSuggestions.length ? <View style={styles.suggestionWrap}><AppText variant="small" color={colors.muted} style={{ marginBottom: 7 }}>Recent foods</AppText><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.exerciseQuickPicks}>{foodSuggestions.map((item) => <Pressable key={item.id} onPress={() => { setFoodName(item.name); setPortion(item.portion); setCalories(String(item.calories)); setProtein(String(item.protein)); setCarbs(String(item.carbs)); setFat(String(item.fat)); setFibre(String(item.fibre)); setMeal(item.meal); }} style={styles.exerciseQuickPick}><AppText variant="small" color={colors.secondary}>{item.name}</AppText></Pressable>)}</ScrollView></View> : null}
            <TextField label="Search foods" value={catalogQuery} onChangeText={setCatalogQuery} placeholder="e.g. banana, oats, chicken" />
            {catalogResults.map((food) => (
              <Pressable key={food.name} onPress={() => addCatalogFood(food)} style={styles.catalogRow}>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption">{food.name}</AppText>
                  <AppText variant="small" color={colors.muted}>{food.portion} · {food.grams} g</AppText>
                </View>
                <AppText variant="small" color={colors.secondary}>{Math.round(food.kcal100 * food.grams / 100)} kcal</AppText>
              </Pressable>
            ))}
            <TextField label="Food or meal name" value={foodName} onChangeText={setFoodName} placeholder="e.g. Oatmeal with banana" />
            <TextField label="Portion" value={portion} onChangeText={changePortionText} placeholder="e.g. 1 bowl / 250 g" />
            <TextField label="Weight (g)" value={grams} onChangeText={changeGramsText} keyboardType="decimal-pad" placeholder="e.g. 250" />
            <View style={styles.twoColumns}>
              <TextField label="Calories" value={calories} onChangeText={setCalories} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
              <TextField label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
            </View>
            <View style={styles.twoColumns}>
              <TextField label="Carbs (g)" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
              <TextField label="Fat (g)" value={fat} onChangeText={setFat} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
            </View>
            <TextField label="Fibre (g)" value={fibre} onChangeText={setFibre} keyboardType="decimal-pad" placeholder="0" />
            <TextField label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional" />
            <PrimaryButton label={editingFoodId ? 'Update food log' : 'Save to food log'} onPress={() => void saveFood()} tone="dark" />
            {editingFoodId ? <Pressable onPress={() => removeFood(editingFoodId)} style={styles.deleteRow}><AppText variant="caption" color={colors.danger}>Delete this entry</AppText></Pressable> : null}
          </KeyboardAwareScrollView>
        </View>
      </Modal>

      <Modal visible={form === 'exercise'} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => closeForm(exerciseDraftDirty, resetExerciseForm)}>
        <View style={styles.modalRoot}>
          <KeyboardAwareScrollView style={{ flex: 1 }} contentContainerStyle={[styles.modalContent, { paddingTop: 22 + insets.top }]} bottomOffset={28} keyboardShouldPersistTaps="handled">
            <ScreenHeader title={editingExerciseId ? 'Edit exercise' : 'Log exercise'} subtitle={formatDay(dateKey)} right={<Pressable onPress={() => closeForm(exerciseDraftDirty, resetExerciseForm)}><AppText variant="caption" color={colors.secondary}>Close</AppText></Pressable>} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.exerciseQuickPicks}>
              {exerciseCatalog.map((exercise) => <Pressable key={exercise.id} onPress={() => setExerciseName(exercise.name)} style={styles.exerciseQuickPick}><AppText variant="small" color={colors.secondary}>{exercise.name}</AppText></Pressable>)}
            </ScrollView>
            <TextField label="Exercise" value={exerciseName} onChangeText={setExerciseName} placeholder="e.g. Barbell squat, run" />
            <View style={styles.twoColumns}>
              <TextField label="Duration (min)" value={duration} onChangeText={setDuration} keyboardType="decimal-pad" placeholder="0" containerStyle={{ flex: 1 }} />
              <TextField label="Distance (km)" value={distance} onChangeText={setDistance} keyboardType="decimal-pad" placeholder="Optional" containerStyle={{ flex: 1 }} />
            </View>
            <View style={styles.twoColumns}>
              <TextField label="Sets" value={sets} onChangeText={setSets} keyboardType="decimal-pad" placeholder="Optional" containerStyle={{ flex: 1 }} />
              <TextField label="Reps" value={reps} onChangeText={setReps} keyboardType="decimal-pad" placeholder="Optional" containerStyle={{ flex: 1 }} />
            </View>
            <View style={styles.twoColumns}>
              <TextField label="Weight (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="Optional" containerStyle={{ flex: 1 }} />
              <TextField label="Intensity (auto)" value={`${previewMet.toFixed(1)} MET`} editable={false} containerStyle={{ flex: 1 }} />
            </View>
            <View style={styles.twoColumns}>
              <TextField
                label="Active calories (editable)"
                value={activeCaloriesInput}
                onChangeText={(value) => { setActiveCaloriesInput(value); setCaloriesTouched(true); }}
                keyboardType="decimal-pad"
                placeholder={previewCalories ? String(previewCalories) : 'Enter kcal'}
                containerStyle={{ flex: 1 }}
              />
              <Pressable onPress={() => setCaloriesTouched(false)} style={styles.recalcButton}>
                <AppText variant="caption" color={colors.secondary}>Use auto</AppText>
              </Pressable>
            </View>
            <TextField label="Notes" value={exerciseNotes} onChangeText={setExerciseNotes} placeholder="Optional" />
            <AppText variant="small" color={colors.muted} style={{ marginBottom: 14 }}>
              {metIntensity(previewMet)[0].toUpperCase() + metIntensity(previewMet).slice(1)} intensity from the exercise name (Compendium of Physical Activities).
              {!profile?.weightKg
                ? ' Add your weight in Profile to get active calories.'
                : previewCalories > 0
                  ? ` About ${previewCalories} active kcal for this duration at ${profile.weightKg} kg.`
                  : ' Enter a duration to see the calorie estimate.'}
            </AppText>
            <PrimaryButton label={editingExerciseId ? 'Update workout' : 'Save workout'} onPress={() => void saveExercise()} tone="dark" />
            {editingExerciseId ? <Pressable onPress={() => removeExercise(editingExerciseId)} style={styles.deleteRow}><AppText variant="caption" color={colors.danger}>Delete this workout</AppText></Pressable> : null}
          </KeyboardAwareScrollView>
        </View>
      </Modal>

      <Modal visible={!!pendingPhoto} transparent animationType="fade" onRequestClose={() => setPendingPhoto(null)}>
        <KeyboardAvoidingView behavior="padding" style={styles.contextBackdrop}>
          <Card style={styles.contextCard}>
            <AppText variant="title">Describe this meal</AppText>
            {pendingPhoto ? <Image source={{ uri: pendingPhoto.uri }} style={styles.contextPreview} /> : null}
            <TextField
              label="Context (optional)"
              value={photoNote}
              onChangeText={setPhotoNote}
              placeholder="e.g. half portion, cooked in olive oil"
              maxLength={PHOTO_NOTE_LIMIT}
              multiline
            />
            <AppText variant="small" color={colors.muted} style={{ marginBottom: 8 }}>
              Optional. Mention portions, hidden oil or sauce, or what you are sharing. Keep it short and specific, max {PHOTO_NOTE_LIMIT} characters.
            </AppText>
            <AppText variant="small" color={colors.muted} style={{ textAlign: 'right', marginBottom: 12 }}>{photoNote.length}/{PHOTO_NOTE_LIMIT}</AppText>
            <View style={styles.contextActions}>
              <PrimaryButton label="Cancel" tone="outline" onPress={() => setPendingPhoto(null)} style={{ flex: 1 }} />
              <PrimaryButton label="Estimate" tone="accent" onPress={() => void runEstimate()} style={{ flex: 1 }} />
            </View>
          </Card>
        </KeyboardAvoidingView>
      </Modal>

      <Modal visible={!!estimate} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setEstimate(null)}>
        <View style={styles.modalRoot}>
          <KeyboardAwareScrollView style={{ flex: 1 }} contentContainerStyle={[styles.modalContent, { paddingTop: 22 + insets.top }]} bottomOffset={28} keyboardShouldPersistTaps="handled">
            <ScreenHeader title="Review estimate" subtitle="Edit before adding it" right={<Pressable onPress={() => setEstimate(null)}><AppText variant="caption" color={colors.secondary}>Close</AppText></Pressable>} />
            {photoUri ? <Image source={{ uri: photoUri }} style={styles.photoPreview} /> : null}
            <MealTypePicker value={meal} onChange={setMeal} />
            <AppText variant="caption" color={colors.danger} style={{ marginBottom: 6 }}>Photo estimates can miss hidden ingredients and exact portions.</AppText>
            {estimate?.note ? <AppText variant="small" color={colors.secondary} style={{ marginBottom: 12 }}>{estimate.note}</AppText> : null}
            {estimate?.items.map((item, index) => (
              <Card key={`item-${index}`} style={{ marginBottom: 10 }}>
                <View style={styles.itemHeader}>
                  <AppText variant="caption">Item {index + 1}</AppText>
                  <Pressable onPress={() => removeEstimateItem(index)} hitSlop={10}><AppText variant="caption" color={colors.danger}>Remove</AppText></Pressable>
                </View>
                <TextField label="Name" value={item.name} onChangeText={(value) => updateEstimateItem(index, { name: value })} />
                <TextField label="Portion" value={item.portion} onChangeText={(value) => changeItemPortion(index, value)} />
                <TextField label="Weight (g)" value={item.grams} onChangeText={(value) => changeItemGrams(index, value)} keyboardType="decimal-pad" placeholder="Optional" />
                <View style={styles.twoColumns}>
                  <TextField label="Calories" value={item.calories} onChangeText={(value) => updateEstimateItem(index, { calories: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                  <TextField label="Protein (g)" value={item.protein} onChangeText={(value) => updateEstimateItem(index, { protein: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                </View>
                <View style={styles.twoColumns}>
                  <TextField label="Carbs (g)" value={item.carbs} onChangeText={(value) => updateEstimateItem(index, { carbs: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                  <TextField label="Fat (g)" value={item.fat} onChangeText={(value) => updateEstimateItem(index, { fat: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                </View>
                <TextField label="Fibre (g)" value={item.fibre} onChangeText={(value) => updateEstimateItem(index, { fibre: value })} keyboardType="decimal-pad" />
                {estimateOutputId ? <FeedbackRow outputId={estimateOutputId} scope="item" itemIndex={item.feedbackIndex} itemName={item.name} kind="photoFood" compact /> : null}
              </Card>
            ))}
            <TextField label="Foods" value={estimate?.name ?? ''} onChangeText={(value) => setEstimate((current) => current ? { ...current, name: value } : current)} />
            <TextField label="Portions" value={estimate?.portion ?? ''} onChangeText={(value) => setEstimate((current) => current ? { ...current, portion: value } : current)} multiline />
            <View style={styles.twoColumns}>
              <TextField label="Calories" value={estimate?.calories ?? ''} onChangeText={(value) => setEstimate((current) => current ? { ...current, calories: value } : current)} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
              <TextField label="Protein (g)" value={estimate?.protein ?? ''} onChangeText={(value) => setEstimate((current) => current ? { ...current, protein: value } : current)} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
            </View>
            <View style={styles.twoColumns}>
              <TextField label="Carbs (g)" value={estimate?.carbs ?? ''} onChangeText={(value) => setEstimate((current) => current ? { ...current, carbs: value } : current)} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
              <TextField label="Fat (g)" value={estimate?.fat ?? ''} onChangeText={(value) => setEstimate((current) => current ? { ...current, fat: value } : current)} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
            </View>
            <TextField label="Fibre (g)" value={estimate?.fibre ?? ''} onChangeText={(value) => setEstimate((current) => current ? { ...current, fibre: value } : current)} keyboardType="decimal-pad" />
            <PrimaryButton label="Confirm and add to log" onPress={() => estimate && void saveFood('photo', estimate, estimateOutputId)} tone="dark" />
            <AppText variant="small" color={colors.muted} style={{ textAlign: 'center', marginTop: 12 }}>The selected photo is not saved in your log.</AppText>
          </KeyboardAwareScrollView>
        </View>
      </Modal>


      <Modal visible={!!detailsOutput} transparent animationType="fade" onRequestClose={() => setDetailsOutput(null)}>
        <View style={styles.detailsBackdrop}>
          <Card style={styles.detailsCard}>
            <ScrollView>
              <AppText variant="title">AI details</AppText>
              {detailsOutput ? (
                <>
                  <AppText variant="small" color={colors.muted} style={{ marginTop: 8 }}>Model: {detailsOutput.model || 'unknown'} · prompt {detailsOutput.prompt_version || 'unknown'}</AppText>
                  <AppText variant="caption" color={colors.secondary} style={{ marginTop: 12 }}>Model output</AppText>
                  <AppText variant="small" selectable style={styles.detailsJson}>{JSON.stringify(JSON.parse(detailsOutput.raw_json || '{}'), null, 2)}</AppText>
                  <AppText variant="caption" color={colors.secondary} style={{ marginTop: 12 }}>Preset search</AppText>
                  <AppText variant="small" selectable style={styles.detailsJson}>{JSON.stringify(JSON.parse(detailsOutput.preset_json || '[]'), null, 2)}</AppText>
                  <AppText variant="caption" color={colors.secondary} style={{ marginTop: 12 }}>Final saved values</AppText>
                  <AppText variant="small" selectable style={styles.detailsJson}>{JSON.stringify(JSON.parse(detailsOutput.final_json || '{}'), null, 2)}</AppText>
                </>
              ) : null}
              <PrimaryButton label="Close" tone="outline" onPress={() => setDetailsOutput(null)} style={{ marginTop: 14 }} />
            </ScrollView>
          </Card>
        </View>
      </Modal>

      <Modal visible={pickerOpen} transparent animationType="fade" onRequestClose={() => setPickerOpen(false)}>
        <View style={styles.pickerBackdrop}>
          <Card style={styles.pickerCard}>
            <View style={styles.pickerMonthRow}>
              <Pressable onPress={() => shiftPickerMonth(-1)} style={styles.dateArrow}><AppText variant="title">&#8249;</AppText></Pressable>
              <AppText variant="title">{formatDay(pickerMonth, { month: 'long', year: 'numeric' })}</AppText>
              <Pressable onPress={() => shiftPickerMonth(1)} style={styles.dateArrow}><AppText variant="title">&#8250;</AppText></Pressable>
            </View>
            <View style={styles.pickerGrid}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((weekday, index) => (
                <View key={`${weekday}-${index}`} style={styles.pickerWeekday}><AppText variant="small" color={colors.muted}>{weekday}</AppText></View>
              ))}
              {pickerDays.map((day) => {
                const inMonth = day.slice(0, 7) === pickerMonth.slice(0, 7);
                const selected = day === dateKey;
                const isToday = day === localDateKey();
                return (
                  <Pressable
                    key={day}
                    onPress={() => { void changeDateTo(day); setPickerOpen(false); }}
                    style={[styles.pickerCell, isToday && !selected && styles.pickerCellToday, selected && styles.pickerCellActive]}>
                    <AppText variant="small" color={selected ? colors.surface : inMonth ? colors.ink : colors.muted}>{Number(day.slice(8))}</AppText>
                  </Pressable>
                );
              })}
            </View>
            <Pressable onPress={() => { void changeDateTo(localDateKey()); setPickerOpen(false); }} style={styles.deleteRow}>
              <AppText variant="caption" color={colors.secondary}>Jump to today</AppText>
            </Pressable>
          </Card>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  contextBackdrop: { flex: 1, backgroundColor: 'rgba(15,32,28,0.45)', justifyContent: 'center', padding: 20 },
  contextCard: { padding: 18 },
  contextPreview: { width: '100%', height: 160, borderRadius: 16, marginTop: 10, marginBottom: 12 },
  contextActions: { flexDirection: 'row', gap: 9 },
  pickerBackdrop: { flex: 1, backgroundColor: 'rgba(15,32,28,0.45)', justifyContent: 'center', padding: 20 },
  pickerCard: { padding: 16 },
  recalcButton: { minHeight: 44, paddingHorizontal: 14, borderRadius: 13, backgroundColor: colors.calendar, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end' },
  deleteRow: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  pickerMonthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  pickerGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 },
  pickerCell: { width: '14.28%', minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pickerCellActive: { backgroundColor: colors.ink, borderRadius: 12 },
  pickerCellToday: { borderWidth: 1, borderColor: colors.line, borderRadius: 12 },
  pickerWeekday: { width: '14.28%', minHeight: 28, alignItems: 'center', justifyContent: 'center' },
  dateNav: { height: 46, marginBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  dateArrow: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  actionButtons: { flexDirection: 'row', gap: 9, marginBottom: 24 },
  photoPrivacy: { marginTop: -14, marginBottom: 19, lineHeight: 18 },
  entryCard: { marginBottom: 10, paddingVertical: 16 },
  entryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  entryTitle: { flex: 1, minWidth: 0 },
  entryCalories: { flexShrink: 0 },
  hint: { textAlign: 'center', marginTop: 7, marginBottom: 18 },
  aiDetailsLink: { marginTop: 9, minHeight: 30, justifyContent: 'center' },
  detailsBackdrop: { flex: 1, backgroundColor: 'rgba(15,32,28,0.45)', justifyContent: 'center', padding: 18 },
  detailsCard: { maxHeight: '85%', padding: 16 },
  detailsJson: { fontFamily: 'monospace', fontSize: 11, lineHeight: 16, backgroundColor: '#F1F5F0', borderRadius: 10, padding: 10, marginTop: 5 },
  modalRoot: { flex: 1, backgroundColor: colors.ground },
  modalContent: { paddingHorizontal: spacing.screen, paddingTop: 22, paddingBottom: 40 },
  twoColumns: { flexDirection: 'row', gap: 12 },
  mealPicker: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  mealOption: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 13, backgroundColor: '#E7EDE7' },
  mealOptionActive: { backgroundColor: colors.accent },
  photoPreview: { width: '100%', height: 210, borderRadius: radius.card, marginBottom: 18, backgroundColor: colors.calendar },
  exerciseQuickPicks: { gap: 8, paddingBottom: 12 },
  exerciseQuickPick: { paddingHorizontal: 13, paddingVertical: 10, borderRadius: 13, backgroundColor: colors.calendar },
  catalogRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  suggestionWrap: { marginBottom: 12 },
  busyBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.calendar, borderRadius: 14, paddingHorizontal: 14, minHeight: 44, marginBottom: 12 },
  busyOverlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(241,245,240,0.88)', alignItems: 'center', justifyContent: 'center' },
});
