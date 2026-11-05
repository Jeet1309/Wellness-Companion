import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText, Card, PrimaryButton, ScreenHeader } from '@/src/ui';
import { currentTimezone, formatDay, localDateKey, shiftDateKey } from '@/src/date';
import { colors, radius, spacing } from '@/src/theme';
import { calculateBmi, calculateBmr } from '@/src/metrics';
import { requestChat } from '@/src/api';
import { laneOverride, loadAppSettings } from '@/src/settings';
import { compactFood, findExerciseMatch, findFoodMatch, MATCH_CONFIDENCE, matchExercisePresets, matchFoodPresets, nutritionForPortion } from '@/src/presetSearch';
import { confirmChatAction, createChatMessage, createChatSession, deleteChatSession, getNutritionByDateRange, listCalendarWindow, listChatSessions, listExerciseCatalog, listFoodPresets, listMessages, listRecentExercise, listRecentFood, getProfile, renameChatSession, setMessageActionStatus, undoChatAction } from '@/src/repository';
import type { ChatMessage, ChatSession, ProposedAction } from '@/src/types';
import { clearAiOutputForMessage, createAiOutput, linkAiOutputForMessage } from '@/src/feedback';

function parseAction(value: string | null): ProposedAction | null {
  if (!value) return null;
  try { return JSON.parse(value) as ProposedAction; } catch { return null; }
}

function actionSummary(action: ProposedAction): { title: string; detail: string } {
  if (action.kind === 'food') return { title: `Food / ${action.meal}`, detail: `${action.name} / ${action.dateKey} / ${Math.round(action.calories)} kcal` };
  if (action.kind === 'exercise') {
    const parts = [action.name, `${action.durationMin} min`];
    if (action.distanceKm) parts.push(`${action.distanceKm} km`);
    if (action.sets) parts.push(`${action.sets} sets`);
    if (action.reps) parts.push(`${action.reps} reps`);
    if (action.weightKg) parts.push(`${action.weightKg} kg`);
    parts.push(action.dateKey);
    return { title: 'Workout', detail: parts.join(' / ') };
  }
  return { title: 'Calendar event', detail: `${action.title} / ${action.dateKey} / ${action.startTime}-${action.endTime}` };
}

function localMetricReply(message: string, profile: Awaited<ReturnType<typeof getProfile>>): string | null {
  const text = message.toLowerCase().trim();
  if (text.length > 90) return null;
  if (/\b(should|target|goal|recommend|advice|plan|diet|calorie|calories|macro|protein|exercise|workout|train|training|lose|gain|recomp|activity|how many|what can|suggest)\b/.test(text)) return null;
  if (/\b(my height|how tall am i|what is my height|whats my height)\b/.test(text)) {
    if (profile.heightCm === null) return 'Your height is not set yet. You can add it in Profile.';
    const value = profile.units === 'metric' ? `${profile.heightCm} cm` : `${(profile.heightCm / 2.54).toFixed(1)} in`;
    return `Your saved height is ${value}. This profile value stays on this device.`;
  }
  if (/\b(my weight|how much do i weigh|what is my weight|whats my weight)\b/.test(text)) {
    if (profile.weightKg === null) return 'Your weight is not set yet. You can add it in Profile.';
    const value = profile.units === 'metric' ? `${profile.weightKg} kg` : `${(profile.weightKg / 0.453592).toFixed(1)} lb`;
    return `Your saved weight is ${value}. This profile value stays on this device.`;
  }
  if (/\b(my age|how old am i|what is my age|whats my age)\b/.test(text)) {
    return profile.age === null ? 'Your age is not set yet. You can add it in Profile.' : `Your saved age is ${profile.age}. This profile value stays on this device.`;
  }
  if (/\b(my bmi|what is my bmi|whats my bmi|body mass index)\b/.test(text)) {
    const bmi = calculateBmi(profile);
    return bmi === null
      ? 'Add your height and weight in Profile first. BMI is a screening estimate, not a diagnosis.'
      : `Your BMI estimate is ${bmi.toFixed(1)}. It is a screening metric only, not a diagnosis or a complete picture of health.`;
  }
  if (/\b(my bmr|what is my bmr|whats my bmr|resting energy)\b/.test(text)) {
    const bmr = calculateBmr(profile);
    return bmr === null
      ? 'To estimate resting energy, add age, height, and weight in Profile, then choose an optional BMR formula coefficient or custom value.'
      : `Your resting-energy estimate is about ${Math.round(bmr).toLocaleString()} kcal per day. It is an estimate, not medical advice.`;
  }
  return null;
}

