// Light haptics for main actions. Respects the "Vibrate" setting; does nothing on the web.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

let enabled = true;
export const setHapticsEnabled = (on: boolean) => (enabled = on);
const ok = () => enabled && Platform.OS !== 'web';

/** A button or toggle was pressed. */
export const tapHaptic = () => {
  if (ok()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};
/** Something was saved or completed. */
export const successHaptic = () => {
  if (ok()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};
/** Something went wrong. */
export const errorHaptic = () => {
  if (ok()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
};
