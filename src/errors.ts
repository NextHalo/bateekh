// Turns any error into a short, friendly message. Technical details (database errors, codes,
// server names) are never shown to people: they only help someone trying to break in.
import { t } from './i18n';

export function niceError(e: unknown): string {
  const m = String((e as any)?.message ?? e ?? '');
  if ((e as any)?.name === 'NetError') {
    const k = (e as any).kind;
    if (k === 'disabled') return t('Online lookups are off. You can turn them on in Settings.');
    if (k === 'throttled') return t('Too many tries. Please wait a few minutes and try again.');
    if (k === 'not-found') return t('Nothing was found.');
    if (k === 'cancelled') return t('Stopped.');
    if (k === 'service') return t('The service isn’t answering right now. Try again later.');
  }
  if (/network|fetch|timed? ?out|abort|offline/i.test(m)) return t('No connection. Check your internet and try again.');
  if (/daily limit/i.test(m)) return t('Daily limit reached. Try again tomorrow.');
  if (/invite code not found/i.test(m)) return t('That invite code wasn’t found.');
  if (/circle is full/i.test(m)) return t('This family circle is full (6 people).');
  if (/too many|rate limit|429/i.test(m)) return t('Too many tries. Please wait a few minutes and try again.');
  if (/sign in first|not signed in|sign in to/i.test(m)) return t('Please sign in first.');
  return t('Please try again in a moment.');
}