function ChatBubble({ message, onConfirm, onDismiss, onUndo }: { message: ChatMessage; onConfirm: (message: ChatMessage, action: ProposedAction) => void; onDismiss: (message: ChatMessage) => void; onUndo: (message: ChatMessage) => void }) {
  const isUser = message.role === 'user';
  const action = parseAction(message.action_json);
  const details = action ? actionSummary(action) : null;
  return (
    <View style={[styles.messageRow, isUser && styles.messageRowUser]}>
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        <AppText color={isUser ? colors.surface : colors.ink}>{message.body}</AppText>
      </View>
      {action && details ? (
        <Card style={styles.proposal}>
          <AppText variant="caption" color={colors.muted}>PROPOSED ACTION</AppText>
          <AppText variant="title" style={{ marginTop: 6 }}>{details.title}</AppText>
          <AppText variant="small" color={colors.secondary} style={{ marginTop: 4 }}>{details.detail}</AppText>
          {message.action_status === 'pending' ? (
            <View style={styles.proposalActions}>
              <PrimaryButton label="Confirm and add" onPress={() => onConfirm(message, action)} tone="accent" style={{ flex: 1 }} />
              <PrimaryButton label="Dismiss" onPress={() => onDismiss(message)} tone="outline" />
            </View>
          ) : (
            <View style={styles.proposalActions}>
              <AppText variant="small" color={message.action_status === 'confirmed' ? colors.success : colors.muted} style={{ flex: 1 }}>{message.action_status === 'confirmed' ? `Saved for ${action.dateKey}` : 'Proposal dismissed'}</AppText>
              {message.action_status === 'confirmed' && message.created_record_id ? <PrimaryButton label="Undo" onPress={() => onUndo(message)} tone="outline" /> : null}
            </View>
          )}
        </Card>
      ) : null}
      <AppText variant="small" color={colors.muted} style={[styles.messageDate, isUser && styles.messageDateUser]}>{message.local_date === localDateKey() ? 'Today' : formatDay(message.local_date, { weekday: 'short', month: 'short', day: 'numeric' })}</AppText>
    </View>
  );
}

