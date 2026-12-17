// My Pantry: what you have (Products), what you need (Lists) and what you've checked (History).
import * as DocumentPicker from 'expo-document-picker';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import {
  addListItem, addToPantry, archiveList, createList, getList, getPantryItem, latestPrices, latestScanFor, listItems, listPantry, lists as allLists, moveListItem,
  removeFromPantry, removeListItem, renameList, repeatList, restoreListItem, setChecked, undoRemoveFromPantry, updateListItem, updatePantry,
  type ListItem, type PantryItem,
} from '../db/repo';
import { Icon } from '../components/Icon';
import { Btn, Card, Field, Header, Pill, RoundBtn, Row, Screen, T, Toast, Switch } from '../components/ui';
import { niceError } from '../errors';
import { t } from '../i18n';
import { exportListFile, listShareText, parseListFile, planImport, type DuplicateChoice, type Parsed } from '../listfile';
import { formatMinor } from '../money';
import type { Nav, PantrySegment } from '../nav';
import { ATTENTION_LABEL, attentionOf, cleanDate, daysUntil, type Attention } from '../pantry';
import type { ScanRecord } from '../scan';
import { useStore } from '../store';
import { colors } from '../theme';
import { isWatched, unwatch, watch } from '../watch';
import { XP } from '../game';
import { gate, underLimit } from '../gate';
import { halalOf } from '../halal/verdict';
import { recommend, savingFor, type Suggestion } from '../recommend';
import { assessmentOf, boycottMatchOf } from '../scan';
import { parseQuantity } from '../units';
import { productKeyOf } from '../db/repo';
import { ScanRow } from './HistoryScreen';
import { Chip } from './ExploreScreen';

const SEGMENTS: { id: PantrySegment; label: string }[] = [
  { id: 'products', label: 'Products' },
  { id: 'lists', label: 'Lists' },
  { id: 'history', label: 'History' },
];

export function PantryScreen({ nav, segment }: { nav: Nav; segment?: PantrySegment }) {
  const [seg, setSeg] = useState<PantrySegment>(segment ?? 'products');
  useEffect(() => {
    if (segment) setSeg(segment);
  }, [segment]);
  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="h1" accessibilityRole="header">{t('My Pantry')}</T>
          <Btn label={t('Ask')} icon="chat" kind="secondary" small onPress={() => nav.go({ name: 'ask' })} />
        </View>
        <View style={s.segments} accessibilityRole="tablist">
          {SEGMENTS.map((x) => (
            <Pressable key={x.id} accessibilityRole="tab" accessibilityState={{ selected: seg === x.id }} onPress={() => setSeg(x.id)} style={[s.segment, seg === x.id && s.segmentOn]}>
              <T v="bodyBold" style={{ color: seg === x.id ? colors.cream : colors.ink }} numberOfLines={1}>{t(x.label)}</T>
            </Pressable>
          ))}
        </View>
      </View>
      {/* Each segment stays mounted so its scroll and filters survive switching. */}
      <View style={[{ flex: 1 }, seg !== 'products' && s.hidden]}><ProductsSegment nav={nav} /></View>
      <View style={[{ flex: 1 }, seg !== 'lists' && s.hidden]}><ListsSegment nav={nav} /></View>
      <View style={[{ flex: 1 }, seg !== 'history' && s.hidden]}><HistorySegment nav={nav} /></View>
    </View>
  );
}

// ---------- Products ----------

type PFilter = 'all' | 'attention' | 'favourites';

function usePantry() {
  const st = useStore();
  const [items, setItems] = useState<PantryItem[]>([]);
  const [records, setRecords] = useState<Map<string, ScanRecord | null>>(new Map());
  const load = useCallback(async () => {
    if (!st.db) return;
    const list = await listPantry(st.db);
    const recs = new Map<string, ScanRecord | null>();
    for (const i of list) recs.set(i.product_key, await latestScanFor(st.db, i.product_key));
    setItems(list);
    setRecords(recs);
  }, [st.db]);
  useEffect(() => {
    load();
  }, [load, st.dataVersion, st.avoidAll.length]);
  return { items, records, load };
}

