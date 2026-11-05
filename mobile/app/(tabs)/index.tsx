import { Link, useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { AppText, Card, Page, PrimaryButton, ScreenHeader, SectionTitle } from '@/src/ui';
import { formatDay, localDateKey } from '@/src/date';
import { useLocalDay } from '@/src/useLocalDay';
import { parseClockTime } from '@/src/validation';
import { colors, radius, spacing } from '@/src/theme';
import { listEventsForDate, listExerciseForDate, listFoodForDate, getProfile } from '@/src/repository';
import { sumActiveCalories, sumNutrition } from '@/src/metrics';
import type { CalendarEvent, ExerciseEntry, FoodEntry, Profile } from '@/src/types';

function CalorieArc({ consumed, target }: { consumed: number; target: number | null }) {
  const size = 144;
  const stroke = 11;
  const center = size / 2;
  const radiusValue = center - stroke / 2;
  const circumference = 2 * Math.PI * radiusValue;
  const progress = target && target > 0 ? Math.min(1, consumed / target) : 0;
  const percentage = Math.round(progress * 100);

  return (
    <View style={styles.arcWrap}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <Circle cx={center} cy={center} r={radiusValue} stroke="#49665E" strokeWidth={stroke} fill="none" />
        <Circle
          cx={center}
          cy={center}
          r={radiusValue}
          stroke={colors.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - progress)}
          rotation={-90}
          origin={`${center}, ${center}`}
          fill="none"
        />
      </Svg>
      <View style={styles.arcCenter}>
        <AppText variant="title" color={colors.accent}>{target ? `${percentage}%` : '--'}</AppText>
        <AppText variant="small" color="#D6E2D9">{target ? 'daily goal' : 'set target'}</AppText>
      </View>
    </View>
  );
}

function NutrientRail({ label, value, target, color }: { label: string; value: number; target: number | null; color: string }) {
  const progress = target && target > 0 ? Math.min(1, value / target) : 0;
  return (
    <View style={styles.railRow}>
      <AppText variant="small" color={colors.secondary} style={styles.railLabel}>{label}</AppText>
      <View style={styles.railTrack}><View style={[styles.railFill, { width: `${progress * 100}%`, backgroundColor: color }]} /></View>
      <AppText variant="caption" style={styles.railValue}>{target ? `${Math.round(value)} / ${target} g` : `${Math.round(value)} g`}</AppText>
    </View>
  );
}

