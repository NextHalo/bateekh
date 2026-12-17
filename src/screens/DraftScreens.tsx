// Community suggestions in local mode: drafts on this phone. Nothing is sent anywhere.
// The person can review them and share them through the share sheet if they choose.
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, Share, View } from 'react-native';
import { Btn, Card, Field, Header, Pill, Row, Screen, T, Switch, Empty } from '../components/ui';
import { getDb } from '../db';
import { deleteDraft, draftsExport, getDraft, listDrafts, markExported, saveDraft, type CommunityDraft, type DraftKind } from '../db/local';
import { niceError } from '../errors';
import { t } from '../i18n';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { Chip } from './ExploreScreen';

const KINDS: { k: DraftKind; label: string; hint: string }[] = [
  { k: 'correction', label: 'Correction', hint: 'Something on this product is wrong or out of date.' },
  { k: 'source', label: 'Source', hint: 'A link that shows where an ingredient comes from, or a certificate.' },
  { k: 'alternative', label: 'Alternative', hint: 'A product you’d suggest instead.' },
  { k: 'photo', label: 'Photo', hint: 'A photo of the label or certificate.' },
];
const kindLabel = (k: DraftKind) => t(KINDS.find((x) => x.k === k)?.label ?? k);
const okUrl = (u: string) => !u.trim() || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(u.trim());

export function DraftsScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [rows, setRows] = useState<CommunityDraft[] | null>(null);
  const [pick, setPick] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => {
    const db = await getDb();
    setRows(db ? await listDrafts(db) : []);
  }, []);
  useEffect(() => {
    load();
  }, [load, st.dataVersion]);

  async function share() {
    const db = await getDb();
    if (!db || !rows) return;
    const chosen = rows.filter((r) => pick.includes(r.id));
    try {
      const res = await Share.share({ message: JSON.stringify(draftsExport(chosen), null, 2) });
      if ((res as any)?.action !== Share.dismissedAction) {
        await markExported(db, chosen.map((c) => c.id));
        setPick([]);
        setMsg(t('Shared by you. Whoever receives it decides what to do with it.'));
        load();
      }
    } catch (e) {
      setMsg(niceError(e));
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('My suggestions')} onBack={nav.back} />
      <Screen style={{ paddingTop: 4 }}>
        <T>{t('Suggestions stay on this phone as drafts. Nobody sees them unless you share them yourself, and sharing doesn’t mean anyone has checked them.')}</T>
        <Btn label={t('New suggestion')} icon="plus" onPress={() => nav.go({ name: 'draft' })} />
        {rows?.length === 0 && <Empty title={t('No suggestions yet. Open a product and tap “Suggest a change”.')} />}
        {rows && rows.length > 0 && (
          <Card style={{ padding: 0, gap: 0 }}>
            {rows.map((r) => (
              <Row
                key={r.id}
                icon={r.kind === 'photo' ? 'image' : r.kind === 'alternative' ? 'refresh' : r.kind === 'source' ? 'search' : 'edit'}
                title={`${kindLabel(r.kind)}: ${r.product_name || t('No product')}`}
                detail={r.status === 'exported' ? t('Shared by you') : t('Draft')}
                onPress={() => nav.go({ name: 'draft', id: r.id })}
                right={<Switch value={pick.includes(r.id)} onValueChange={(v) => setPick(v ? [...pick, r.id] : pick.filter((x) => x !== r.id))} accessibilityLabel={t('Select {x}', { x: r.product_name ?? '' })} />}
              />
            ))}
          </Card>
        )}
        {rows && rows.length > 0 && <Btn label={pick.length ? t('Share {n} selected', { n: pick.length }) : t('Select suggestions to share')} icon="share" kind="secondary" disabled={!pick.length} onPress={share} />}
        {msg && <T v="small">{msg}</T>}
      </Screen>
    </View>
  );
}

