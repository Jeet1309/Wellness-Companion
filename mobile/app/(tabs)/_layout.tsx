import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';
import { colors } from '@/src/theme';

const icons = {
  index: { ios: 'house.fill', android: 'home', web: 'home' },
  log: { ios: 'list.bullet.rectangle', android: 'list', web: 'list' },
  energy: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  chat: { ios: 'bubble.left.and.bubble.right.fill', android: 'chat', web: 'chat' },
} as const;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: 'Inter_600SemiBold', fontSize: 11, marginBottom: 4 },
        tabBarStyle: {
          height: 72,
          paddingTop: 8,
          paddingBottom: 6,
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          borderTopWidth: 1,
        },
        tabBarIcon: ({ color, size }) => {
          const name = icons[route.name as keyof typeof icons] ?? icons.index;
          return <SymbolView name={name} tintColor={color} size={size} />;
        },
      })}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="log" options={{ title: 'Log' }} />
      <Tabs.Screen name="energy" options={{ title: 'Energy' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="chat" options={{ title: 'Chat' }} />
    </Tabs>
  );
}

