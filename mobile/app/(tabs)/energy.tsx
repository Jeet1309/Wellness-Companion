import { Link, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Card, EmptyState, Page, ScreenHeader, SectionTitle } from '@/src/ui';
import { formatDay, localDateKey, shiftDateKey } from '@/src/date';
import { calculateBmi, calculateBmr, energyBalance, restingEnergyForDate, sumActiveCalories, sumNutrition } from '@/src/metrics';
import { colors, radius } from '@/src/theme';
import { getEnergyHistory, getProfile, listExerciseForDate, listFoodForDate } from '@/src/repository';
import type { ExerciseEntry, FoodEntry, Profile } from '@/src/types';

function EnergyMetric({ label, value, detail, accent }: { label: string; value: string; detail: string; accent: string }) {
  return (
    <View style={styles.metric}>
      <View style={[styles.metricDot, { backgroundColor: accent }]} />
      <AppText variant="small" color="#D5E2D9">{label}</AppText>
      <AppText variant="title" color={colors.surface} style={{ marginTop: 4 }}>{value}</AppText>
      <AppText variant="small" color="#BED0C5" style={{ marginTop: 2 }}>{detail}</AppText>
    </View>
  );
}

export default function EnergyScreen() {
  const db = useSQLiteContext();
  const [dateKey, setDateKey] = useState(() => localDateKey());
  const dateRef = useRef(dateKey);
  dateRef.current = dateKey;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [foods, setFoods] = useState<FoodEntry[]>([]);
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [history, setHistory] = useState<Array<{ date_key: string; calories_in: number; active_calories: number }>>([]);
  const [loading, setLoading] = useState(true);
  const totals = sumNutrition(foods);
  const activeCalories = sumActiveCalories(exercises);
  const bmr = profile ? calculateBmr(profile) : null;
  const restingCalories = bmr === null ? null : restingEnergyForDate(bmr, dateKey);
  const caloriesOut = restingCalories === null ? null : Math.round(restingCalories + activeCalories);
  const net = caloriesOut === null ? null : Math.round(energyBalance(totals.calories, caloriesOut));
  const bmi = profile ? calculateBmi(profile) : null;

  const load = useCallback(async (selectedDate: string) => {
    setLoading(true);
    const [nextProfile, nextFoods, nextExercises, nextHistory] = await Promise.all([
      getProfile(db),
      listFoodForDate(db, selectedDate),
      listExerciseForDate(db, selectedDate),
      getEnergyHistory(db, shiftDateKey(selectedDate, -6), selectedDate),
    ]);
    setProfile(nextProfile);
    setFoods(nextFoods);
    setExercises(nextExercises);
    setHistory(nextHistory);
    setLoading(false);
  }, [db]);

  useFocusEffect(useCallback(() => {
    void load(dateRef.current);
  }, [load]));

  const changeDate = async (delta: number) => {
    const next = shiftDateKey(dateKey, delta);
    setDateKey(next);
    await load(next);
  };

  const dayOutput = (dayKey: string, active: number) => active + (bmr === null ? 0 : restingEnergyForDate(bmr, dayKey));
  const maxCalories = Math.max(500, ...history.flatMap((day) => [day.calories_in, dayOutput(day.date_key, day.active_calories)]));

  return (
    <Page header={<ScreenHeader title="Energy" />}>
      <View style={styles.datePicker}>
        <Pressable onPress={() => void changeDate(-1)} style={styles.dateArrow}><AppText variant="title">&#8249;</AppText></Pressable>
        <AppText variant="caption">{formatDay(dateKey, { weekday: 'short', month: 'short', day: 'numeric' })}</AppText>
        <Pressable onPress={() => void changeDate(1)} style={styles.dateArrow}><AppText variant="title">&#8250;</AppText></Pressable>
      </View>

      <Card style={styles.energyCard}>
        <View style={styles.cardHeading}><AppText variant="caption" color="#C1D3C9">DAILY ENERGY</AppText><AppText variant="small" color="#C1D3C9">Estimate</AppText></View>
        <View style={styles.metricsRow}>
          <EnergyMetric label="In" value={`${Math.round(totals.calories).toLocaleString()} kcal`} detail="Food log" accent={colors.accent} />
          <View style={styles.verticalRule} />
          <EnergyMetric label="Out" value={caloriesOut === null ? `${activeCalories.toLocaleString()} kcal` : `${caloriesOut.toLocaleString()} kcal`} detail={caloriesOut === null ? 'Activity only' : 'Resting + activity'} accent={colors.food} />
        </View>
        <View style={styles.balanceRow}>
          <AppText variant="small" color="#C1D3C9">{net === null ? 'Net balance unavailable until resting energy is set' : `Net: ${net > 0 ? '+' : ''}${net.toLocaleString()} kcal`}</AppText>
          {net !== null ? <AppText variant="caption" color={net <= 0 ? colors.accent : '#F4B4A3'}>{net <= 0 ? 'Below output' : 'Above output'}</AppText> : null}
        </View>
      </Card>

      <View style={styles.section}>
        <SectionTitle title="Out breakdown" />
        <View style={styles.breakdown}>
          <View style={styles.breakdownRow}><View style={[styles.breakdownDot, { backgroundColor: colors.secondary }]} /><View style={styles.breakdownCopy}><AppText variant="caption">Resting energy (BMR)</AppText><AppText variant="small" color={colors.muted}>{bmr === null ? 'Optional profile input needed' : dateKey === localDateKey() ? 'Estimated so far today' : 'Full-day formula estimate'}</AppText></View><AppText variant="caption">{restingCalories === null ? '--' : `${Math.round(restingCalories).toLocaleString()} kcal`}</AppText></View>
          <View style={styles.hairline} />
          <View style={styles.breakdownRow}><View style={[styles.breakdownDot, { backgroundColor: colors.food }]} /><View style={styles.breakdownCopy}><AppText variant="caption">Activity burn</AppText><AppText variant="small" color={colors.muted}>From today's exercise records</AppText></View><AppText variant="caption">{activeCalories.toLocaleString()} kcal</AppText></View>
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Last 7 days" action={<AppText variant="small" color={colors.muted}>In / Out</AppText>} />
        {history.length === 0 ? <EmptyState title="Your trend starts here" detail="Log meals and exercise to see a day-by-day comparison." /> : (
          <Card style={styles.chartCard}>
            {Array.from({ length: 7 }, (_, index) => {
              const key = shiftDateKey(dateKey, index - 6);
              const data = history.find((item) => item.date_key === key);
              const intake = data?.calories_in ?? 0;
              const output = data ? dayOutput(key, data.active_calories) : 0;
              return (
                <View key={key} style={styles.chartColumn}>
                  <View style={styles.barPair}>
                    <View style={styles.barTrack}><View style={[styles.bar, styles.barIn, { height: `${Math.max(3, intake / maxCalories * 100)}%` }]} /></View>
                    <View style={styles.barTrack}><View style={[styles.bar, styles.barOut, { height: `${Math.max(3, output / maxCalories * 100)}%` }]} /></View>
                  </View>
                  <AppText variant="small" color={colors.muted}>{formatDay(key, { weekday: 'short' })}</AppText>
                </View>
              );
            })}
            <View style={styles.legend}><View style={[styles.legendDot, { backgroundColor: colors.ink }]} /><AppText variant="small" color={colors.muted}>In</AppText><View style={[styles.legendDot, { backgroundColor: colors.food }]} /><AppText variant="small" color={colors.muted}>Out estimate</AppText></View>
          </Card>
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle title="Body metrics" action={<Link href="/profile" asChild><Pressable><AppText variant="caption" color={colors.secondary}>Edit profile</AppText></Pressable></Link>} />
        <Card style={styles.bodyCard}>
          {bmi === null ? (
            <View><AppText variant="caption">Add height and weight to see BMI</AppText><AppText variant="small" color={colors.muted} style={{ marginTop: 5 }}>This estimate is not a diagnosis.</AppText></View>
          ) : (
            <View style={styles.bmiRow}><View><AppText variant="small" color={colors.muted}>BMI estimate</AppText><AppText variant="display" style={{ marginTop: 3 }}>{bmi.toFixed(1)}</AppText></View><View style={styles.bmiNote}><AppText variant="caption">Screening metric</AppText><AppText variant="small" color={colors.muted} style={{ marginTop: 4 }}>Not a diagnosis or a complete picture of health.</AppText></View></View>
          )}
        </Card>
      </View>
      {loading ? <AppText variant="small" color={colors.muted} style={{ marginTop: 16 }}>Updating energy estimates...</AppText> : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  datePicker: { height: 46, marginBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  dateArrow: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  energyCard: { backgroundColor: colors.ink, padding: 20 },
  cardHeading: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  metricsRow: { flexDirection: 'row', alignItems: 'center' },
  metric: { flex: 1, minWidth: 0 },
  metricDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 8 },
  verticalRule: { width: 1, height: 94, backgroundColor: 'rgba(255,255,255,0.18)', marginHorizontal: 16 },
  balanceRow: { marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.17)', flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  section: { marginTop: 25 },
  breakdown: { backgroundColor: colors.surface, borderRadius: radius.card, padding: 18, borderWidth: 1, borderColor: colors.line },
  breakdownRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  breakdownDot: { width: 10, height: 10, borderRadius: 5 },
  breakdownCopy: { flex: 1 },
  hairline: { height: 1, backgroundColor: colors.line, marginVertical: 14 },
  chartCard: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 200, paddingHorizontal: 14, paddingTop: 16, paddingBottom: 46 },
  chartColumn: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  barPair: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 96, marginBottom: 6 },
  barTrack: { width: 8, height: 96, justifyContent: 'flex-end', backgroundColor: '#EDF1ED', borderRadius: 5, overflow: 'hidden' },
  bar: { width: '100%', borderRadius: 5 },
  barIn: { backgroundColor: colors.ink },
  barOut: { backgroundColor: colors.food },
  legend: { position: 'absolute', left: 18, right: 18, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 8, height: 8, borderRadius: 4, marginLeft: 10 },
  bodyCard: { paddingVertical: 18 },
  bmiRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 18 },
  bmiNote: { maxWidth: 180 },
});
