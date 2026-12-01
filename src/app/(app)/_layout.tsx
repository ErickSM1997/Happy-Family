import { Stack } from 'expo-router';

export const unstable_settings = { anchor: '(tabs)' };

/** Criar e editar acontecem em folhas que sobem de baixo (decisão 13). */
const SHEET = { presentation: 'formSheet' as const, sheetGrabberVisible: true, sheetAllowedDetents: [1], sheetCornerRadius: 28 };

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="event/[id]" options={{ ...SHEET, sheetAllowedDetents: [0.75, 1] }} />
      <Stack.Screen name="event/edit" options={SHEET} />
      <Stack.Screen name="category/edit" options={SHEET} />
      <Stack.Screen name="task/[id]" options={{ ...SHEET, sheetAllowedDetents: [0.75, 1] }} />
      <Stack.Screen name="task/edit" options={SHEET} />
      <Stack.Screen name="list/[id]" />
      <Stack.Screen name="list/edit" options={SHEET} />
      <Stack.Screen name="list/item" options={SHEET} />
      <Stack.Screen name="create" options={{ ...SHEET, sheetAllowedDetents: [0.6, 1] }} />
      <Stack.Screen name="poll/new" options={SHEET} />
      <Stack.Screen name="idea/new" options={SHEET} />
      <Stack.Screen name="plan/schedule" options={SHEET} />
      <Stack.Screen name="note/new" options={SHEET} />
      <Stack.Screen name="know/edit" options={SHEET} />
      <Stack.Screen name="story/edit" options={SHEET} />
      <Stack.Screen name="task/log" options={SHEET} />
    </Stack>
  );
}
