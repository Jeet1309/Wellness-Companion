import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Switch, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { AppText, Card, Page, PrimaryButton, ScreenHeader, SectionTitle, TextField } from '@/src/ui';
import { colors, spacing } from '@/src/theme';
import { deleteExerciseCatalogItem, deleteFoodPreset, listExerciseCatalog, listFoodPresets, updateExerciseCatalog, upsertExercisePreset, upsertFoodPreset, type FoodPreset } from '@/src/repository';
import { DEFAULT_SETTINGS, loadAppSettings, saveAppSettings, type AppSettings } from '@/src/settings';
import { setAiSettings, setApiBaseUrl } from '@/src/api';
import { parseDecimal, parsePositive } from '@/src/validation';
import { exportFeedbackPack } from '@/src/feedbackExport';
import { feedbackExportStatus } from '@/src/feedback';

type ExercisePreset = { id: string; name: string; met: number; custom: number; keywords: string };

type FoodDraft = {
  id: string;
  name: string;
  kcal100: string;
  protein100: string;
  carbs100: string;
  fat100: string;
  fibre100: string;
  grams: string;
  portion: string;
  keywords: string;
  isNew: boolean;
};

type ExerciseDraft = { id: string; name: string; met: string; keywords: string; isNew: boolean };

export default function SettingsScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [foods, setFoods] = useState<FoodPreset[]>([]);
  const [exercises, setExercises] = useState<ExercisePreset[]>([]);
  const [foodDraft, setFoodDraft] = useState<FoodDraft | null>(null);
  const [exerciseDraft, setExerciseDraft] = useState<ExerciseDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [feedbackDue, setFeedbackDue] = useState<{ due: boolean; lastExportAt: string | null }>({ due: false, lastExportAt: null });

  const load = useCallback(async () => {
    const [nextSettings, nextFoods, nextExercises, nextFeedback] = await Promise.all([
      loadAppSettings(db),
      listFoodPresets(db),
      listExerciseCatalog(db),
      feedbackExportStatus(db).catch(() => ({ due: false, lastExportAt: null, firstOutputAt: null })),
    ]);
    setSettings(nextSettings);
    setFoods(nextFoods);
    setExercises(nextExercises);
    setFeedbackDue({ due: nextFeedback.due, lastExportAt: nextFeedback.lastExportAt });
  }, [db]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const saveAi = async () => {
    setSaving(true);
    try {
      await saveAppSettings(db, settings);
      setApiBaseUrl(settings.baseUrl || null);
      setAiSettings(settings);
      Alert.alert('Settings saved', 'AI lanes apply to the next chat or photo request.');
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  const exportFeedback = async () => {
    setExporting(true);
    try {
      const result = await exportFeedbackPack(db);
      const next = await feedbackExportStatus(db);
      setFeedbackDue({ due: next.due, lastExportAt: next.lastExportAt });
      Alert.alert('Feedback pack ready', `${result.selected} responses: ${result.bad} bad, ${result.good} good, ${result.inferred} inferred good.`);
    } catch (error) {
      Alert.alert('Export failed', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setExporting(false);
    }
  };

  const openFood = (food?: FoodPreset) => {
    setFoodDraft(food ? {
      id: food.id,
      name: food.name,
      kcal100: String(food.kcal100),
      protein100: String(food.protein100),
      carbs100: String(food.carbs100),
      fat100: String(food.fat100),
      fibre100: String(food.fibre100),
      grams: String(food.grams),
      portion: food.portion,
      keywords: food.keywords ?? '',
      isNew: false,
    } : {
      id: `food-${Date.now()}`,
      name: '',
      kcal100: '',
      protein100: '',
      carbs100: '',
      fat100: '',
      fibre100: '',
      grams: '100',
      portion: '100 g',
      keywords: '',
      isNew: true,
    });
  };

  const saveFood = async () => {
    if (!foodDraft) return;
    if (!foodDraft.name.trim()) {
      Alert.alert('Name needed', 'Give this food a name.');
      return;
    }
    const grams = parsePositive(foodDraft.grams) ?? 100;
    await upsertFoodPreset(db, {
      id: foodDraft.id,
      name: foodDraft.name,
      kcal100: parseDecimal(foodDraft.kcal100) ?? 0,
      protein100: parseDecimal(foodDraft.protein100) ?? 0,
      carbs100: parseDecimal(foodDraft.carbs100) ?? 0,
      fat100: parseDecimal(foodDraft.fat100) ?? 0,
      fibre100: parseDecimal(foodDraft.fibre100) ?? 0,
      grams,
      portion: foodDraft.portion.trim() || `${grams} g`,
      keywords: foodDraft.keywords.trim(),
    });
    setFoodDraft(null);
    await load();
  };

  const removeFood = (food: FoodPreset) => Alert.alert('Delete food preset?', `"${food.name}" will be removed from search.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await deleteFoodPreset(db, food.id); await load(); } },
  ]);

  const openExercise = (exercise?: ExercisePreset) => {
    setExerciseDraft(exercise
      ? { id: exercise.id, name: exercise.name, met: String(exercise.met), keywords: exercise.keywords ?? '', isNew: false }
      : { id: `exercise-${Date.now()}`, name: '', met: '3.5', keywords: '', isNew: true });
  };

  const saveExercise = async () => {
    if (!exerciseDraft) return;
    const met = parsePositive(exerciseDraft.met);
    if (!exerciseDraft.name.trim() || met === null) {
      Alert.alert('Check the exercise', 'Enter a name and a MET value above 0.');
      return;
    }
    if (exerciseDraft.isNew) {
      await upsertExercisePreset(db, { id: exerciseDraft.id, name: exerciseDraft.name, met, keywords: exerciseDraft.keywords });
    } else {
      await updateExerciseCatalog(db, exerciseDraft.id, exerciseDraft.name, met, exerciseDraft.keywords);
    }
    setExerciseDraft(null);
    await load();
  };

  const removeExercise = (exercise: ExercisePreset) => Alert.alert('Delete exercise preset?', `"${exercise.name}" will be removed from the quick picks.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: async () => { await deleteExerciseCatalogItem(db, exercise.id); await load(); } },
  ]);

  const lane = (name: 'text' | 'vision') => ({
    endpoint: settings[name].endpoint,
    model: settings[name].model,
    apiKey: settings[name].apiKey,
    set: (patch: Partial<AppSettings['text']>) => setSettings((current) => ({ ...current, [name]: { ...current[name], ...patch } })),
  });

  return (
    <Page header={<ScreenHeader title="Settings" right={<Pressable onPress={() => router.back()}><AppText variant="caption" color={colors.secondary}>Done</AppText></Pressable>} />}>
      <View style={styles.section}>
        <SectionTitle title="AI service" />
        <AppText variant="small" color={colors.muted} style={{ marginBottom: 12 }}>
          {settings.directMode
            ? 'Calls OpenCode directly from this device. No server needed; the key stays on this device.'
            : 'Calls your proxy server, which holds the OpenCode key. Leave endpoint and key blank to use the server defaults.'}
        </AppText>
        <View style={styles.switchRow}>
          <View style={styles.rowCopy}>
            <AppText variant="caption">Direct to OpenCode</AppText>
            <AppText variant="small" color={colors.muted}>No proxy server; the app calls the AI endpoint itself.</AppText>
          </View>
          <Switch value={settings.directMode} onValueChange={(value) => setSettings((current) => ({ ...current, directMode: value }))} />
        </View>
        {settings.directMode ? null : (
          <TextField label="Proxy URL (optional)" value={settings.baseUrl} onChangeText={(value) => setSettings((current) => ({ ...current, baseUrl: value }))} placeholder="http://10.0.2.2:4242" />
        )}
        {(['text', 'vision'] as const).map((name) => {
          const current = lane(name);
          return (
            <Card key={name} style={styles.laneCard}>
              <AppText variant="caption">{name === 'text' ? 'Chat (text)' : 'Photo (vision)'}</AppText>
              <TextField label="Endpoint" value={current.endpoint} onChangeText={(value) => current.set({ endpoint: value })} placeholder="https://opencode.ai/inference/go/openai/v1/chat/completions" />
              <TextField label="Model" value={current.model} onChangeText={(value) => current.set({ model: value })} placeholder={settings.directMode ? 'e.g. beam-free (or default chain)' : 'e.g. beam-free'} />
              <TextField label="API key" value={current.apiKey} onChangeText={(value) => current.set({ apiKey: value })} placeholder={settings.directMode ? 'OpenCode API key (vision falls back to chat key)' : 'Leave blank for the server key'} secureTextEntry />
            </Card>
          );
        })}
        <TextField label="Chat retention (days)" value={String(settings.retentionDays)} onChangeText={(value) => setSettings((current) => ({ ...current, retentionDays: Number(parseDecimal(value) ?? 0) }))} keyboardType="number-pad" />
        <PrimaryButton label={saving ? 'Saving...' : 'Save AI settings'} onPress={() => void saveAi()} disabled={saving} tone="dark" />
      </View>

      <View style={styles.section}>
        <SectionTitle title="AI feedback" />
        <AppText variant="small" color={colors.muted} style={{ marginBottom: 10 }}>
          Weekly review: exports all bad ratings and a sample of good ones, plus 512 px photos for photo estimates.
          {feedbackDue.due ? ' A review is due now.' : feedbackDue.lastExportAt ? ` Last export: ${feedbackDue.lastExportAt.slice(0, 10)}.` : ''}
        </AppText>
        <PrimaryButton label={exporting ? 'Preparing export...' : 'Export feedback pack'} onPress={() => void exportFeedback()} disabled={exporting} tone="outline" />
      </View>

      <View style={styles.section}>
        <SectionTitle title="Food presets" action={<Pressable onPress={() => openFood()}><AppText variant="caption" color={colors.secondary}>+ Add</AppText></Pressable>} />
        <AppText variant="small" color={colors.muted} style={{ marginBottom: 8 }}>Search in Journal uses this list. Values are per 100 g.</AppText>
        {foods.map((food) => (
          <View key={food.id} style={styles.row}>
            <View style={styles.rowCopy}>
              <AppText variant="caption">{food.name}</AppText>
              <AppText variant="small" color={colors.muted}>{Math.round(food.kcal100)} kcal · {food.portion} · {food.grams} g</AppText>
            </View>
            <Pressable onPress={() => openFood(food)} hitSlop={8}><AppText variant="caption" color={colors.secondary}>Edit</AppText></Pressable>
            <Pressable onPress={() => removeFood(food)} hitSlop={8}><AppText variant="caption" color={colors.danger}>Delete</AppText></Pressable>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <SectionTitle title="Exercise presets" action={<Pressable onPress={() => openExercise()}><AppText variant="caption" color={colors.secondary}>+ Add</AppText></Pressable>} />
        <AppText variant="small" color={colors.muted} style={{ marginBottom: 8 }}>Quick picks and MET values used when the name matches.</AppText>
        {exercises.map((exercise) => (
          <View key={exercise.id} style={styles.row}>
            <View style={styles.rowCopy}>
              <AppText variant="caption">{exercise.name}</AppText>
              <AppText variant="small" color={colors.muted}>{exercise.met} MET</AppText>
            </View>
            <Pressable onPress={() => openExercise(exercise)} hitSlop={8}><AppText variant="caption" color={colors.secondary}>Edit</AppText></Pressable>
            <Pressable onPress={() => removeExercise(exercise)} hitSlop={8}><AppText variant="caption" color={colors.danger}>Delete</AppText></Pressable>
          </View>
        ))}
      </View>

      <Modal visible={!!foodDraft} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setFoodDraft(null)}>
        <View style={styles.modalRoot}>
          <KeyboardAwareScrollView style={{ flex: 1 }} contentContainerStyle={styles.modalContent} bottomOffset={28} keyboardShouldPersistTaps="handled">
            <ScreenHeader title={foodDraft?.isNew ? 'Add food' : 'Edit food'} right={<Pressable onPress={() => setFoodDraft(null)}><AppText variant="caption" color={colors.secondary}>Close</AppText></Pressable>} />
            {foodDraft ? (
              <>
                <TextField label="Name" value={foodDraft.name} onChangeText={(value) => setFoodDraft({ ...foodDraft, name: value })} />
                <TextField label="Keywords / aliases" value={foodDraft.keywords} onChangeText={(value) => setFoodDraft({ ...foodDraft, keywords: value })} placeholder="Comma separated, e.g. dal makhani, daal" />
                <View style={styles.twoColumns}>
                  <TextField label="Calories /100 g" value={foodDraft.kcal100} onChangeText={(value) => setFoodDraft({ ...foodDraft, kcal100: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                  <TextField label="Protein /100 g" value={foodDraft.protein100} onChangeText={(value) => setFoodDraft({ ...foodDraft, protein100: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                </View>
                <View style={styles.twoColumns}>
                  <TextField label="Carbs /100 g" value={foodDraft.carbs100} onChangeText={(value) => setFoodDraft({ ...foodDraft, carbs100: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                  <TextField label="Fat /100 g" value={foodDraft.fat100} onChangeText={(value) => setFoodDraft({ ...foodDraft, fat100: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                </View>
                <View style={styles.twoColumns}>
                  <TextField label="Fibre /100 g" value={foodDraft.fibre100} onChangeText={(value) => setFoodDraft({ ...foodDraft, fibre100: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                  <TextField label="Portion weight (g)" value={foodDraft.grams} onChangeText={(value) => setFoodDraft({ ...foodDraft, grams: value })} keyboardType="decimal-pad" containerStyle={{ flex: 1 }} />
                </View>
                <TextField label="Portion label" value={foodDraft.portion} onChangeText={(value) => setFoodDraft({ ...foodDraft, portion: value })} placeholder="e.g. 1 cup" />
                <PrimaryButton label={foodDraft.isNew ? 'Add food' : 'Save food'} onPress={() => void saveFood()} tone="dark" />
              </>
            ) : null}
          </KeyboardAwareScrollView>
        </View>
      </Modal>

      <Modal visible={!!exerciseDraft} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setExerciseDraft(null)}>
        <View style={styles.modalRoot}>
          <KeyboardAwareScrollView style={{ flex: 1 }} contentContainerStyle={styles.modalContent} bottomOffset={28} keyboardShouldPersistTaps="handled">
            <ScreenHeader title={exerciseDraft?.isNew ? 'Add exercise' : 'Edit exercise'} right={<Pressable onPress={() => setExerciseDraft(null)}><AppText variant="caption" color={colors.secondary}>Close</AppText></Pressable>} />
            {exerciseDraft ? (
              <>
                <TextField label="Name" value={exerciseDraft.name} onChangeText={(value) => setExerciseDraft({ ...exerciseDraft, name: value })} />
                <TextField label="Keywords / aliases" value={exerciseDraft.keywords} onChangeText={(value) => setExerciseDraft({ ...exerciseDraft, keywords: value })} placeholder="Comma separated, e.g. jogging, run" />
                <TextField label="MET value" value={exerciseDraft.met} onChangeText={(value) => setExerciseDraft({ ...exerciseDraft, met: value })} keyboardType="decimal-pad" placeholder="e.g. 3.5" />
                <PrimaryButton label={exerciseDraft.isNew ? 'Add exercise' : 'Save exercise'} onPress={() => void saveExercise()} tone="dark" />
              </>
            ) : null}
          </KeyboardAwareScrollView>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 28 },
  laneCard: { marginTop: 8, marginBottom: 8 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  rowCopy: { flex: 1 },
  twoColumns: { flexDirection: 'row', gap: 12 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  modalRoot: { flex: 1, backgroundColor: colors.ground },
  modalContent: { paddingHorizontal: spacing.screen, paddingTop: 48, paddingBottom: 40 },
});