function ProductsSegment({ nav }: { nav: Nav }) {
  const st = useStore();
  const { items, records, load } = usePantry();
  const [filter, setFilter] = useState<PFilter>('all');
  const [cat, setCat] = useState<string | null>(null);
  const [select, setSelect] = useState<Set<string> | null>(null);
  const [toast, setToast] = useState<{ text: string; undo: string[] } | null>(null);

  const att = useMemo(() => new Map(items.map((i) => [i.id, attentionOf(i, records.get(i.product_key) ?? null, { avoid: st.avoidAll })])), [items, records]);
  const needs = items.filter((i) => (att.get(i.id) ?? []).length > 0);
  const cats = [...new Set(items.map((i) => i.category).filter(Boolean) as string[])].sort();
  const shown = items.filter((i) => (filter === 'attention' ? (att.get(i.id) ?? []).length > 0 : filter === 'favourites' ? !!i.favourite : true) && (!cat || i.category === cat));

  if (!st.db) return <Screen><Card><T>{t('Your pantry needs the on-phone database, which couldn’t open. Restart the app to try again.')}</T></Card></Screen>;

  async function removeSelected(ids: string[]) {
    for (const id of ids) await removeFromPantry(st.db!, id);
    setSelect(null);
    st.bumpData();
    setToast({ text: ids.length === 1 ? t('Removed from your pantry') : t('{n} removed from your pantry', { n: ids.length }), undo: ids });
  }
  async function undo() {
    if (!toast) return;
    for (const id of toast.undo) await undoRemoveFromPantry(st.db!, id);
    setToast(null);
    st.bumpData();
  }
  async function addSelectedToList() {
    const ids = [...(select ?? [])];
    const ls = await allLists(st.db!);
    const listId = ls[0]?.id ?? (await createList(st.db!, t('Shopping list')));
    for (const i of items.filter((x) => ids.includes(x.id))) await addListItem(st.db!, listId, { label: i.name || t('Product'), productKey: i.product_key });
    setSelect(null);
    st.bumpData();
    setToast({ text: t('Added {n} to "{x}"', { n: ids.length, x: ls[0]?.name ?? t('Shopping list') }), undo: [] });
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen style={{ paddingTop: 12 }} onRefresh={load}>
        {items.length === 0 ? (
          <Card>
            <T v="h3">{t('Nothing saved yet')}</T>
            <T>{t('Save products you buy often, so you can find them again offline and see when something changes.')}</T>
            <AddWays nav={nav} />
          </Card>
        ) : (
          <>
            {needs.length > 0 && (
              <Pressable accessibilityRole="button" onPress={() => setFilter('attention')}>
                <Card tint={colors.doubtBg}>
                  <T v="bodyBold">{needs.length === 1 ? t('1 item needs a look') : t('{n} items need a look', { n: needs.length })}</T>
                  <T v="small">{summarise(needs.flatMap((i) => att.get(i.id) ?? []))}</T>
                </Card>
              </Pressable>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <Chip label={t('All') + ` (${items.length})`} on={filter === 'all' && !cat} onPress={() => (setFilter('all'), setCat(null))} />
              <Chip label={t('Needs a look') + ` (${needs.length})`} on={filter === 'attention'} onPress={() => setFilter('attention')} />
              <Chip label={t('Favourites')} on={filter === 'favourites'} onPress={() => setFilter('favourites')} />
              {cats.map((c) => <Chip key={c} label={t(c)} on={cat === c} onPress={() => setCat(cat === c ? null : c)} />)}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T v="small">{t('{n} shown', { n: shown.length })}</T>
              <Pressable accessibilityRole="button" onPress={() => setSelect(select ? null : new Set())} style={s.link}>
                <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{select ? t('Cancel') : t('Select')}</T>
              </Pressable>
            </View>
            {shown.map((i) => (
              <PantryRow
                key={i.id}
                item={i}
                attention={att.get(i.id) ?? []}
                selected={select ? select.has(i.id) : undefined}
                onPress={() => {
                  if (select) {
                    const n = new Set(select);
                    n.has(i.id) ? n.delete(i.id) : n.add(i.id);
                    setSelect(n);
                  } else nav.go({ name: 'pantryItem', id: i.id });
                }}
              />
            ))}
            {!select && (
              <Card tint={colors.soft}>
                <T v="bodyBold">{t('Add to your pantry')}</T>
                <AddWays nav={nav} />
              </Card>
            )}
          </>
        )}
      </Screen>
      {select && select.size > 0 && (
        <View style={s.bar}>
          <Btn small kind="secondary" icon="list" label={t('Add to list')} onPress={addSelectedToList} />
          <Btn small kind="danger" icon="trash" label={t('Remove ({n})', { n: select.size })} onPress={() => removeSelected([...select])} />
        </View>
      )}
      {toast && <UndoToast text={toast.text} onUndo={toast.undo.length ? undo : undefined} onDone={() => setToast(null)} />}
    </View>
  );
}

function summarise(a: Attention[]) {
  const counts = new Map<Attention, number>();
  for (const x of a) counts.set(x, (counts.get(x) ?? 0) + 1);
  return [...counts].map(([k, n]) => `${t(ATTENTION_LABEL[k])}: ${n}`).join(' · ');
}

function AddWays({ nav }: { nav: Nav }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      <Btn small kind="secondary" icon="scan" label={t('Scan')} onPress={() => nav.go({ name: 'scan' })} />
      <Btn small kind="secondary" icon="search" label={t('Search')} onPress={() => nav.go({ name: 'explore' })} />
      <Btn small kind="secondary" icon="edit" label={t('Type it in')} onPress={() => nav.go({ name: 'manual' })} />
      <Btn small kind="secondary" icon="history" label={t('From your scans')} onPress={() => nav.go({ name: 'pantry', segment: 'history' })} />
    </View>
  );
}

function PantryRow({ item, attention, selected, onPress }: { item: PantryItem; attention: Attention[]; selected?: boolean; onPress: () => void }) {
  const d = item.expiry ? daysUntil(item.expiry) : null;
  return (
    <Pressable
      accessibilityRole={selected === undefined ? 'button' : 'checkbox'}
      accessibilityState={selected === undefined ? undefined : { checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && { transform: [{ translateY: 2 }] }]}
    >
      {selected !== undefined && <View style={[s.box, selected && { backgroundColor: colors.green }]}>{selected && <Icon name="check" size={16} color={colors.onFill} stroke={3} />}</View>}
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {!!item.favourite && <Icon name="star" size={16} color={colors.ink} />}
          <T v="bodyBold" numberOfLines={2} style={{ flex: 1 }}>{item.name || t('Product')}</T>
        </View>
        <T v="small" numberOfLines={1}>
          {[item.brand, `× ${item.quantity}${item.unit ? ' ' + item.unit : ''}`, d != null ? (d < 0 ? t('date passed') : t('{n} days left', { n: d })) : null].filter(Boolean).join(' · ')}
        </T>
        {attention.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {attention.map((a) => <Pill key={a} label={'! ' + t(ATTENTION_LABEL[a])} bg={a === 'listed' || a === 'expired' ? colors.haramBg : colors.doubtBg} fg={a === 'listed' || a === 'expired' ? colors.haramText : colors.doubtText} shadow={false} />)}
          </View>
        )}
      </View>
      {selected === undefined && <Icon name="chevron" size={18} color={colors.muted} />}
    </Pressable>
  );
}

