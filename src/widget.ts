// Shares the few settings the home screen widget needs through the App Group, then asks iOS to
// redraw it. Only on iPhone builds that include the widget; elsewhere this does nothing.
import { Platform } from 'react-native';

export const APP_GROUP = 'group.com.getbateekh.app';
/**
 * The widget is switched off until its Apple signing is set up (docs/WIDGET.md). To bring it back:
 * set this to true, add "@bacons/apple-targets" to the plugins in app.json and the App Group to
 * ios.entitlements.
 */
export const WIDGET_ON = false;

let storage: { set: (k: string, v: string | number | undefined) => void } | null | undefined;
let reload: (() => void) | null = null;

function store() {
  if (storage !== undefined) return storage;
  storage = null;
  if (Platform.OS !== 'ios' || !WIDGET_ON) return storage;
  try {
    const { ExtensionStorage } = require('@bacons/apple-targets');
    storage = new ExtensionStorage(APP_GROUP);
    reload = () => ExtensionStorage.reloadWidget();
  } catch {
    storage = null;
  }
  return storage;
}

export interface WidgetSettings {
  seed: number;
  rainOn: boolean;
  /** Rounded to about 1 km; only kept while rain reminders are on. */
  lat: number | null;
  lon: number | null;
}

export function syncWidget(s: WidgetSettings) {
  const st = store();
  if (!st) return;
  try {
    st.set('words.seed', s.seed);
    st.set('rain.on', s.rainOn ? 1 : 0);
    st.set('rain.lat', s.rainOn && s.lat != null ? String(s.lat) : undefined);
    st.set('rain.lon', s.rainOn && s.lon != null ? String(s.lon) : undefined);
    reload?.();
  } catch {}
}

/** Approximate area: two decimal places is roughly 1 km, enough for "is it raining here". */
export const roughly = (x: number) => Math.round(x * 100) / 100;
