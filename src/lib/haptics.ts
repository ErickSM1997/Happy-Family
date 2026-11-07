import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Vibrações leves; na web não fazem nada. */
export const haptics = {
  success() {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  },
  selection() {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
  },
  warning() {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => undefined);
  },
};