function UndoToast({ text, onUndo, onDone }: { text: string; onUndo?: () => void; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, 6000);
    return () => clearTimeout(id);
  }, [text]);
  return (
    <View style={s.toast} accessibilityLiveRegion="polite">
      <T v="bodyBold" style={{ color: colors.cream, flex: 1 }}>{text}</T>
      {onUndo && (
        <Pressable accessibilityRole="button" onPress={onUndo} style={s.link}>
          <T v="bodyBold" style={{ color: colors.gold, textDecorationLine: 'underline' }}>{t('Undo')}</T>
        </Pressable>
      )}
    </View>
  );
}

// ---------- Pantry item ----------

export function PantryItemScreen({ nav, id }: { nav: Nav; id: string }) {
  const st = useStore();
  const [item, setItem] = useState<PantryItem | null>(null);
  const [rec, setRec] = useState<ScanRecord | null>(null);
  const [watching, setWatching] = useState(false);
  const [form, setForm] = useState({ quantity: '1', unit: '', category: '', expiry: '', low: '', notes: '', swap: '' });
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!st.db) return;
    (async () => {
      const i = await getPantryItem(st.db!, id);
      setItem(i);
      if (!i) return;
      const r = await latestScanFor(st.db!, i.product_key);
      setRec(r);
      setWatching(await isWatched(st.db!, i.product_key));
      setForm({ quantity: String(i.quantity), unit: i.unit ?? '', category: i.category ?? '', expiry: i.expiry ?? '', low: i.low_stock != null ? String(i.low_stock) : '', notes: i.notes ?? '', swap: i.preferred_swap ?? '' });
    })();
  }, [id, st.db]);

  if (!item) return <View style={{ flex: 1 }}><Header title={t('Product')} onBack={nav.back} /></View>;

  async function save() {
    const q = Number(form.quantity.replace(',', '.'));
    const low = form.low.trim() ? Number(form.low.replace(',', '.')) : null;
    const expiry = cleanDate(form.expiry);
    if (!(q >= 0)) return setMsg(t('Quantity must be a number.'));
    if (low != null && !(low >= 0)) return setMsg(t('Running-low level must be a number.'));
    if (form.expiry.trim() && !expiry) return setMsg(t('Write the date as year-month-day, e.g. 2027-03-31.'));
    await updatePantry(st.db!, id, { quantity: q, unit: form.unit.trim() || null, category: form.category.trim() || null, expiry, low_stock: low, notes: form.notes.trim().slice(0, 500) || null, preferred_swap: form.swap.trim().slice(0, 120) || null });
    st.bumpData();
    setMsg(t('Saved.'));
  }
  const f = (k: keyof typeof form) => (v: string) => setForm((x) => ({ ...x, [k]: v }));

  return (
    <View style={{ flex: 1 }}>
      <Header title={item.name || t('Product')} onBack={nav.back} />
      <Screen>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {rec && <Btn small kind="secondary" icon="search" label={t('See the result')} onPress={() => nav.go({ name: 'result', id: rec.id })} />}
          <Btn
            small
            kind={item.favourite ? 'green' : 'secondary'}
            icon="star"
            label={item.favourite ? t('Favourite') : t('Mark as favourite')}
            onPress={async () => {
              await updatePantry(st.db!, id, { favourite: item.favourite ? 0 : 1 });
              setItem({ ...item, favourite: item.favourite ? 0 : 1 });
              st.bumpData();
            }}
          />
        </View>
        <Card>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Field label={t('Quantity')} value={form.quantity} onChangeText={f('quantity')} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field label={t('Unit (optional)')} value={form.unit} onChangeText={f('unit')} placeholder={t('e.g. packs')} /></View>
          </View>
          <Field label={t('Category (optional)')} value={form.category} onChangeText={f('category')} />
          <Field label={t('Best before (optional)')} value={form.expiry} onChangeText={f('expiry')} placeholder="2027-03-31" autoCapitalize="none" />
          <Field label={t('Tell me when I have this many or fewer (optional)')} value={form.low} onChangeText={f('low')} keyboardType="decimal-pad" />
          <Field label={t('Preferred swap (optional)')} value={form.swap} onChangeText={f('swap')} placeholder={t('A product you’d rather buy')} />
          <Field label={t('Notes (only on this phone, never shared)')} value={form.notes} onChangeText={f('notes')} multiline />
          {msg && <T v="bodyBold">{msg}</T>}
          <Btn label={t('Save')} onPress={save} />
        </Card>
        {rec?.barcode && !rec.barcode.startsWith('demo-') && (
          <Card>
            <Row
              icon="bolt"
              title={t('Watch for changes')}
              right={
                <Switch
                  value={watching}
                  accessibilityLabel={t('Watch for changes')}
                  onValueChange={async (on) => {
                    if (on) await watch(st.db!, rec);
                    else await unwatch(st.db!, item.product_key);
                    setWatching(on);
                  }}
                />
              }
            />
          </Card>
        )}
        <Btn
          kind="danger"
          icon="trash"
          label={t('Remove from pantry')}
          onPress={async () => {
            await removeFromPantry(st.db!, id);
            st.bumpData();
            nav.back();
          }}
        />
      </Screen>
    </View>
  );
}

