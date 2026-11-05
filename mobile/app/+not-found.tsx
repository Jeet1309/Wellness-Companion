import { Link, Stack } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/src/ui';
import { colors } from '@/src/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <View style={styles.container}>
        <AppText variant="title">This screen does not exist.</AppText>

        <Link href="/" asChild>
          <Pressable accessibilityRole="button" style={styles.link}>
            <AppText variant="caption" color={colors.secondary}>Go to home screen</AppText>
          </Pressable>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  link: {
    marginTop: 15,
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
