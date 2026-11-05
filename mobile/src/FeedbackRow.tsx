import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { AppText } from './ui';
import { colors, radius } from './theme';
import { AI_FEEDBACK_REASONS, clearAiFeedback, saveAiFeedback, type AiFeedback } from './feedback';

export function FeedbackRow({
  outputId,
  scope,
  itemIndex = -1,
  itemName = '',
  kind = 'chatFood',
  initial,
  compact = false,
}: {
  outputId: string;
  scope: 'record' | 'item';
  itemIndex?: number;
  itemName?: string;
  kind?: 'chatFood' | 'photoFood' | 'exercise';
  initial?: AiFeedback;
  compact?: boolean;
}) {
  const db = useSQLiteContext();
  const [rating, setRating] = useState<1 | -1 | 0>(initial?.rating ?? 0);
  const [reasons, setReasons] = useState<string[]>(() => {
    try { return initial ? JSON.parse(initial.reasons_json) as string[] : []; } catch { return []; }
  });
  const [saving, setSaving] = useState(false);
  const choices = AI_FEEDBACK_REASONS[kind];

  const persist = async (nextRating: 1 | -1, nextReasons: string[]) => {
    setSaving(true);
    try {
      await saveAiFeedback(db, { outputId, scope, itemIndex, itemName, rating: nextRating, reasons: nextReasons });
    } finally {
      setSaving(false);
    }
  };

  const rate = (next: 1 | -1) => {
    const value = rating === next ? 0 : next;
    setRating(value);
    if (value === 0) {
      void clearAiFeedback(db, outputId, scope, scope === 'item' ? itemIndex : -1);
      return;
    }
    void persist(value, value === -1 ? reasons : []);
  };

  const toggleReason = (reason: string) => {
    if (rating !== -1) return;
    const next = reasons.includes(reason) ? reasons.filter((item) => item !== reason) : [...reasons, reason];
    setReasons(next);
    void persist(-1, next);
  };

  return (
    <View style={[styles.wrap, compact && styles.compact]}>
      <View style={styles.rateRow}>
        <AppText variant="small" color={colors.muted}>{scope === 'item' ? 'Was this item right?' : 'Was this log right?'}</AppText>
        <Pressable disabled={saving} onPress={() => rate(1)} style={[styles.rateButton, rating === 1 && styles.good]}>
          <AppText variant="small" color={rating === 1 ? colors.ink : colors.muted}>👍 Good</AppText>
        </Pressable>
        <Pressable disabled={saving} onPress={() => rate(-1)} style={[styles.rateButton, rating === -1 && styles.bad]}>
          <AppText variant="small" color={rating === -1 ? colors.ink : colors.muted}>👎 Bad</AppText>
        </Pressable>
      </View>
      {rating === -1 ? (
        <View style={styles.chips}>
          {choices.map((reason) => (
            <Pressable key={reason} onPress={() => toggleReason(reason)} style={[styles.chip, reasons.includes(reason) && styles.chipActive]}>
              <AppText variant="small" color={reasons.includes(reason) ? colors.ink : colors.muted}>{reason}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line, gap: 8 },
  compact: { marginTop: 8, paddingTop: 8 },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  rateButton: { minHeight: 32, paddingHorizontal: 10, borderRadius: radius.control, backgroundColor: '#EDF1ED', justifyContent: 'center' },
  good: { backgroundColor: colors.accent },
  bad: { backgroundColor: '#F4B4A3' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 30, paddingHorizontal: 9, borderRadius: 10, backgroundColor: '#EDF1ED', justifyContent: 'center' },
  chipActive: { backgroundColor: colors.accent },
});
