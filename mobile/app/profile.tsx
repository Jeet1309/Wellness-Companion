import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { Alert, Modal, Pressable, Share, StyleSheet, View } from 'react-native';
import { AppText, Card, Page, PrimaryButton, ScreenHeader, Segmented, TextField } from '@/src/ui';
import { calculateBmi, calculateBmr } from '@/src/metrics';
import { colors, radius, spacing } from '@/src/theme';
import { deleteAllLocalRecords, exportLocalRecords, getProfile, saveProfile } from '@/src/repository';
import { createBackup, listBackups, restoreBackup, type BackupItem } from '@/src/backup';
import type { Profile } from '@/src/types';
import { parsePositive } from '@/src/validation';

type BmrMethod = Profile['bmrMethod'];

export default function ProfileScreen() {
  const db = useSQLiteContext();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [units, setUnits] = useState<'metric' | 'imperial'>('metric');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [fibre, setFibre] = useState('');
  const [bmrMethod, setBmrMethod] = useState<BmrMethod>('unset');
  const [customBmr, setCustomBmr] = useState('');
  const [saving, setSaving] = useState(false);
  const [dataBusy, setDataBusy] = useState(false);
  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [backupOpen, setBackupOpen] = useState(false);

  const load = useCallback(async () => {
    const next = await getProfile(db);
    setProfile(next);
    setAge(next.age === null ? '' : String(next.age));
    setHeight(next.heightCm === null ? '' : String(Math.round(next.units === 'metric' ? next.heightCm : next.heightCm / 2.54)));
    setWeight(next.weightKg === null ? '' : String(Math.round(next.units === 'metric' ? next.weightKg : next.weightKg / 0.453592)));
    setUnits(next.units);
    setCalories(next.calorieTarget === null ? '' : String(next.calorieTarget));
    setProtein(next.proteinTarget === null ? '' : String(next.proteinTarget));
    setCarbs(next.carbsTarget === null ? '' : String(next.carbsTarget));
    setFat(next.fatTarget === null ? '' : String(next.fatTarget));
    setFibre(next.fibreTarget === null ? '' : String(next.fibreTarget));
    setBmrMethod(next.bmrMethod);
    setCustomBmr(next.customBmr ? String(next.customBmr) : '');
  }, [db]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const numeric = parsePositive;

  const draft: Profile = {
    age: numeric(age) ? Math.round(numeric(age)!) : null,
    heightCm: numeric(height) ? (units === 'metric' ? numeric(height)! : numeric(height)! * 2.54) : null,
    weightKg: numeric(weight) ? (units === 'metric' ? numeric(weight)! : numeric(weight)! * 0.453592) : null,
    units,
    calorieTarget: numeric(calories),
    proteinTarget: numeric(protein),
    carbsTarget: numeric(carbs),
    fatTarget: numeric(fat),
    fibreTarget: numeric(fibre),
    bmrMethod,
    customBmr: numeric(customBmr),
    timezone: profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
  };
  const bmi = calculateBmi(draft);
  const bmr = calculateBmr(draft);

  const save = async () => {
    const ageValue = numeric(age);
    const heightCm = numeric(height) === null ? null : units === 'metric' ? numeric(height)! : numeric(height)! * 2.54;
    const weightKg = numeric(weight) === null ? null : units === 'metric' ? numeric(weight)! : numeric(weight)! * 0.453592;
    if ((ageValue !== null && (ageValue > 120 || ageValue < 1))
      || (heightCm !== null && (heightCm < 80 || heightCm > 250))
      || (weightKg !== null && (weightKg < 20 || weightKg > 500))) {
      Alert.alert('Check profile values', 'Review age, height, and weight. Leave a field blank if you do not want to save it.');
      return;
    }
    setSaving(true);
    try {
      await saveProfile(db, draft);
      setProfile(draft);
      Alert.alert('Profile saved', 'Your targets and body metrics are stored on this device.');
    } finally {
      setSaving(false);
    }
  };

  const changeUnits = (next: 'metric' | 'imperial') => {
    if (next === units) return;
    const heightValue = numeric(height);
    const weightValue = numeric(weight);
    if (heightValue !== null) setHeight(String(Number((next === 'imperial' ? heightValue / 2.54 : heightValue * 2.54).toFixed(2))));
    if (weightValue !== null) setWeight(String(Number((next === 'imperial' ? weightValue / 0.453592 : weightValue * 0.453592).toFixed(2))));
    setUnits(next);
  };

  const runBackup = async () => {
    setDataBusy(true);
    try {
      const uri = await createBackup(db);
      const items = await listBackups();
      setBackups(items);
      const latest = items.find((item) => item.uri === uri) ?? items[0];
      Alert.alert('Backup created', latest ? `${latest.date} · ${Math.max(1, Math.round(latest.size / 1024))} KB, stored in this app's private files.` : 'Backup stored in this app.');
    } catch (error) {
      Alert.alert('Backup failed', error instanceof Error ? error.message : 'Could not write the backup.');
    } finally {
      setDataBusy(false);
    }
  };

  const openRestore = async () => {
    setBackups(await listBackups());
    setBackupOpen(true);
  };

  const runRestore = (item: BackupItem) => Alert.alert('Restore this backup?', `${item.date}. Current records will be replaced.`, [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Restore',
      style: 'destructive',
      onPress: async () => {
        setDataBusy(true);
        try {
          await restoreBackup(db, item.uri);
          await load();
          setBackupOpen(false);
          Alert.alert('Backup restored', `Records restored from ${item.date}.`);
        } catch (error) {
          Alert.alert('Restore failed', error instanceof Error ? error.message : 'This backup could not be read.');
        } finally {
          setDataBusy(false);
        }
      },
    },
  ]);

  const exportData = async () => {
    setDataBusy(true);
    try {
      const data = await exportLocalRecords(db);
      await Share.share({ title: 'Wellness Companion data export', message: JSON.stringify(data, null, 2) });
    } catch (error) {
      Alert.alert('Export failed', error instanceof Error ? error.message : 'Could not create the export.');
    } finally {
      setDataBusy(false);
    }
  };

  const deleteData = () => Alert.alert('Delete all local data?', 'This permanently deletes food, exercise, calendar, profile, and chat records from this device.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete all data', style: 'destructive', onPress: async () => {
      setDataBusy(true);
      try {
        await deleteAllLocalRecords(db);
        await load();
        Alert.alert('Data deleted', 'Your local records have been removed.');
      } catch (error) {
        Alert.alert('Could not delete data', error instanceof Error ? error.message : 'Please retry.');
      } finally {
        setDataBusy(false);
      }
    } },
  ]);

  return (
    <Page header={<ScreenHeader title="Profile" right={<Pressable onPress={() => router.back()}><AppText variant="caption" color={colors.secondary}>Done</AppText></Pressable>} />}>
      <View style={styles.section}>
        <AppText variant="title" style={styles.sectionTitle}>Body metrics</AppText>
        <Segmented items={[{ value: 'metric', label: 'Metric' }, { value: 'imperial', label: 'Imperial' }]} value={units} onChange={changeUnits} />
        <View style={styles.twoColumns}>
          <TextField label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="Years" containerStyle={{ flex: 1 }} />
          <TextField label={`Height (${units === 'metric' ? 'cm' : 'in'})`} value={height} onChangeText={setHeight} keyboardType="decimal-pad" placeholder={units === 'metric' ? 'cm' : 'in'} containerStyle={{ flex: 1 }} />
        </View>
        <TextField label={`Weight (${units === 'metric' ? 'kg' : 'lb'})`} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder={units === 'metric' ? 'kg' : 'lb'} />
        <Card style={styles.metricCard}>
          <AppText variant="small" color={colors.muted}>BMI estimate</AppText>
          <AppText variant="title" style={{ marginTop: 4 }}>{bmi === null ? 'Add height and weight' : bmi.toFixed(1)}</AppText>
          <AppText variant="small" color={colors.muted} style={{ marginTop: 5 }}>A screening metric only; not a diagnosis or full health assessment.</AppText>
        </Card>
      </View>

      <View style={styles.section}>
        <AppText variant="title" style={styles.sectionTitle}>Resting energy estimate</AppText>
        <AppText variant="small" color={colors.muted} style={{ marginBottom: 12 }}>BMR formulas use a coefficient. Choose one explicitly, enter a custom value, or leave it unset. This coefficient is only used for the estimate.</AppText>
        <View style={styles.methodGrid}>
          {([{ value: 'unset', label: 'Not set' }, { value: 'male', label: 'Male coefficient' }, { value: 'female', label: 'Female coefficient' }, { value: 'custom', label: 'Custom' }] as Array<{ value: BmrMethod; label: string }>).map((option) => (
            <Pressable key={option.value} onPress={() => setBmrMethod(option.value)} style={[styles.methodOption, bmrMethod === option.value && styles.methodSelected]}>
              <AppText variant="small" color={bmrMethod === option.value ? colors.ink : colors.muted}>{option.label}</AppText>
            </Pressable>
          ))}
        </View>
        {bmrMethod === 'custom' ? <TextField label="Custom resting energy (kcal/day)" value={customBmr} onChangeText={setCustomBmr} keyboardType="decimal-pad" placeholder="Optional" /> : null}
        <Card style={styles.metricCard}>
          <AppText variant="small" color={colors.muted}>Estimated resting energy (BMR)</AppText>
          <AppText variant="title" style={{ marginTop: 4 }}>{bmr === null ? 'Not calculated' : `${Math.round(bmr).toLocaleString()} kcal/day`}</AppText>
          <AppText variant="small" color={colors.muted} style={{ marginTop: 5 }}>Estimate only. Energy out also includes activity; neither number is medical advice.</AppText>
        </Card>
      </View>

      <View style={styles.section}>
        <AppText variant="title" style={styles.sectionTitle}>Daily targets</AppText>
        <TextField label="Calories (kcal)" value={calories} onChangeText={setCalories} keyboardType="decimal-pad" placeholder="Optional target" />
        <View style={styles.twoColumns}>
          <TextField label="Protein (g)" value={protein} onChangeText={setProtein} keyboardType="decimal-pad" placeholder="Optional" containerStyle={{ flex: 1 }} />
          <TextField label="Carbs (g)" value={carbs} onChangeText={setCarbs} keyboardType="decimal-pad" placeholder="Optional" containerStyle={{ flex: 1 }} />
        </View>
        <View style={styles.twoColumns}>
          <TextField label="Fat (g)" value={fat} onChangeText={setFat} keyboardType="decimal-pad" placeholder="Optional" containerStyle={{ flex: 1 }} />
          <TextField label="Fibre (g)" value={fibre} onChangeText={setFibre} keyboardType="decimal-pad" placeholder="Optional" containerStyle={{ flex: 1 }} />
        </View>
      </View>
      <PrimaryButton label={saving ? 'Saving...' : 'Save profile'} onPress={() => void save()} disabled={saving} tone="dark" />
      <View style={styles.dataControls}>
        <PrimaryButton label={dataBusy ? 'Working...' : 'Back up now'} onPress={() => void runBackup()} disabled={dataBusy} tone="dark" />
        <PrimaryButton label="Restore a backup" onPress={() => void openRestore()} disabled={dataBusy} tone="outline" />
        <PrimaryButton label={dataBusy ? 'Working...' : 'Export as JSON'} onPress={() => void exportData()} disabled={dataBusy} tone="outline" />
        <Pressable onPress={deleteData} disabled={dataBusy} style={styles.deleteButton}><AppText variant="caption" color={colors.danger}>Delete all local data</AppText></Pressable>
      </View>
      <AppText variant="small" color={colors.muted} style={styles.footer}>You can edit, back up, export, or remove these values at any time.</AppText>

      <Modal visible={backupOpen} transparent animationType="fade" onRequestClose={() => setBackupOpen(false)}>
        <View style={styles.backupBackdrop}>
          <Card style={styles.backupCard}>
            <AppText variant="title">Restore a backup</AppText>
            <AppText variant="small" color={colors.muted} style={{ marginTop: 6 }}>Automatic backups are kept for the last 7 days.</AppText>
            {backups.length ? backups.map((item) => (
              <Pressable key={item.uri} onPress={() => runRestore(item)} style={styles.backupRow}>
                <View style={{ flex: 1 }}>
                  <AppText variant="caption">{item.date}</AppText>
                  <AppText variant="small" color={colors.muted}>{Math.max(1, Math.round(item.size / 1024))} KB</AppText>
                </View>
                <AppText variant="caption" color={colors.secondary}>Restore</AppText>
              </Pressable>
            )) : <AppText variant="small" color={colors.muted} style={{ marginTop: 16 }}>No backups yet. Create one first.</AppText>}
            <Pressable onPress={() => setBackupOpen(false)} style={styles.deleteButton}><AppText variant="caption" color={colors.secondary}>Close</AppText></Pressable>
          </Card>
        </View>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  introCard: { backgroundColor: colors.calendar, shadowOpacity: 0, elevation: 0 },
  section: { marginTop: 28 },
  sectionTitle: { marginBottom: 14 },
  twoColumns: { flexDirection: 'row', gap: 12 },
  metricCard: { marginTop: 3, backgroundColor: colors.surface, shadowOpacity: 0, elevation: 0 },
  methodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  methodOption: { minHeight: 44, paddingHorizontal: 12, borderRadius: 13, backgroundColor: '#E7EDE7', alignItems: 'center', justifyContent: 'center' },
  methodSelected: { backgroundColor: colors.accent },
  footer: { textAlign: 'center', marginTop: 14 },
  backupBackdrop: { flex: 1, backgroundColor: 'rgba(15,32,28,0.45)', justifyContent: 'center', padding: 20 },
  backupCard: { padding: 18 },
  backupRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line },
  dataControls: { marginTop: 20, gap: 10 },
  deleteButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