// ---------- Lists ----------

function ListsSegment({ nav }: { nav: Nav }) {
  const st = useStore();
  const [ls, setLs] = useState<Awaited<ReturnType<typeof allLists>>>([]);
  const [name, setName] = useState('');
  const [importing, setImporting] = useState(false);
  useEffect(() => {
    if (st.db) allLists(st.db).then(setLs);
  }, [st.db, st.dataVersion]);
  if (!st.db) return <Screen><Card><T>{t('Lists need the on-phone database, which couldn’t open. Restart the app to try again.')}</T></Card></Screen>;
  return (
    <Screen style={{ paddingTop: 12 }}>
      <Card>
        <Field label={t('New list')} value={name} onChangeText={setName} placeholder={t('e.g. Weekly shop')} />
        <Btn
          small
          icon="list"
          label={t('Create list')}
          disabled={!name.trim()}
          onPress={async () => {
            if (!gate(nav, 'list-limit', await underLimit(st.db!, 'lists'))) return;
            const id = await createList(st.db!, name);
            setName('');
            st.bumpData();
            nav.go({ name: 'list', id });
          }}
        />
      </Card>
      {ls.map((l) => (
        <Pressable key={l.id} accessibilityRole="button" onPress={() => nav.go({ name: 'list', id: l.id })}>
          <Card>
            <T v="bodyBold">{l.name}</T>
            <View style={s.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: l.total || 1, now: l.done }}>
              <View style={[s.progressFill, { width: `${l.total ? Math.round((l.done / l.total) * 100) : 0}%` }]} />
            </View>
            <T v="small">{t('{a} of {b} ticked', { a: l.done, b: l.total })}</T>
          </Card>
        </Pressable>
      ))}
      {ls.length === 0 && <T v="small">{t('No lists yet.')}</T>}
      <Btn small kind="secondary" icon="inbox" label={t('Import a shared list')} onPress={() => setImporting(true)} />
      {importing && <ImportList onDone={(id) => (setImporting(false), st.bumpData(), id && nav.go({ name: 'list', id }))} />}
      <T v="small">{t('Lists live on this phone. Sharing sends a copy; nothing syncs between phones.')}</T>
    </Screen>
  );
}