export default function TodayScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const today = useLocalDay();
  const [dateKey, setDateKey] = useState(() => localDateKey());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [foods, setFoods] = useState<FoodEntry[]>([]);
  const [exercises, setExercises] = useState<ExerciseEntry[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const totals = sumNutrition(foods);
  const activeCalories = sumActiveCalories(exercises);
  const target = profile?.calorieTarget ?? null;
  const remaining = target === null ? null : Math.max(0, target - totals.calories);

  useFocusEffect(useCallback(() => {
    let active = true;
    setDateKey(today);
    setLoading(true);
    Promise.all([
      getProfile(db),
      listFoodForDate(db, today),
      listExerciseForDate(db, today),
      listEventsForDate(db, today),
    ]).then(([nextProfile, nextFoods, nextExercises, nextEvents]) => {
      if (!active) return;
      setProfile(nextProfile);
      setFoods(nextFoods);
      setExercises(nextExercises);
      setEvents(nextEvents);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [db, today]));

  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  const firstEvent = events.find((event) => {
    const end = parseClockTime(event.end_time);
    return end !== null && end > nowMinutes;
  });

  return (
    <Page
      header={<ScreenHeader
        title="Your day"
        subtitle={formatDay(dateKey)}
        right={<View style={styles.headerActions}>
          <Link href="/settings" asChild><Pressable accessibilityLabel="Settings" style={styles.iconButton}><SymbolView name={{ ios: "gearshape.fill", android: "settings", web: "settings" }} tintColor={colors.ink} size={20} /></Pressable></Link>
          <Link href="/profile" asChild><Pressable style={styles.profileButton}><AppText variant="caption" color={colors.ink}>Profile</AppText></Pressable></Link>
        </View>}
      />}>

      <View style={styles.energyHero}>
        <CalorieArc consumed={totals.calories} target={target} />
        <View style={styles.energyCopy}>
          <AppText variant="caption" color="#C1D3C9">CALORIES IN</AppText>
          <AppText variant="display" color={colors.surface} style={styles.heroNumber}>{Math.round(totals.calories).toLocaleString()}</AppText>
          <AppText color="#C1D3C9">{target === null ? 'Daily target not set' : `of ${target.toLocaleString()} kcal`}</AppText>
          {target === null ? <Link href="/profile" asChild><Pressable style={styles.remainingBadge}><View style={styles.accentDot} /><AppText variant="small" color={colors.surface}>Set a daily target</AppText></Pressable></Link> : <View style={styles.remainingBadge}><View style={styles.accentDot} /><AppText variant="small" color={colors.surface}>{remaining?.toLocaleString()} kcal remaining</AppText></View>}
        </View>
      </View>

      <View style={styles.actionRow}>
        <PrimaryButton label="Add food" onPress={() => router.push({ pathname: '/(tabs)/log', params: { action: 'food', t: String(Date.now()) } })} tone="dark" style={styles.actionButton} />
        <PrimaryButton label="Scan meal" onPress={() => router.push({ pathname: '/(tabs)/log', params: { action: 'scan', t: String(Date.now()) } })} tone="accent" style={styles.actionButton} />
        <PrimaryButton label="Log exercise" onPress={() => router.push({ pathname: '/(tabs)/log', params: { action: 'exercise', t: String(Date.now()) } })} tone="outline" style={styles.actionButton} />
      </View>

      <View style={styles.section}>
        <SectionTitle title="Nutrition" action={<AppText variant="caption" color={colors.secondary}>Today</AppText>} />
        <View style={styles.rails}>
          <NutrientRail label="Protein" value={totals.protein} target={profile?.proteinTarget ?? null} color="#739D80" />
          <NutrientRail label="Carbs" value={totals.carbs} target={profile?.carbsTarget ?? null} color={colors.food} />
          <NutrientRail label="Fat" value={totals.fat} target={profile?.fatTarget ?? null} color="#9DB7AE" />
          <NutrientRail label="Fibre" value={totals.fibre} target={profile?.fibreTarget ?? null} color="#A8BD62" />
        </View>
      </View>

      <View style={styles.section}>
        <SectionTitle title="Coming up" action={<Pressable onPress={() => router.navigate('/(tabs)/calendar')}><AppText variant="caption" color={colors.secondary}>Calendar</AppText></Pressable>} />
        {firstEvent ? (
          <Card style={styles.eventCard}>
            <View style={styles.eventMark}><AppText variant="title">{firstEvent.title.slice(0, 1).toUpperCase()}</AppText></View>
            <View style={styles.eventCopy}>
              <AppText variant="caption" color={colors.muted}>{firstEvent.start_time} - {firstEvent.end_time}</AppText>
              <AppText variant="caption" style={{ marginTop: 3 }}>{firstEvent.title}</AppText>
              <AppText variant="small" color={colors.secondary}>{firstEvent.location || 'No location set'}</AppText>
            </View>
            <AppText variant="title" color={colors.muted}>&#8250;</AppText>
          </Card>
        ) : (
          <Card style={styles.eventCard}>
            <View style={styles.eventMark}><AppText variant="title">+</AppText></View>
            <View style={styles.eventCopy}><AppText variant="caption">No events today</AppText><AppText variant="small" color={colors.muted}>Add a class or plan to your calendar</AppText></View>
          </Card>
        )}
      </View>

      <Pressable onPress={() => router.navigate('/(tabs)/energy')} style={styles.burnLink}>
        <View><AppText variant="caption">Calories out</AppText><AppText variant="small" color={colors.muted}>{activeCalories} active kcal estimated</AppText></View>
        <AppText variant="caption" color={colors.secondary}>View Energy &#8250;</AppText>
      </Pressable>
      {loading ? <AppText variant="small" color={colors.muted} style={styles.loading}>Updating today's totals...</AppText> : null}
      <AppText variant="small" color={colors.muted} style={styles.dateNote}>Records use your local date and time zone.</AppText>
    </Page>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  profileButton: { minHeight: 44, minWidth: 64, paddingHorizontal: 13, borderRadius: 15, backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  energyHero: { backgroundColor: colors.ink, borderRadius: 28, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 206 },
  arcWrap: { width: 142, height: 142, alignItems: 'center', justifyContent: 'center' },
  arcCenter: { position: 'absolute', alignItems: 'center', justifyContent: 'center', gap: 2 },
  energyCopy: { flex: 1, minWidth: 0 },
  heroNumber: { fontSize: 38, marginTop: 3, marginBottom: -2 },
  remainingBadge: { marginTop: 13, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8 },
  accentDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 16 },
  actionButton: { flex: 1, minHeight: 46, paddingHorizontal: 8 },
  section: { marginTop: spacing.section },
  rails: { gap: 15 },
  railRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  railLabel: { width: 58 },
  railTrack: { flex: 1, height: 9, backgroundColor: '#DCE5DD', borderRadius: 8, overflow: 'hidden' },
  railFill: { height: '100%', borderRadius: 8 },
  railValue: { width: 83, textAlign: 'right', fontSize: 12 },
  eventCard: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15 },
  eventMark: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.calendar, alignItems: 'center', justifyContent: 'center' },
  eventCopy: { flex: 1 },
  burnLink: { marginTop: 20, padding: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  loading: { marginTop: 10 },
  dateNote: { marginTop: 14, textAlign: 'center', fontSize: 11 },
});
