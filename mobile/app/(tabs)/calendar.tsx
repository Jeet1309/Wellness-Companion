import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Card, EmptyState, Page, PrimaryButton, ScreenHeader, Segmented, TextField } from '@/src/ui';
import { dateFromKey, formatDay, localDateKey, shiftDateKey, startOfMonthKey, startOfWeekKey } from '@/src/date';
import { colors, radius, spacing } from '@/src/theme';
import { isValidEventInterval } from '@/src/validation';
import { cancelEventOccurrence, createCalendarEvent, deleteCalendarSeries, listEventCountsForRange, listEventsForDate, saveCalendarOccurrence, updateCalendarSeries } from '@/src/repository';
import type { CalendarEvent } from '@/src/types';

function EventRow({ event, index, onPress, onLongPress }: { event: CalendarEvent; index: number; onPress: () => void; onLongPress: () => void }) {
  const surface = index % 3 === 1 ? colors.paleFood : index % 3 === 2 ? '#EDF2D7' : colors.calendar;
  const accent = index % 3 === 1 ? colors.food : index % 3 === 2 ? '#879846' : '#739D80';
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress}>
      <View style={styles.eventRow}>
        <AppText variant="small" color={colors.muted} style={styles.time}>{event.start_time}</AppText>
        <Card style={[styles.eventCard, { backgroundColor: surface }]}>
          <View style={[styles.eventBar, { backgroundColor: accent }]} />
          <View style={styles.eventCopy}>
            <View style={styles.eventTop}><AppText variant="caption">{event.title}</AppText><AppText variant="small" color={colors.secondary}>{event.end_time}</AppText></View>
            <AppText variant="small" color={colors.secondary} style={{ marginTop: 4 }}>{event.location || 'Location not set'}</AppText>
            {event.recurrence_weekday !== null ? <AppText variant="small" color={colors.muted} style={styles.repeatLabel}>Repeats weekly</AppText> : null}
            {event.notes ? <AppText variant="small" color={colors.secondary} style={{ marginTop: 4 }}>{event.notes}</AppText> : null}
          </View>
        </Card>
      </View>
    </Pressable>
  );
}