const IMPORT_MSG: Record<string, string> = {
  'not-json': 'That isn’t a bateekh list file.',
  'not-a-list': 'That isn’t a bateekh list file.',
  'newer-version': 'This list was made by a newer version of bateekh. Update the app and try again.',
  empty: 'The file has no usable items.',
  'too-big': 'That file is too big.',
};

/** Paste or pick a list file, preview it, choose what to do with duplicates, then import. */
function ImportList({ listId, onDone }: { listId?: string; onDone: (id?: string) => void }) {
  const st = useStore();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [choice, setChoice] = useState<DuplicateChoice>('add-quantity');
  const [existing, setExisting] = useState<ListItem[]>([]);
  useEffect(() => {
    if (listId && st.db) listItems(st.db, listId).then(setExisting);
  }, [listId]);
  const read = (v: string) => {
    const p = parseListFile(v);
    if (p.ok) {
      setParsed(p);
      setErr(null);
    } else {
      setParsed(null);
      setErr(t(IMPORT_MSG[p.error]));
    }
  };
  async function pick() {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (r.canceled || !r.assets?.[0]) return;
      const a = r.assets[0];
      if ((a.size ?? 0) > 1_000_000) return setErr(t(IMPORT_MSG['too-big']));
      const v = a.file ? await a.file.text() : await (await fetch(a.uri)).text();
      setText(v.slice(0, 2000));
      read(v);
    } catch {
      setErr(t('Couldn’t read that file.'));
    }
  }
  const ex = existing.map((e) => ({ id: e.id, label: e.label, quantity: e.quantity, unit: e.unit, barcode: e.product_key?.startsWith('b:') ? e.product_key.slice(2).split('|')[0] : null }));
  const plan = parsed ? planImport(ex, parsed.items, choice) : null;
  async function run() {
    if (!parsed || !plan || !st.db) return;
    const id = listId ?? (await createList(st.db, parsed.name));
    await st.db.tx(async () => {
      for (const b of plan.bump) await updateListItem(st.db!, b.id, { quantity: b.quantity });
      for (const it of plan.add) await addListItem(st.db!, id, { label: it.label, quantity: it.quantity, unit: it.unit, productKey: it.barcode ? `b:${it.barcode}||` : null });
    });
    onDone(id);
  }
  return (
    <Card tint={colors.soft}>
      <T v="bodyBold">{t('Import a shared list')}</T>
      <Btn small kind="secondary" icon="box" label={t('Choose a file')} onPress={pick} />
      <Field label={t('Or paste it here')} value={text} onChangeText={(v) => (setText(v), v.trim() ? read(v) : (setParsed(null), setErr(null)))} multiline />
      {err && <T v="bodyBold" style={{ color: colors.haramText }}>{err}</T>}
      {parsed && plan && (
        <>
          <T v="bodyBold">{t('"{x}": {n} items', { x: parsed.name, n: parsed.items.length })}</T>
          {parsed.exportedAt && <T v="small">{t('Shared on {d}', { d: new Date(parsed.exportedAt).toLocaleDateString() })}</T>}
          {parsed.skipped > 0 && <T v="small">{t('{n} rows couldn’t be read and will be skipped.', { n: parsed.skipped })}</T>}
          <T v="small" numberOfLines={5}>{parsed.items.map((i) => i.label).join(' · ')}</T>
          {listId && plan.duplicates > 0 && (
            <>
              <T v="bodyBold">{t('{n} already on this list. What should happen?', { n: plan.duplicates })}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Chip label={t('Add up quantities')} on={choice === 'add-quantity'} onPress={() => setChoice('add-quantity')} />
                <Chip label={t('Skip them')} on={choice === 'skip'} onPress={() => setChoice('skip')} />
                <Chip label={t('Keep both')} on={choice === 'keep-both'} onPress={() => setChoice('keep-both')} />
              </View>
            </>
          )}
          <Btn small label={listId ? t('Add {n} items', { n: plan.add.length + plan.bump.length }) : t('Import as a new list')} onPress={run} />
        </>
      )}
      <Btn small kind="secondary" label={t('Cancel')} onPress={() => onDone()} />
    </Card>
  );
}