export function DraftScreen({ nav, id, scanId }: { nav: Nav; id?: string; scanId?: string }) {
  const st = useStore();
  const scan = scanId ? st.history.find((h) => h.id === scanId) : undefined;
  const [d, setD] = useState<Partial<CommunityDraft> & { kind: DraftKind }>({
    kind: 'correction',
    product_name: scan?.name ?? '',
    brand: scan?.brand ?? '',
    barcode: scan?.barcode ?? '',
    note: '',
    source_url: '',
    alternative: '',
    photo_uri: null,
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const db = await getDb();
      const r = db && (await getDraft(db, id));
      if (r) setD(r);
    })();
  }, [id]);

  const set = (p: Partial<CommunityDraft>) => {
    setSaved(false);
    setD({ ...d, ...p });
  };
  const ready =
    !!(d.product_name ?? '').trim() &&
    okUrl(d.source_url ?? '') &&
    (d.kind === 'photo' ? !!d.photo_uri : d.kind === 'alternative' ? !!(d.alternative ?? '').trim() : d.kind === 'source' ? !!(d.source_url ?? '').trim() : !!(d.note ?? '').trim());

  async function choosePhoto() {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, exif: false });
      if (!r.canceled && r.assets?.[0]) set({ photo_uri: r.assets[0].uri });
    } catch (e) {
      setMsg(niceError(e));
    }
  }

  async function save() {
    setMsg(null);
    try {
      const db = await getDb();
      if (!db) throw new Error(t('Storage isn’t available on this device.'));
      const nid = await saveDraft(db, { ...d, product_key: d.product_key ?? (scan ? `scan:${scan.id}` : null), source_url: (d.source_url ?? '').trim() || null, alternative: (d.alternative ?? '').trim() || null });
      setD({ ...d, id: nid });
      setSaved(true);
      st.bumpData();
    } catch (e) {
      setMsg(niceError(e));
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Header
        title={t('Suggest a change')}
        onBack={nav.back}
        right={
          d.id ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Delete')}
              onPress={async () => {
                const db = await getDb();
                if (db && d.id) await deleteDraft(db, d.id);
                st.bumpData();
                nav.back();
              }}
            >
              <T v="small" style={{ color: colors.haramText }}>{t('Delete')}</T>
            </Pressable>
          ) : undefined
        }
      />
      <Screen style={{ paddingTop: 4 }}>
        {d.status === 'exported' && <Pill label={t('Shared by you')} shadow={false} />}
        <T v="label">{t('What kind of suggestion?')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {KINDS.map((k) => (
            <Chip key={k.k} label={t(k.label)} on={d.kind === k.k} onPress={() => set({ kind: k.k })} />
          ))}
        </View>
        <T v="small">{t(KINDS.find((k) => k.k === d.kind)!.hint)}</T>

        <Field label={t('Product name')} value={d.product_name ?? ''} onChangeText={(v) => set({ product_name: v })} />
        <Field label={t('Brand (optional)')} value={d.brand ?? ''} onChangeText={(v) => set({ brand: v })} />
        <Field label={t('Barcode (optional)')} value={d.barcode ?? ''} onChangeText={(v) => set({ barcode: v.replace(/\D/g, '') })} keyboardType="number-pad" />
        {d.kind === 'alternative' && <Field label={t('Suggested product')} value={d.alternative ?? ''} onChangeText={(v) => set({ alternative: v })} />}
        <Field label={d.kind === 'source' ? t('Link') : t('Link (optional)')} value={d.source_url ?? ''} onChangeText={(v) => set({ source_url: v })} autoCapitalize="none" keyboardType="url" placeholder="https://" />
        {!okUrl(d.source_url ?? '') && <T v="small" style={{ color: colors.haramText }}>{t('That doesn’t look like a web link.')}</T>}
        <Field label={d.kind === 'correction' ? t('What’s wrong?') : t('Note (optional)')} value={d.note ?? ''} onChangeText={(v) => set({ note: v })} multiline />
        <View style={{ gap: 8 }}>
          <Btn label={d.photo_uri ? t('Change photo') : t('Add a photo')} icon="image" kind="secondary" small onPress={choosePhoto} />
          {d.photo_uri && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Image source={{ uri: d.photo_uri }} style={{ width: 72, height: 72, borderRadius: 12 }} accessibilityLabel={t('Your photo')} />
              <Btn label={t('Remove')} kind="secondary" small onPress={() => set({ photo_uri: null })} />
            </View>
          )}
          {d.photo_uri && <T v="small">{t('The photo stays on your phone. Sharing your suggestions only says that there is one.')}</T>}
        </View>
        <Card tint={colors.soft}>
          <T v="small">{t('This is saved as a draft on your phone. It isn’t sent to bateekh or anyone else.')}</T>
        </Card>
        {msg && <T v="bodyBold" style={{ color: colors.haramText }}>{msg}</T>}
        {saved && <T v="bodyBold" style={{ color: colors.halalText }}>{t('Draft saved.')}</T>}
        <Btn label={t('Save draft')} disabled={!ready} onPress={save} />
        <Btn label={t('All my suggestions')} kind="secondary" small onPress={() => nav.replace({ name: 'drafts' })} />
        <View style={{ height: 8 }} />
      </Screen>
    </View>
  );
}
