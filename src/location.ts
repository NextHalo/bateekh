// Approximate area for rain reminders only. Asks "While using the app" permission when the
// person turns rain reminders on; the phone lets them choose approximate location. Coordinates are
// rounded to about 1 km and only shared with the widget, which asks Apple Weather about rain.
import { Platform } from 'react-native';
import { roughly } from './widget';

export async function roughArea(ask: boolean): Promise<{ lat: number; lon: number } | null> {
  if (Platform.OS === 'web') return null;
  try {
    const L = require('expo-location');
    const perm = ask ? await L.requestForegroundPermissionsAsync() : await L.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const p = (await L.getLastKnownPositionAsync({ maxAge: 6 * 3600e3 })) ?? (await L.getCurrentPositionAsync({ accuracy: L.Accuracy.Lowest }));
    if (!p) return null;
    return { lat: roughly(p.coords.latitude), lon: roughly(p.coords.longitude) };
  } catch {
    return null;
  }
}
