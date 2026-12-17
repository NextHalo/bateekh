// Reminders: local notifications only, worked out and scheduled on this phone. No push server,
// no account and no token. Off until the person turns them on (and iOS asks permission once).
import { Platform } from 'react-native';
import { t } from './i18n';

type N = typeof import('expo-notifications');
let mod: N | null | undefined;
async function N(): Promise<N | null> {
  if (mod !== undefined) return mod;
  if (Platform.OS === 'web') return (mod = null);
  try {
    mod = await import('expo-notifications');
    mod.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch {
    mod = null;
  }
  return mod;
}

export const remindersSupported = () => Platform.OS !== 'web';

/** Asks iOS/Android for permission. True when reminders can be shown. */
export async function askPermission(): Promise<boolean> {
  const n = await N();
  if (!n) return false;
  const cur = await n.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const res = await n.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: false, allowBadge: false } });
  return res.granted;
}

export interface ReminderState {
  on: boolean;
  /** Current streak, in days. */
  streak: number;
  /** Did anything count for the streak today? */
  activeToday: boolean;
  /** Daily challenges left today (0–3). */
  challengesLeft: number;
}

/** What to schedule, as plain data (tested without a phone). Times are local. */
export function plan(s: ReminderState, now = new Date()): { id: string; at: Date; title: string; body: string }[] {
  if (!s.on) return [];
  const at = (dayOffset: number, h: number, m = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(h, m, 0, 0);
    return d;
  };
  const out: { id: string; at: Date; title: string; body: string }[] = [];
  // Tonight at 8pm, if today hasn't counted yet and there's a streak to lose.
  const tonight = at(0, 20);
  if (!s.activeToday && s.streak > 0 && tonight > now) {
    out.push({ id: 'streak', at: tonight, title: t('Keep your {n}-day streak', { n: s.streak }), body: t('Scan something, play a round or finish a challenge before midnight.') });
  } else if (s.activeToday && s.challengesLeft > 0 && tonight > now) {
    out.push({ id: 'challenges', at: tonight, title: t('{n} challenges left today', { n: s.challengesLeft }), body: t('Finish all three for a bonus challenge.') });
  }
  // Tomorrow morning: new challenges. Then a gentle nudge after 3 quiet days.
  out.push({ id: 'morning', at: at(1, 9), title: t('New challenges are ready'), body: t('Three new ones today. Your pal is waiting.') });
  out.push({ id: 'miss', at: at(3, 18), title: t('Your pal misses you'), body: t('Scan something to wake them up.') });
  return out;
}

let last = '';
/** Replaces whatever bateekh had scheduled with the current plan. Cheap to call often. */
export async function sync(s: ReminderState) {
  const n = await N();
  if (!n) return;
  const items = plan(s);
  const key = JSON.stringify(items.map((i) => [i.id, i.at.getTime(), i.title]));
  if (key === last) return;
  last = key;
  try {
    await n.cancelAllScheduledNotificationsAsync();
    if (!items.length) return;
    if (!(await n.getPermissionsAsync()).granted) return;
    for (const i of items) {
      await n.scheduleNotificationAsync({
        identifier: i.id,
        content: { title: i.title, body: i.body, data: { url: 'bateekh://home' } },
        trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: i.at },
      });
    }
  } catch {
    last = '';
  }
}