export default function ChatScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState('food-today');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const loadRef = useRef<(() => Promise<void>) | null>(null);
  const activeRef = useRef(activeSessionId);
  activeRef.current = activeSessionId;
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const shouldAutoScroll = useRef(true);
  const [renaming, setRenaming] = useState<ChatSession | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const load = useCallback(async () => {
    const nextSessions = await listChatSessions(db);
    setSessions(nextSessions);
    if (!nextSessions.some((session) => session.id === activeSessionId) && nextSessions[0]) setActiveSessionId(nextSessions[0].id);
    const selected = nextSessions.find((session) => session.id === activeSessionId) ?? nextSessions[0];
    if (selected) {
      shouldAutoScroll.current = true;
      const initialMessages = await listMessages(db, selected.id);
      setMessages(initialMessages);
      setHasOlderMessages(initialMessages.length === 60);
    } else {
      setMessages([]);
      setHasOlderMessages(false);
    }
  }, [activeSessionId, db]);

  loadRef.current = load;

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const activeSession = sessions.find((session) => session.id === activeSessionId);

  const selectSession = async (session: ChatSession) => {
    shouldAutoScroll.current = true;
    setActiveSessionId(session.id);
    const nextMessages = await listMessages(db, session.id);
    setMessages(nextMessages);
    setHasOlderMessages(nextMessages.length === 60);
  };

  const newSession = async () => {
    const id = await createChatSession(db, 'New conversation');
    setActiveSessionId(id);
    await load();
  };

  const renameSession = (session: ChatSession) => {
    setRenameDraft(session.title);
    setRenaming(session);
  };

  const saveSessionName = async () => {
    if (!renaming || !renameDraft.trim()) return;
    await renameChatSession(db, renaming.id, renameDraft.trim());
    setRenaming(null);
    await load();
  };

  const loadOlderMessages = async () => {
    const oldest = messages[0];
    if (!activeSessionId || !oldest || loadingOlder) return;
    shouldAutoScroll.current = false;
    setLoadingOlder(true);
    const older = await listMessages(db, activeSessionId, 60, oldest.created_at);
    setMessages((current) => [...older, ...current]);
    setHasOlderMessages(older.length === 60);
    setLoadingOlder(false);
  };

  const sendMessage = async () => {
    const body = draft.trim();
    const session = sessions.find((item) => item.id === activeSessionId);
    if (!body || !session || sending) return;
    const sentAt = new Date();
    const localDate = localDateKey(sentAt);
    shouldAutoScroll.current = true;
    setDraft('');
    setSending(true);
    await createChatMessage(db, { session_id: session.id, role: 'user', body, local_date: localDate, sent_at: sentAt.toISOString(), timezone: currentTimezone(), action_json: null, action_status: 'none' });
    await load();

    try {
      const profile = await getProfile(db);
      const settings = await loadAppSettings(db);
      const [foodPresets, exercisePresets] = await Promise.all([listFoodPresets(db), listExerciseCatalog(db)]);
      const matchedFoods = matchFoodPresets(body, foodPresets).map(compactFood);
      const matchedExercises = matchExercisePresets(body, exercisePresets).map((exercise) => ({ name: exercise.name, met: exercise.met }));
      console.info('[chat-presets]', { foods: matchedFoods.map((food) => food.name), exercises: matchedExercises.map((exercise) => exercise.name) });
      const localReply = localMetricReply(body, profile);
      if (localReply) {
        await createChatMessage(db, { session_id: session.id, role: 'assistant', body: localReply, local_date: localDate, sent_at: new Date().toISOString(), timezone: currentTimezone(), action_json: null, action_status: 'none' });
        return;
      }
      const [recentFood, recentExercise, nutritionByDay, upcomingCalendar] = await Promise.all([
        listRecentFood(db, 12),
        listRecentExercise(db, 30),
        getNutritionByDateRange(db, shiftDateKey(localDate, -13), localDate),
        listCalendarWindow(db, localDate, 7),
      ]);
      const recentMessages = [...messages.slice(-10).map((message) => ({ role: message.role, body: message.body, localDate: message.local_date })), { role: 'user' as const, body, localDate }];
      const response = await requestChat({
        sessionId: session.id,
        sessionTitle: session.title,
        localDate,
        sentAt: sentAt.toISOString(),
        timezone: currentTimezone(),
        profile: {
          calorieTarget: profile.calorieTarget,
          proteinTarget: profile.proteinTarget,
          carbsTarget: profile.carbsTarget,
          fatTarget: profile.fatTarget,
          fibreTarget: profile.fibreTarget,
          age: profile.age,
          heightCm: profile.heightCm,
          weightKg: profile.weightKg,
          bmrMethod: profile.bmrMethod,
        },
        recentFood: recentFood.map((entry) => ({ dateKey: entry.date_key, name: entry.name, calories: entry.calories, protein: entry.protein, carbs: entry.carbs, fat: entry.fat, fibre: entry.fibre })),
        recentExercise: recentExercise.map((entry) => ({ dateKey: entry.date_key, name: entry.name, durationMin: entry.duration_min, distanceKm: entry.distance_km, sets: entry.sets, reps: entry.reps, weightKg: entry.weight_kg, activeCalories: entry.active_calories })),
        nutritionByDay: nutritionByDay.map((day) => ({ dateKey: day.date_key, calories: day.calories, protein: day.protein, carbs: day.carbs, fat: day.fat, fibre: day.fibre })),
        upcomingCalendar: upcomingCalendar.map((event) => ({ dateKey: event.date_key, title: event.title, startTime: event.start_time, endTime: event.end_time, location: event.location })),
        recentMessages,
        userMessage: body,
        presets: { foods: matchedFoods, exercises: matchedExercises },
        ai: laneOverride(settings.text),
      });
      let action = response.proposedAction ?? null;
      if (action && action.kind === 'food') {
        const match = findFoodMatch(action.name, foodPresets);
        const scaled = match && match.confidence >= MATCH_CONFIDENCE ? nutritionForPortion(match.preset, action.portion) : null;
        if (scaled) {
          action = {
            ...action,
            calories: scaled.kcal,
            protein: scaled.protein,
            carbs: scaled.carbs,
            fat: scaled.fat,
            fibre: scaled.fibre,
          };
        }
      }
      const messageId = await createChatMessage(db, {
        session_id: session.id,
        role: 'assistant',
        body: response.reply,
        local_date: localDate,
        sent_at: new Date().toISOString(),
        timezone: currentTimezone(),
        action_json: action ? JSON.stringify(action) : null,
        action_status: action ? 'pending' : 'none',
      });
      if (action && (action.kind === 'food' || action.kind === 'exercise')) {
        try {
          const presetDetails = action.kind === 'food'
            ? (() => {
                const match = findFoodMatch(response.proposedAction?.kind === 'food' ? response.proposedAction.name : action.name, foodPresets);
                const scaled = match && match.confidence >= MATCH_CONFIDENCE ? nutritionForPortion(match.preset, action.portion) : null;
                return match ? { name: match.preset.name, confidence: Number(match.confidence.toFixed(2)), used: Boolean(scaled), values: scaled } : null;
              })()
            : (() => {
                const match = findExerciseMatch(action.name, exercisePresets);
                return match ? { name: match.preset.name, confidence: Number(match.confidence.toFixed(2)), used: match.confidence >= MATCH_CONFIDENCE, met: match.preset.met } : null;
              })();
          await createAiOutput(db, {
            source: 'chat',
            lane: 'text',
            model: response.model,
            promptVersion: response.promptVersion,
            chatMessageId: messageId,
            input: { message: body, sessionTitle: session.title },
            context: { presets: { foods: matchedFoods, exercises: matchedExercises }, profileTargets: { calorieTarget: profile.calorieTarget, proteinTarget: profile.proteinTarget, carbsTarget: profile.carbsTarget, fatTarget: profile.fatTarget, fibreTarget: profile.fibreTarget }, bodyMetrics: { age: profile.age, heightCm: profile.heightCm, weightKg: profile.weightKg, bmrMethod: profile.bmrMethod }, localDate },
            raw: response.proposedAction ?? null,
            preset: presetDetails,
            final: action,
          });
        } catch (error) {
          console.warn('[feedback] could not record chat output', error);
        }
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'Unknown connection error.';
      await createChatMessage(db, {
        session_id: session.id,
        role: 'assistant',
        body: `I could not reach the assistant service. Your message is saved on this device. ${reason}`,
        local_date: localDate,
        sent_at: new Date().toISOString(),
        timezone: currentTimezone(),
        action_json: null,
        action_status: 'none',
      });
    } finally {
      await loadRef.current?.();
      setSending(false);
      if (activeRef.current === session.id) {
        setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
      }
    }
  };

  const confirmAction = async (message: ChatMessage, action: ProposedAction) => {
    try {
      await confirmChatAction(db, message.id, action);
      await linkAiOutputForMessage(db, message.id, action).catch((error) => console.warn('[feedback] link failed', error));
      await load();
      if (action.dateKey !== localDateKey()) {
        Alert.alert('Saved for another day', `This record was saved for ${action.dateKey}. Journal opens on today by default.`, [
          { text: 'OK', style: 'cancel' },
          { text: 'View in Journal', onPress: () => router.push({ pathname: '/(tabs)/log', params: { date: action.dateKey, t: String(Date.now()) } }) },
        ]);
      }
    } catch (error) {
      Alert.alert('Could not save action', error instanceof Error ? error.message : 'Please retry from the related app tab.');
    }
  };

  const dismissAction = async (message: ChatMessage) => {
    await setMessageActionStatus(db, message.id, 'dismissed');
    await load();
  };

  const undoAction = async (message: ChatMessage) => {
    await undoChatAction(db, message.id);
    await clearAiOutputForMessage(db, message.id).catch((error) => console.warn('[feedback] unlink failed', error));
    await load();
  };

  const removeSession = (session: ChatSession) => {
    Alert.alert('Delete conversation?', `"${session.title}" and its messages will be removed from this device.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteChatSession(db, session.id);
          const remaining = sessions.filter((item) => item.id !== session.id);
          if (!remaining.length) {
            const id = await createChatSession(db, 'New conversation');
            setActiveSessionId(id);
          } else if (session.id === activeSessionId) {
            setActiveSessionId(remaining[0].id);
          }
          await load();
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior="padding">
      <View style={[styles.headerWrap, { paddingTop: 16 + insets.top }]}>
        <ScreenHeader title="Chat" right={<Pressable onPress={() => void newSession()} style={styles.newButton}><AppText variant="caption">+ New</AppText></Pressable>} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sessionTabs}>
          {sessions.map((session) => (
            <Pressable key={session.id} onPress={() => void selectSession(session)} onLongPress={() => Alert.alert(session.title, 'Choose an action for this conversation.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Rename', onPress: () => renameSession(session) }, { text: 'Delete', style: 'destructive', onPress: () => removeSession(session) }])} style={[styles.sessionTab, activeSessionId === session.id && styles.sessionTabActive]}>
              <AppText variant="caption" color={activeSessionId === session.id ? colors.ink : colors.muted} numberOfLines={1}>{session.title}</AppText>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {hasOlderMessages ? (
        <Pressable onPress={() => void loadOlderMessages()} disabled={loadingOlder} style={styles.olderBar}>
          <AppText variant="small" color={colors.secondary}>{loadingOlder ? 'Loading older messages...' : 'Load older messages'}</AppText>
        </Pressable>
      ) : null}

      <ScrollView ref={scrollRef} style={styles.messages} contentContainerStyle={styles.messagesContent} onContentSizeChange={() => { if (shouldAutoScroll.current) scrollRef.current?.scrollToEnd({ animated: false }); }}>
        {messages.length === 0 ? (
          <View style={styles.welcome}>
            <View style={styles.welcomeMark}><AppText variant="title">W</AppText></View>
            <AppText variant="title" style={{ marginTop: 16 }}>{activeSession?.title ?? 'Assistant'}</AppText>
            <AppText color={colors.muted} style={{ textAlign: 'center', marginTop: 8 }}>Ask about your meals, exercise, schedule, or add a record. Relative dates use the time of each new message.</AppText>
            <View style={styles.promptList}>
              {['Log a 20 minute run today', 'What is on my calendar tomorrow?', 'How much protein did I log this week?'].map((prompt) => <Pressable key={prompt} onPress={() => setDraft(prompt)} style={styles.prompt}><AppText variant="small" color={colors.secondary}>{prompt}</AppText></Pressable>)}
            </View>
          </View>
        ) : messages.map((message, index) => {
          const previous = messages[index - 1];
          const showDate = !previous || previous.local_date !== message.local_date;
          return (
            <View key={message.id}>
              {showDate ? <View style={styles.dateDivider}><View style={styles.dividerLine} /><AppText variant="small" color={colors.muted}>{formatDay(message.local_date, { weekday: 'short', month: 'short', day: 'numeric' })}</AppText><View style={styles.dividerLine} /></View> : null}
              <ChatBubble message={message} onConfirm={confirmAction} onDismiss={dismissAction} onUndo={undoAction} />
            </View>
          );
        })}
        {sending ? <View style={styles.thinking}><ActivityIndicator size="small" color={colors.ink} /><AppText variant="small" color={colors.muted}>Checking your records...</AppText></View> : null}
      </ScrollView>

      <View style={styles.composerWrap}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Message your assistant..."
          placeholderTextColor={colors.muted}
          multiline
          style={styles.composer}
          returnKeyType="default"
        />
        <Pressable disabled={!draft.trim() || sending} onPress={() => void sendMessage()} style={[styles.sendButton, (!draft.trim() || sending) && styles.sendDisabled]}>
          {sending ? <ActivityIndicator size="small" color={colors.surface} /> : <AppText variant="caption" color={colors.surface}>Send</AppText>}
        </Pressable>
      </View>
      <Modal visible={!!renaming} transparent animationType="fade" onRequestClose={() => setRenaming(null)}>
        <KeyboardAvoidingView behavior="padding" style={styles.renameBackdrop}>
          <Card style={styles.renameCard}>
            <AppText variant="title">Rename conversation</AppText>
            <TextInput value={renameDraft} onChangeText={setRenameDraft} autoFocus maxLength={40} style={styles.renameInput} />
            <View style={styles.renameActions}>
              <PrimaryButton label="Cancel" onPress={() => setRenaming(null)} tone="outline" style={{ flex: 1 }} />
              <PrimaryButton label="Save name" onPress={() => void saveSessionName()} tone="accent" style={{ flex: 1 }} />
            </View>
          </Card>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  headerWrap: { paddingHorizontal: spacing.screen, paddingTop: 16 },
  newButton: { minHeight: 42, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  sessionTabs: { gap: 8, paddingBottom: 14 },
  sessionTab: { maxWidth: 170, minHeight: 44, paddingHorizontal: 14, borderRadius: 13, backgroundColor: '#E7EDE7', alignItems: 'center', justifyContent: 'center' },
  sessionTabActive: { backgroundColor: colors.surface, borderBottomWidth: 2, borderBottomColor: colors.accent },
  privacyNote: { padding: 12, borderRadius: 16, backgroundColor: '#E8EEE7', borderWidth: 0, shadowOpacity: 0, elevation: 0, marginBottom: 8 },
  messages: { flex: 1 },
  messagesContent: { paddingHorizontal: spacing.screen, paddingTop: 8, paddingBottom: 16 },
  olderBar: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginHorizontal: spacing.screen },
  olderButton: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 9, marginBottom: 6, borderRadius: 12, backgroundColor: '#E7EDE7' },
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 40 },
  welcomeMark: { width: 54, height: 54, borderRadius: 19, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  promptList: { width: '100%', gap: 8, marginTop: 20 },
  prompt: { padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
  dateDivider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 15 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.line },
  messageRow: { alignItems: 'flex-start', marginBottom: 10 },
  messageRowUser: { alignItems: 'flex-end' },
  bubble: { maxWidth: '88%', paddingVertical: 12, paddingHorizontal: 15, borderRadius: 20 },
  userBubble: { backgroundColor: colors.ink, borderBottomRightRadius: 6 },
  assistantBubble: { backgroundColor: colors.surface, borderBottomLeftRadius: 6 },
  messageDate: { marginTop: 4, marginLeft: 4, fontSize: 11 },
  messageDateUser: { marginRight: 4, textAlign: 'right' },
  proposal: { width: '94%', marginTop: 10, padding: 15, backgroundColor: colors.paleAccent, borderColor: '#D7E2C6', shadowOpacity: 0, elevation: 0 },
  proposalActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 10 },
  composerWrap: { flexDirection: 'row', alignItems: 'flex-end', gap: 9, paddingHorizontal: spacing.screen, paddingTop: 10, paddingBottom: 12, backgroundColor: colors.ground, borderTopWidth: 1, borderTopColor: colors.line },
  composer: { flex: 1, maxHeight: 120, minHeight: 48, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: colors.ink, fontFamily: 'Inter_400Regular', fontSize: 16 },
  sendButton: { minWidth: 61, height: 48, borderRadius: 16, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.45 },
  renameBackdrop: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: 'rgba(17,43,36,0.35)' },
  renameCard: { padding: 20 },
  renameInput: { minHeight: 48, marginTop: 15, marginBottom: 15, paddingHorizontal: 13, borderWidth: 1, borderColor: colors.line, borderRadius: 13, backgroundColor: colors.surface, color: colors.ink, fontFamily: 'Inter_400Regular', fontSize: 16 },
  renameActions: { flexDirection: 'row', gap: 8 },
});
