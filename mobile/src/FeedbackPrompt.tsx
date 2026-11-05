import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { AppText, Card, PrimaryButton } from './ui';
import { colors, radius } from './theme';
import { feedbackExportStatus, feedbackPromptDue, markFeedbackPrompted } from './feedback';
import { exportFeedbackPack, cleanupOldFeedbackPacks } from './feedbackExport';

export function FeedbackPrompt() {
  const db = useSQLiteContext();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastExportAt, setLastExportAt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        void cleanupOldFeedbackPacks();
        const [status, due] = await Promise.all([feedbackExportStatus(db), feedbackPromptDue(db)]);
        if (active && due) {
          setLastExportAt(status.lastExportAt);
          setVisible(true);
        }
      } catch (error) {
        console.warn('[feedback] prompt check failed', error);
      }
    };
    void check();
    return () => { active = false; };
  }, [db]);

  const later = async () => {
    await markFeedbackPrompted(db).catch(() => undefined);
    setVisible(false);
  };

  const exportNow = async () => {
    setBusy(true);
    try {
      const result = await exportFeedbackPack(db);
      await markFeedbackPrompted(db).catch(() => undefined);
      setVisible(false);
      Alert.alert('Feedback pack ready', `${result.selected} responses: ${result.bad} bad, ${result.good} good, ${result.inferred} inferred good.`);
    } catch (error) {
      Alert.alert('Could not export feedback', error instanceof Error ? error.message : 'Try again from Settings.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => void later()}>
      <View style={styles.backdrop}>
        <Card style={styles.card}>
          <AppText variant="title">Weekly AI review</AppText>
          <AppText variant="small" color={colors.muted} style={{ marginTop: 8 }}>
            {lastExportAt
              ? `It has been more than 7 days since your last feedback export (${lastExportAt.slice(0, 10)}).`
              : 'You have a week of AI logs ready for review.'}
          </AppText>
          <AppText variant="small" color={colors.secondary} style={{ marginTop: 8 }}>
            Export all bad ratings, a sample of good ones, and 512 px photos. Run the review skill on your laptop to generate the report and improve prompts or presets.
          </AppText>
          <View style={styles.actions}>
            <PrimaryButton label="Later" tone="outline" onPress={() => void later()} style={{ flex: 1 }} />
            <PrimaryButton label={busy ? 'Preparing...' : 'Export now'} tone="accent" onPress={() => void exportNow()} disabled={busy} style={{ flex: 1 }} />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,32,28,0.45)', justifyContent: 'center', padding: 22 },
  card: { padding: 20, borderRadius: radius.card },
  actions: { flexDirection: 'row', gap: 9, marginTop: 18 },
});