export function ListScreen({ nav, id }: { nav: Nav; id: string }) {
  const st = useStore();
  const [list, setList] = useState<{ id: string; name: string } | null>(null);
  const [items, setItems] = useState<ListItem[]>([]);
  const [prices, setPrices] = useState<Map<string, { amount_minor: number; currency: string }>>(new Map());
  const [label, setLabel] = useState('');
  const [toast, setToast] = useState<{ text: string; item?: ListItem } | null>(null);
  const [importing, setImporting] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [pantryNames, setPantryNames] = useState<PantryItem[]>([]);
  const [openId, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!st.db) return;
    setList(await getList(st.db, id));
    const its = await listItems(st.db, id);
    setItems(its);
    setPrices(await latestPrices(st.db, its.map((i) => i.product_key).filter(Boolean) as string[]));
    setPantryNames(await listPantry(st.db));
  }, [id, st.db]);
  useEffect(() => {
    load();
  }, [load, st.dataVersion]);
  if (!list) return <View style={{ flex: 1 }}><Header title={t('List')} onBack={nav.back} /></View>;

  const done = items.filter((i) => i.checked).length;
  // Remaining total: only items with a real recorded price, in one currency. Never estimated.
  const open = items.filter((i) => !i.checked);
  const priced = open.filter((i) => i.product_key && prices.has(i.product_key));
  const currencies = new Set(priced.map((i) => prices.get(i.product_key!)!.currency));
  const remaining = currencies.size === 1 ? priced.reduce((a, i) => a + prices.get(i.product_key!)!.amount_minor * i.quantity, 0) : null;
  const suggestions = label.trim().length >= 2 ? pantryNames.filter((p) => p.name.toLowerCase().includes(label.trim().toLowerCase())).slice(0, 4) : [];

  async function add(lbl: string, productKey?: string) {
    if (!lbl.trim()) return;
    await addListItem(st.db!, id, { label: lbl, productKey: productKey ?? null });
    setLabel('');
    load();
    st.bumpData();
  }
  async function toggle(i: ListItem) {
    await setChecked(st.db!, i.id, !i.checked);
    const its = items.map((x) => (x.id === i.id ? { ...x, checked: i.checked ? 0 : 1 } : x));
    setItems(its);
    st.bumpData();
    if (its.length > 0 && its.every((x) => x.checked)) st.rewardOnce('list-done:' + id, XP.listDone, 'list');
  }
  async function remove(i: ListItem) {
    await removeListItem(st.db!, i.id);
    setToast({ text: t('Removed "{x}"', { x: i.label }), item: i });
    load();
  }
  async function move(i: ListItem, by: number) {
    const idx = items.findIndex((x) => x.id === i.id);
    await moveListItem(st.db!, id, i.id, idx + by);
    load();
  }
  async function qty(i: ListItem, by: number) {
    const q = Math.max(1, i.quantity + by);
    await updateListItem(st.db!, i.id, { quantity: q });
    setItems(items.map((x) => (x.id === i.id ? { ...x, quantity: q } : x)));
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={list.name} onBack={nav.back} right={<Pressable accessibilityRole="button" accessibilityLabel={t('Rename list')} onPress={() => setRenaming(list.name)} style={s.link}><Icon name="edit" size={20} /></Pressable>} />
      <Screen>
        {renaming != null && (
          <Card>
            <Field label={t('List name')} value={renaming} onChangeText={setRenaming} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn small label={t('Save')} onPress={async () => (await renameList(st.db!, id, renaming), setRenaming(null), load(), st.bumpData())} />
              <Btn small kind="secondary" label={t('Cancel')} onPress={() => setRenaming(null)} />
            </View>
          </Card>
        )}
        <View style={s.progress} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: items.length || 1, now: done }}>
          <View style={[s.progressFill, { width: `${items.length ? Math.round((done / items.length) * 100) : 0}%` }]} />
        </View>
        <T v="small">
          {t('{a} of {b} ticked', { a: done, b: items.length })}
          {remaining != null && priced.length > 0 ? ' · ' + t('Left to buy: {x} for {n} items with a recorded price', { x: formatMinor(remaining, [...currencies][0]), n: priced.length }) : ''}
        </T>
        <Card>
          <Field label={t('Add an item')} value={label} onChangeText={setLabel} placeholder={t('e.g. Dates, 1 kg')} onSubmitEditing={() => add(label)} returnKeyType="done" />
          {suggestions.map((p) => <Row key={p.id} icon="box" title={p.name} detail={t('From your pantry')} onPress={() => add(p.name, p.product_key)} />)}
          <Btn small icon="list" label={t('Add')} disabled={!label.trim()} onPress={() => add(label)} />
        </Card>
        {items.map((i, idx) => (
          <View key={i.id} style={s.item}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!i.checked }} accessibilityLabel={i.label} onPress={() => toggle(i)} style={s.checkHit}>
                <View style={[s.box, !!i.checked && { backgroundColor: colors.green }]}>{!!i.checked && <Icon name="check" size={16} color={colors.onFill} stroke={3} />}</View>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityHint={t('Shows quantity, order and more')} accessibilityState={{ expanded: openId === i.id }} onPress={() => setOpen(openId === i.id ? null : i.id)} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
                <T v="bodyBold" style={{ textDecorationLine: i.checked ? 'line-through' : 'none', color: i.checked ? colors.muted : colors.ink }}>{i.label}</T>
                <T v="small">
                  {'× ' + i.quantity + (i.unit ? ' ' + i.unit : '')}
                  {i.substitute_key ? ' · ' + t('or: {x}', { x: i.substitute_key }) : ''}
                  {i.product_key && prices.get(i.product_key) ? ' · ' + formatMinor(prices.get(i.product_key)!.amount_minor, prices.get(i.product_key)!.currency) : ''}
                </T>
              </Pressable>
              <Icon name="chevron" size={18} color={colors.muted} />
            </View>
            {openId === i.id && (
              <View style={{ gap: 8, paddingLeft: 48, paddingBottom: 8 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  <Mini label="−" a11y={t('Fewer')} disabled={i.quantity <= 1} onPress={() => qty(i, -1)} />
                  <Mini label="+" a11y={t('More')} onPress={() => qty(i, 1)} />
                  <Mini label="↑" a11y={t('Move up')} disabled={idx === 0} onPress={() => move(i, -1)} />
                  <Mini label="↓" a11y={t('Move down')} disabled={idx === items.length - 1} onPress={() => move(i, 1)} />
                  <Mini label="✕" a11y={t('Remove "{x}"', { x: i.label })} onPress={() => remove(i)} />
                </View>
                <Field
                  label={t('If it’s not there, get instead (optional)')}
                  defaultValue={i.substitute_key ?? ''}
                  onEndEditing={async (e) => { await updateListItem(st.db!, i.id, { substitute_key: e.nativeEvent.text.trim().slice(0, 120) || null }); load(); }}
                />
              </View>
            )}
          </View>
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Btn small kind="secondary" icon="share" label={t('Share as text')} onPress={() => Share.share({ message: listShareText(list.name, items) }).catch(() => {})} />
          <Btn small kind="secondary" icon="box" label={t('Send as a list file')} onPress={() => Share.share({ message: exportListFile(list.name, items), title: list.name + '.json' }).catch(() => {})} />
          <Btn small kind="secondary" icon="inbox" label={t('Import into this list')} onPress={() => setImporting(true)} />
          <Btn small kind="secondary" icon="refresh" label={t('Repeat this shop')} onPress={async () => { const nid = await repeatList(st.db!, id, list.name + ' ' + new Date().toLocaleDateString()); st.bumpData(); nav.replace({ name: 'list', id: nid }); }} />
          <Btn small kind="danger" icon="trash" label={t('Delete list')} onPress={() => confirm(t('Delete "{x}"?', { x: list.name }), async () => { await archiveList(st.db!, id); st.bumpData(); nav.back(); })} />
        </View>
        {importing && <ImportList listId={id} onDone={() => (setImporting(false), load())} />}
        <BasketCheck items={items} onChanged={load} nav={nav} />
        <T v="small">{t('Sharing sends a copy. Changes on another phone don’t come back here.')}</T>
      </Screen>
      {toast && (
        <UndoToast
          text={toast.text}
          onUndo={toast.item ? async () => { await restoreListItem(st.db!, toast.item!); setToast(null); load(); } : undefined}
          onDone={() => setToast(null)}
        />
      )}
    </View>
  );
}

function confirm(title: string, go: () => void) {
  if (Platform.OS === 'web') return go();
  Alert.alert(title, undefined, [{ text: t('Cancel'), style: 'cancel' }, { text: t('Delete'), style: 'destructive', onPress: go }]);
}

function Mini({ label, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} hitSlop={4} style={[s.mini, disabled && { opacity: 0.35 }]}>
      <T v="bodyBold">{label}</T>
    </Pressable>
  );
}

