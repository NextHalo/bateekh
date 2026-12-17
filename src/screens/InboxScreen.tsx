// Changes to watched products, newest first. Each item says what changed and when it was seen.
import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { Btn, Card, Header, Pill, T, Empty } from '../components/ui';
import { t } from '../i18n';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { STATE_LABEL } from '../assess';
import { VERDICT_WORD, type HalalVerdict } from '../halal/verdict';
import { inbox, markReviewed, unwatch, watched, type WatchEvent } from '../watch';

function describe(e: WatchEvent): string {
  switch (e.field) {
    case 'ingredients':
      return t('The ingredient list changed. Check it again before buying.');
    case 'state':
      return t('Ingredient result changed: {a} → {b}', { a: t(STATE_LABEL[e.old as keyof typeof STATE_LABEL] ?? String(e.old ?? '?')), b: t(STATE_LABEL[e.new as keyof typeof STATE_LABEL] ?? String(e.new)) });
    case 'flagged':
      return t('An ingredient on your avoid list is now included.');
    case 'boycott':
      return e.new === 'listed' ? t('The brand now matches a boycott list.') : t('The brand no longer matches a boycott list.');
    case 'owner':
      return t('The owner company listed changed to "{x}".', { x: String(e.new) });
    case 'halal':
      return t('Halal check changed: {a} → {b}', { a: t(VERDICT_WORD[e.old as HalalVerdict] ?? String(e.old ?? '?')), b: t(VERDICT_WORD[e.new as HalalVerdict] ?? String(e.new)) });
    case 'halalLabel':
      return e.new ? t('A halal label is now listed for this product (not verified by bateekh).') : t('The halal label is no longer listed for this product.');
  }
}

export function InboxScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [items, setItems] = useState<WatchEvent[]>([]);
  const [list, setList] = useState<Awaited<ReturnType<typeof watched>>>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = async () => {
    if (!st.db) return;
    setItems(await inbox(st.db));
    setList(await watched(st.db));
  };
  useEffect(() => {
    load();
  }, [st.db]);

  async function refresh() {
    setBusy(true);
    setNote(null);
    const n = await st.refreshWatch(true);
    await load();
    setNote(!st.network ? t('Online lookups are off. You can turn them on in Settings.') : n ? t('{n} new changes', { n }) : t('No new changes.'));
    setBusy(false);
  }
  async function readAll() {
    if (!st.db) return;
    await markReviewed(st.db);
    st.recountInbox();
    load();
  }

  return (
    <>
      <Header title={t('Watched products')} onBack={nav.back} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} refreshControl={<RefreshControl refreshing={busy} onRefresh={refresh} />}>
        {!st.db && <T>{t('Watching needs the on-phone database, which couldn’t open. Restart the app to try again.')}</T>}
        {list.length === 0 && items.length === 0 ? (
          <Empty
            title={t('Nothing watched yet')}
            text={t('Open a product you’ve scanned and tap “Watch for changes”. bateekh checks it about twice a day while the app is open, and tells you if the recipe or the halal verdict changes.')}
            action={{ label: t('Scan a product'), icon: 'scan', onPress: () => nav.go({ name: 'scan' }) }}
          />
        ) : (
          <>
        <T>{t('bateekh checks watched products about twice a day when the app is open and online lookups are on.')}</T>
        <Btn small kind="secondary" icon="refresh" label={t('Check now')} busy={busy} onPress={refresh} />
        {note && <T v="small">{note}</T>}

        <T v="label">{t('Changes')}</T>
        {items.length === 0 && <T v="small">{t('No changes yet.')}</T>}
        {items.map((e) => (
          <Card key={e.id} tint={e.reviewed ? undefined : colors.doubtBg}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <T v="bodyBold" style={{ flex: 1 }}>{e.name ?? t('A watched product')}</T>
              {!e.reviewed && <Pill label={t('New')} />}
            </View>
            <T>{describe(e)}</T>
            <T v="small">{new Date(e.at).toLocaleDateString()}</T>
          </Card>
        ))}
        {items.some((e) => !e.reviewed) && <Btn small kind="secondary" label={t('Mark all as read')} onPress={readAll} />}

        <T v="label">{t('Watching')}</T>
        {list.map((w) => (
          <Card key={w.product_key}>
            <T v="bodyBold">{w.name ?? w.barcode}</T>
            <T v="small">
              {w.last_checked ? t('Last checked {d}', { d: new Date(w.last_checked).toLocaleDateString() }) : t('Not checked yet')}
              {w.last_error ? ' · ' + t('last check failed, will retry') : ''}
            </T>
            <Btn small kind="secondary" label={t('Stop watching')} onPress={async () => { if (st.db) { await unwatch(st.db, w.product_key); load(); } }} />
          </Card>
        ))}
          </>
        )}
      </ScrollView>
    </>
  );
}
