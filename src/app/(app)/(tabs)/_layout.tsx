import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/features/shell/TabBar';

export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="calendar" />
      <Tabs.Screen name="todo" />
      <Tabs.Screen name="us" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