/** Suggests halal swaps for items on a list. Each swap needs a tap, and keeps the quantity. */
function BasketCheck({ items, onChanged, nav }: { items: ListItem[]; onChanged: () => void; nav: Nav }) {
  const st = useStore();
  const [rows, setRows] = useState<{ item: ListItem; problem: string; s: Suggestion | null; saving: number | null; currency: string | null }[] | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  async function check() {
    if (!st.db) return;
    const byKey = new Map(st.history.map((h) => [productKeyOf(h), h]));
    const pr = await latestPrices(st.db, st.history.map(productKeyOf));
    const prices = new Map([...pr].map(([k, v]) => [k, { minor: v.amount_minor, currency: v.currency }]));
    const out: NonNullable<typeof rows> = [];
    for (const item of items.filter((i) => !i.checked && i.product_key)) {
      const r = byKey.get(item.product_key!);
      if (!r) continue;
      const v = halalOf(r).verdict;
      const listed = boycottMatchOf(r).state === 'listed';
      const avoid = assessmentOf(r, st.avoidAll)?.findings.some((f) => f.source === 'avoid-list');
      const problem = v === 'not-halal' ? t('Not halal') : listed ? t('On a boycott list') : avoid ? t('Has an ingredient you avoid') : v === 'doubtful' ? t('Doubtful') : null;
      if (!problem) continue;
      const rec = recommend(r, st.history, { avoid: st.avoidAll, preferCertified: st.preferCertified, dietary: st.dietary, prices, seen: new Set(byKey.keys()) });
      const sg = rec.suggestions[0] ?? null;
      const saving = sg ? savingFor({ price: prices.get(item.product_key!) ?? null, qty: parseQuantity(r.quantity) }, { price: prices.get(sg.key) ?? null, qty: parseQuantity(sg.r.quantity) }) : null;
      out.push({ item, problem, s: sg, saving: saving != null ? saving * item.quantity : null, currency: prices.get(item.product_key!)?.currency ?? null });
    }
    setRows(out);
    setDone(new Set());
  }
  if (!st.db) return null;
  const known = rows?.filter((x) => x.saving != null) ?? [];
  return (
    <Card tint={colors.soft}>
      <T v="bodyBold">{t('Check this list for swaps')}</T>
      <T v="small">{t('Looks for items that are not halal, doubtful, on a boycott list or on your avoid list, and suggests a swap from products you’ve scanned.')}</T>
      <Btn small kind="secondary" icon="refresh" label={rows ? t('Check again') : t('Check this list')} onPress={check} />
      {rows && rows.length === 0 && <T v="small">{t('Nothing to swap on this list.')}</T>}
      {rows?.map(({ item, problem, s, saving, currency }) => (
        <View key={item.id} style={{ gap: 4, paddingTop: 8, borderTopWidth: 1.5, borderTopColor: colors.hairline }}>
          <T v="bodyBold">{item.label} · {problem}</T>
          {s ? (
            <>
              <T v="small">{t('Swap for {x} (× {n}, same quantity)', { x: [s.r.brand, s.r.name].filter(Boolean).join(' '), n: item.quantity })}</T>
              <T v="small">{saving != null && currency ? (saving >= 0 ? t('Costs {x} less for the same amount', { x: formatMinor(saving, currency) }) : t('Costs {x} more for the same amount', { x: formatMinor(-saving, currency) })) : t('Price difference unknown: no prices for the same amount.')}</T>
              {done.has(item.id) ? (
                <T v="small">✓ {t('Swapped')}</T>
              ) : (
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <Btn
                    small
                    label={t('Swap it')}
                    onPress={async () => {
                      await updateListItem(st.db!, item.id, { label: [s.r.brand, s.r.name].filter(Boolean).join(' ').slice(0, 120), product_key: s.key });
                      setDone(new Set([...done, item.id]));
                      st.bumpData();
                      onChanged();
                    }}
                  />
                  <Btn small kind="secondary" label={t('See options')} onPress={() => { const r = st.history.find((h) => productKeyOf(h) === item.product_key); if (r) nav.go({ name: 'swaps', id: r.id }); }} />
                </View>
              )}
            </>
          ) : (
            <T v="small">{t('No swap from your scans yet. Open it to search for alternatives.')}</T>
          )}
        </View>
      ))}
      {rows && rows.length > 0 && (
        <T v="small" style={{ color: colors.muted }}>
          {known.length === rows.length ? '' : t('Partial: prices for the same amount are known for {a} of {b} items.', { a: known.length, b: rows.length })}
        </T>
      )}
    </Card>
  );
}