export default function CalendarScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [dateKey, setDateKey] = useState(() => localDateKey());
  const dateRef = useRef(dateKey);
  dateRef.current = dateKey;
  const [viewMode, setViewMode] = useState<'day' | 'week' | 'month'>('day');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [weekEvents, setWeekEvents] = useState<Record<string, CalendarEvent[]>>({});
  const [monthCounts, setMonthCounts] = useState<Record<string, number>>({});
  const [modalVisible, setModalVisible] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [onlyThisOccurrence, setOnlyThisOccurrence] = useState(true);
  const [repeatWeekly, setRepeatWeekly] = useState(false);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [notes, setNotes] = useState('');

  const load = useCallback(async (selectedDate: string) => {
    const weekStart = startOfWeekKey(selectedDate);
    const weekDates = Array.from({ length: 7 }, (_, index) => shiftDateKey(weekStart, index));
    const gridStart = startOfWeekKey(startOfMonthKey(selectedDate));
    const [dayEvents, days, counts] = await Promise.all([
      listEventsForDate(db, selectedDate),
      Promise.all(weekDates.map((key) => listEventsForDate(db, key))),
      listEventCountsForRange(db, gridStart, shiftDateKey(gridStart, 41)),
    ]);
    setEvents(dayEvents);
    setWeekEvents(Object.fromEntries(weekDates.map((key, index) => [key, days[index]])));
    setMonthCounts(counts);
  }, [db]);

  useFocusEffect(useCallback(() => {
    void load(dateRef.current);
  }, [load]));

  const selectDate = async (next: string) => {
    setDateKey(next);
    await load(next);
  };

  const shiftMonth = async (months: number) => {
    const date = dateFromKey(startOfMonthKey(dateKey));
    date.setMonth(date.getMonth() + months);
    date.setDate(1);
    await selectDate(localDateKey(date));
  };

  const closeModal = () => {
    const dirty = editingEvent
      ? title !== editingEvent.title || location !== editingEvent.location || notes !== editingEvent.notes || startTime !== editingEvent.start_time || endTime !== editingEvent.end_time
      : Boolean(title.trim() || location.trim() || notes.trim() || startTime !== '09:00' || endTime !== '10:00');
    if (!dirty) {
      setModalVisible(false);
      resetForm();
      return;
    }
    Alert.alert('Discard this event?', 'The event details have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => { setModalVisible(false); resetForm(); } },
    ]);
  };

  const resetForm = () => {
    setEditingEvent(null); setOnlyThisOccurrence(true); setTitle(''); setLocation(''); setStartTime('09:00'); setEndTime('10:00'); setNotes(''); setRepeatWeekly(false);
  };

  const saveEvent = async () => {
    if (!title.trim() || !isValidEventInterval(startTime, endTime)) {
      Alert.alert('Check event details', 'Enter a title and valid start/end times. The end time must be later than the start time.');
      return;
    }
    const weekday = repeatWeekly ? dateFromKey(editingEvent?.series_date_key ?? dateKey).getDay() : null;
    const input = { date_key: dateKey, title: title.trim(), start_time: startTime, end_time: endTime, location: location.trim(), notes: notes.trim(), recurrence_weekday: weekday };
    if (!editingEvent) {
      await createCalendarEvent(db, input);
    } else if (editingEvent.recurrence_weekday !== null && onlyThisOccurrence) {
      const { recurrence_weekday: _recurrence, ...occurrence } = input;
      await saveCalendarOccurrence(db, editingEvent.id, dateKey, occurrence);
    } else {
      await updateCalendarSeries(db, editingEvent.id, { ...input, date_key: editingEvent.series_date_key ?? editingEvent.date_key });
    }
    setModalVisible(false);
    resetForm();
    await load(dateKey);
  };

  const editEvent = (event: CalendarEvent) => {
    setEditingEvent(event);
    setOnlyThisOccurrence(event.recurrence_weekday !== null);
    setTitle(event.title);
    setLocation(event.location);
    setStartTime(event.start_time);
    setEndTime(event.end_time);
    setNotes(event.notes);
    setRepeatWeekly(event.recurrence_weekday !== null);
    setModalVisible(true);
  };

  const removeEvent = (event: CalendarEvent) => {
    const recurring = event.recurrence_weekday !== null;
    Alert.alert('Remove calendar event', recurring ? 'Remove only this occurrence or the whole weekly series?' : 'Remove this event?', [
      { text: 'Keep', style: 'cancel' },
      ...(recurring ? [{ text: 'This occurrence', onPress: async () => { await cancelEventOccurrence(db, event.id, dateKey); await load(dateKey); } }] : []),
      { text: recurring ? 'Entire series' : 'Delete', style: 'destructive', onPress: async () => { await deleteCalendarSeries(db, event.id); await load(dateKey); } },
    ]);
  };

  const today = localDateKey();
  const visibleDays = [-2, -1, 0, 1, 2].map((offset) => shiftDateKey(dateKey, offset));
  const weekStart = startOfWeekKey(dateKey);
  const weekDates = Array.from({ length: 7 }, (_, index) => shiftDateKey(weekStart, index));
  const monthStart = startOfWeekKey(startOfMonthKey(dateKey));
  const monthGrid = Array.from({ length: 42 }, (_, index) => shiftDateKey(monthStart, index));
  const monthTitle = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(dateFromKey(dateKey));

  return (
    <Page header={<ScreenHeader title="Calendar" />}>
      <Segmented items={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} value={viewMode} onChange={setViewMode} />

      {viewMode === 'day' ? <>
        <View style={styles.dateStepper}><Pressable onPress={() => void selectDate(shiftDateKey(dateKey, -1))} style={styles.dateArrow}><AppText variant="title">&#8249;</AppText></Pressable><AppText variant="caption">{formatDay(dateKey, { weekday: 'long', month: 'short', day: 'numeric' })}</AppText><Pressable onPress={() => void selectDate(shiftDateKey(dateKey, 1))} style={styles.dateArrow}><AppText variant="title">&#8250;</AppText></Pressable></View>
        <View style={styles.weekStrip}>{visibleDays.map((key) => { const date = dateFromKey(key); const selected = key === dateKey; return <Pressable key={key} onPress={() => void selectDate(key)} style={styles.dayButton}><AppText variant="small" color={selected ? colors.ink : colors.muted}>{new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date)}</AppText><View style={[styles.dayNumber, selected && styles.dayNumberSelected]}><AppText variant="caption" color={selected ? colors.surface : colors.ink}>{date.getDate()}</AppText></View></Pressable>; })}</View>
        <View style={styles.dayHeading}><AppText variant="title">Schedule</AppText><AppText variant="small" color={colors.muted}>Local time</AppText></View>
        <View style={styles.eventList}>{events.length === 0 ? <EmptyState title="A little room in the day" detail="Add a class, workout, or one-time event to your timetable." /> : events.map((event, index) => <EventRow key={`${event.id}-${dateKey}`} event={event} index={index} onPress={() => editEvent(event)} onLongPress={() => removeEvent(event)} />)}</View>
      </> : null}

      {viewMode === 'week' ? <>
        <View style={styles.dateStepper}><Pressable onPress={() => void selectDate(shiftDateKey(dateKey, -7))} style={styles.dateArrow}><AppText variant="title">&#8249;</AppText></Pressable><AppText variant="caption">Week of {formatDay(weekStart, { month: 'short', day: 'numeric' })}</AppText><Pressable onPress={() => void selectDate(shiftDateKey(dateKey, 7))} style={styles.dateArrow}><AppText variant="title">&#8250;</AppText></Pressable></View>
        <View style={styles.weekOverview}>{weekDates.map((key) => { const day = dateFromKey(key); const selected = key === dateKey; const dayEvents = weekEvents[key] ?? []; return <Pressable key={key} onPress={() => void selectDate(key)} style={[styles.weekDayRow, selected && styles.weekDaySelected]}><View style={styles.weekDate}><AppText variant="small" color={selected ? colors.ink : colors.muted}>{new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(day)}</AppText><AppText variant="caption">{day.getDate()}</AppText></View><View style={styles.weekEventSummary}>{dayEvents.length ? dayEvents.slice(0, 2).map((event) => <View key={event.id} style={styles.miniEvent}><View style={styles.miniEventDot} /><AppText variant="small" numberOfLines={1}>{event.start_time}  {event.title}</AppText></View>) : <AppText variant="small" color={colors.muted}>No events</AppText>}</View></Pressable>; })}</View>
      </> : null}

      {viewMode === 'month' ? <>
        <View style={styles.dateStepper}><Pressable onPress={() => void shiftMonth(-1)} style={styles.dateArrow}><AppText variant="title">&#8249;</AppText></Pressable><AppText variant="caption">{monthTitle}</AppText><Pressable onPress={() => void shiftMonth(1)} style={styles.dateArrow}><AppText variant="title">&#8250;</AppText></Pressable></View>
        <View style={styles.monthWeekdays}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, index) => <AppText key={`${day}-${index}`} variant="small" color={colors.muted} style={styles.monthWeekday}>{day}</AppText>)}</View>
        <View style={styles.monthGrid}>{monthGrid.map((key) => { const date = dateFromKey(key); const selected = key === dateKey; const sameMonth = key.slice(0, 7) === dateKey.slice(0, 7); const count = monthCounts[key] ?? 0; return <Pressable key={key} onPress={() => void selectDate(key)} style={[styles.monthDay, selected && styles.monthDaySelected, !sameMonth && styles.monthDayOutside]}><AppText variant="small" color={selected ? colors.surface : sameMonth ? colors.ink : colors.muted}>{date.getDate()}</AppText>{count > 0 ? <View style={[styles.eventDot, selected && styles.eventDotSelected]} /> : <View style={styles.eventDotPlaceholder} />}</Pressable>; })}</View>
        <View style={styles.dayHeading}><AppText variant="title">{formatDay(dateKey, { weekday: 'long', month: 'short', day: 'numeric' })}</AppText><AppText variant="small" color={colors.muted}>{events.length} events</AppText></View>
        <View style={styles.eventList}>{events.length === 0 ? <AppText variant="small" color={colors.muted}>No events on this day.</AppText> : events.map((event, index) => <EventRow key={`${event.id}-${dateKey}`} event={event} index={index} onPress={() => editEvent(event)} onLongPress={() => removeEvent(event)} />)}</View>
      </> : null}
      <PrimaryButton label="Add an event or recurring class" tone="outline" onPress={() => { resetForm(); setModalVisible(true); }} style={{ marginTop: 18 }} />
      <AppText variant="small" color={colors.muted} style={styles.hint}>Long-press a repeating class to remove one occurrence or the full series. External calendar sync is not enabled.</AppText>

      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeModal}>
        <View style={styles.modalRoot}>
          <KeyboardAwareScrollView style={{ flex: 1 }} contentContainerStyle={[styles.modalContent, { paddingTop: 22 + insets.top }]} bottomOffset={28} keyboardShouldPersistTaps="handled">
            <ScreenHeader title={editingEvent ? 'Edit event' : 'Add to calendar'} subtitle={formatDay(dateKey)} right={<Pressable onPress={closeModal}><AppText variant="caption" color={colors.secondary}>Close</AppText></Pressable>} />
            <TextField label="Event or class" value={title} onChangeText={setTitle} placeholder="e.g. Biology lecture" />
            <View style={styles.twoColumns}>
              <TextField label="Start (24-hour)" value={startTime} onChangeText={setStartTime} placeholder="09:00" containerStyle={{ flex: 1 }} />
              <TextField label="End (24-hour)" value={endTime} onChangeText={setEndTime} placeholder="10:00" containerStyle={{ flex: 1 }} />
            </View>
            <TextField label="Location" value={location} onChangeText={setLocation} placeholder="Optional" />
            <TextField label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional" />
            {editingEvent?.recurrence_weekday !== null && editingEvent ? <Pressable onPress={() => setOnlyThisOccurrence((value) => !value)} style={styles.repeatToggle}>
              <View style={[styles.checkbox, onlyThisOccurrence && styles.checkboxActive]}>{onlyThisOccurrence ? <AppText variant="caption" color={colors.ink}>✓</AppText> : null}</View>
              <View style={{ flex: 1 }}><AppText variant="caption">Edit only this occurrence</AppText><AppText variant="small" color={colors.muted} style={{ marginTop: 2 }}>Turn off to update every week in this series.</AppText></View>
            </Pressable> : null}
            {!editingEvent ? <Pressable onPress={() => setRepeatWeekly((value) => !value)} style={styles.repeatToggle}>
              <View style={[styles.checkbox, repeatWeekly && styles.checkboxActive]}>{repeatWeekly ? <AppText variant="caption" color={colors.ink}>✓</AppText> : null}</View>
              <View style={{ flex: 1 }}><AppText variant="caption">Repeat every {new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(dateFromKey(dateKey))}</AppText><AppText variant="small" color={colors.muted} style={{ marginTop: 2 }}>This occurrence can be changed separately later.</AppText></View>
            </Pressable> : null}
            <PrimaryButton label={editingEvent ? 'Save changes' : 'Save event'} onPress={() => void saveEvent()} tone="dark" />
          </KeyboardAwareScrollView>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  weekStrip: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  dateArrow: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  dayButton: { minWidth: 48, alignItems: 'center', gap: 8 },
  dayNumber: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dayNumberSelected: { backgroundColor: colors.ink },
  dayHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 21, marginBottom: 14 },
  dateStepper: { height: 48, marginBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eventList: { gap: 10 },
  eventRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  time: { width: 50, paddingTop: 16 },
  eventCard: { flex: 1, flexDirection: 'row', padding: 0, overflow: 'hidden', borderWidth: 0, shadowOpacity: 0.02, elevation: 0 },
  eventBar: { width: 5 },
  eventCopy: { flex: 1, padding: 15 },
  eventTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  repeatLabel: { marginTop: 5, textTransform: 'uppercase', letterSpacing: 0.6 },
  hint: { textAlign: 'center', marginTop: 13, lineHeight: 18 },
  modalRoot: { flex: 1, backgroundColor: colors.ground },
  modalContent: { paddingHorizontal: spacing.screen, paddingTop: 22, paddingBottom: 40 },
  twoColumns: { flexDirection: 'row', gap: 12 },
  repeatToggle: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20, padding: 14, backgroundColor: colors.surface, borderRadius: radius.card },
  checkbox: { width: 26, height: 26, borderRadius: 8, borderWidth: 1, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  checkboxActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  weekOverview: { gap: 8 },
  weekDayRow: { minHeight: 67, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: 'rgba(23,61,52,0.05)' },
  weekDaySelected: { borderColor: colors.accent, backgroundColor: '#F8FAEF' },
  weekDate: { width: 46, alignItems: 'center', gap: 3 },
  weekEventSummary: { flex: 1, gap: 4 },
  miniEvent: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  miniEventDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink },
  monthWeekdays: { flexDirection: 'row', marginBottom: 5 },
  monthWeekday: { flex: 1, textAlign: 'center', paddingVertical: 8 },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.surface, borderRadius: radius.card, paddingVertical: 7 },
  monthDay: { width: '14.2857%', height: 47, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  monthDaySelected: { backgroundColor: colors.ink },
  monthDayOutside: { opacity: 0.55 },
  eventDot: { width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: colors.food },
  eventDotSelected: { backgroundColor: colors.accent },
  eventDotPlaceholder: { height: 8, marginTop: 0 },
});
