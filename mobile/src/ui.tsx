import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { colors, radius, shadow, spacing } from './theme';

type TextVariant = 'display' | 'title' | 'body' | 'small' | 'caption';

export function AppText({
  children,
  variant = 'body',
  color = colors.ink,
  style,
  numberOfLines,
  selectable,
}: {
  children: ReactNode;
  variant?: TextVariant;
  color?: string;
  style?: object;
  numberOfLines?: number;
  selectable?: boolean;
}) {
  const font = variant === 'display' ? 'Outfit_700Bold'
    : variant === 'title' ? 'Inter_700Bold'
      : variant === 'small' ? 'Inter_500Medium'
        : variant === 'caption' ? 'Inter_600SemiBold'
          : 'Inter_400Regular';
  const size = variant === 'display' ? 34 : variant === 'title' ? 20 : variant === 'small' ? 14 : variant === 'caption' ? 12 : 16;
  return <Text selectable={selectable} numberOfLines={numberOfLines} style={[{ color, fontFamily: font, fontSize: size, lineHeight: size * 1.3 }, style]}>{children}</Text>;
}

export function Page({ header, children, contentStyle }: { header?: ReactNode; children: ReactNode; contentStyle?: ViewStyle }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      {header ? <View style={[styles.headerSlot, { paddingTop: insets.top + 8 }]}>{header}</View> : null}
      <KeyboardAwareScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.pageContent, !header && { paddingTop: 16 + insets.top }, contentStyle]}
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {children}
      </KeyboardAwareScrollView>
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerCopy}>
        <AppText variant="display">{title}</AppText>
        {subtitle ? <AppText color={colors.muted} style={{ marginTop: 5 }}>{subtitle}</AppText> : null}
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionTitleRow}>
      <AppText variant="title">{title}</AppText>
      {action}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  tone = 'dark',
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'dark' | 'accent' | 'outline';
  style?: ViewStyle;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        tone === 'dark' && styles.buttonDark,
        tone === 'accent' && styles.buttonAccent,
        tone === 'outline' && styles.buttonOutline,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
        style,
      ]}>
      <AppText variant="caption" color={tone === 'accent' || tone === 'outline' ? colors.ink : colors.surface}>{label}</AppText>
    </Pressable>
  );
}

export function TextField({ label, error, containerStyle, ...props }: TextInputProps & { label: string; error?: string; containerStyle?: ViewStyle }) {
  return (
    <View style={[styles.fieldWrap, containerStyle]}>
      <AppText variant="caption" color={colors.secondary} style={{ marginBottom: 7 }}>{label}</AppText>
      <TextInput
        placeholderTextColor={colors.muted}
        selectionColor={colors.ink}
        {...props}
        style={[styles.input, props.multiline && styles.multiline, props.style]}
      />
      {error ? <AppText variant="small" color={colors.danger} style={{ marginTop: 5 }}>{error}</AppText> : null}
    </View>
  );
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
}: {
  items: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {items.map((item) => (
        <Pressable key={item.value} onPress={() => onChange(item.value)} style={[styles.segment, value === item.value && styles.segmentActive]}>
          <AppText variant="caption" color={value === item.value ? colors.ink : colors.muted}>{item.label}</AppText>
        </Pressable>
      ))}
    </View>
  );
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return (
    <Card style={styles.empty}>
      <View style={styles.emptyMark} />
      <AppText variant="title" style={{ marginTop: 15 }}>{title}</AppText>
      <AppText color={colors.muted} style={{ textAlign: 'center', marginTop: 7 }}>{detail}</AppText>
      {action ? <View style={{ alignSelf: 'stretch', marginTop: 16 }}>{action}</View> : null}
    </Card>
  );
}

export function SmallLink({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable onPress={onPress} hitSlop={8}><AppText variant="caption" color={colors.secondary}>{label}</AppText></Pressable>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.ground },
  scroll: { flex: 1 },
  headerSlot: { paddingHorizontal: spacing.screen, paddingBottom: 4, backgroundColor: colors.ground, zIndex: 2 },
  pageContent: { paddingHorizontal: spacing.screen, paddingTop: 16, paddingBottom: 34 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 12 },
  headerCopy: { flex: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: spacing.card, borderWidth: 1, borderColor: 'rgba(23,61,52,0.05)', shadowColor: shadow.color, shadowOpacity: shadow.opacity, shadowRadius: shadow.radius, shadowOffset: shadow.offset, elevation: shadow.elevation },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  button: { minHeight: 48, paddingHorizontal: 18, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  buttonDark: { backgroundColor: colors.ink },
  buttonAccent: { backgroundColor: colors.accent },
  buttonOutline: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  buttonDisabled: { opacity: 0.5 },
  buttonPressed: { opacity: 0.84, transform: [{ scale: 0.985 }] },
  fieldWrap: { marginBottom: 14 },
  input: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 11, borderRadius: radius.control, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: colors.ink, fontFamily: 'Inter_400Regular', fontSize: 16 },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  segmented: { flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: '#E7EDE7', marginBottom: 18 },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  segmentActive: { backgroundColor: colors.surface, shadowColor: colors.ink, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  empty: { alignItems: 'center', paddingVertical: 26 },
  emptyMark: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.calendar },
});