// ---------- History ----------

function HistorySegment({ nav }: { nav: Nav }) {
  const st = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Screen style={{ paddingTop: 12 }}>
      {st.history.length === 0 ? (
        <Card><T>{t('No scans yet. Tap Scan to check your first product.')}</T></Card>
      ) : (
        st.history.slice(0, 200).map((h) => (
          <View key={h.id} style={{ gap: 6 }}>
            <ScanRow r={h} onPress={() => nav.go({ name: 'result', id: h.id })} />
          </View>
        ))
      )}
      {msg && <Toast text={msg} onDone={() => setMsg(null)} />}
    </Screen>
  );
}

const s = StyleSheet.create({
  hidden: { display: 'none' },
  segments: { flexDirection: 'row', borderWidth: 2.5, borderColor: colors.line, borderRadius: 24, overflow: 'hidden', backgroundColor: colors.card },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segmentOn: { backgroundColor: colors.ink },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  checkHit: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  item: { paddingVertical: 4, borderBottomWidth: 1.5, borderBottomColor: colors.hairline, gap: 4 },
  mini: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.line, borderRadius: 22, backgroundColor: colors.card },
  bar: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 2.5, borderTopColor: colors.line, backgroundColor: colors.card, justifyContent: 'flex-end' },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 16, backgroundColor: colors.ink, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  progress: { height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.soft, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.green },
});
