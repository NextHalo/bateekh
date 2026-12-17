import { can } from '../entitlements';
// Receipts: paste the text, check what bateekh read, and keep the prices you confirm.
// Everything stays on this phone. Card, payment and loyalty lines are dropped when reading.
import * as Clipboard from 'expo-clipboard';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Btn, Card, Field, Header, Pill, Row, Screen, T, Switch, Empty } from '../components/ui';
import { getDb } from '../db';
import { confirmReceipt, deleteReceipt, findDuplicateReceipt, getReceipt, listReceipts, saveReceiptDraft, type SavedReceipt } from '../db/local';
import { searchProducts } from '../db/repo';
import { niceError } from '../errors';
import { t } from '../i18n';
import { formatMinor, fromMinor } from '../money';
import type { Nav } from '../nav';
import { amountToMinor, matchQueries, parseReceipt, reconcile, type ReceiptDraft, type ReceiptLine } from '../receipt';
import { useStore } from '../store';
import { colors } from '../theme';
import { Chip } from './ExploreScreen';

const CURRENCIES = ['BHD', 'SAR', 'AED', 'KWD', 'QAR', 'OMR', 'AUD', 'GBP', 'EUR', 'USD', 'MYR', 'IDR', 'TRY', 'PKR'];
const money = (minor: number | null, cur: string | null) => (minor === null ? '—' : cur ? formatMinor(minor, cur) : String(minor));

export function ReceiptsScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [rows, setRows] = useState<SavedReceipt[] | null>(null);
  const load = useCallback(async () => {
    const db = await getDb();
    setRows(db ? await listReceipts(db) : []);
  }, []);
  useEffect(() => {
    load();
  }, [load, st.dataVersion]);
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Receipts')} onBack={nav.back} />
      <Screen style={{ paddingTop: 4 }}>
        <T>{t('Paste a receipt to keep real prices for products you buy. Receipts stay on this phone and are never uploaded.')}</T>
        <Btn label={can('receipts') ? t('Add a receipt') : t('Add a receipt (bateekh+)')} icon={can('receipts') ? 'plus' : 'star'} onPress={() => nav.go({ name: 'receipt' })} />
        {rows?.length === 0 && <Empty title={t('No receipts yet.')} text={t('Card numbers, payment details and loyalty numbers are left out. Nothing leaves your phone.')} />}
        {rows && rows.length > 0 && (
          <Card style={{ padding: 0, gap: 0 }}>
            {rows.map((r) => (
              <Row
                key={r.id}
                icon="list"
                title={r.merchant || t('Receipt')}
                detail={[r.purchased_on, money(r.total_minor, r.currency), r.status === 'confirmed' ? t('Saved') : t('Draft')].filter(Boolean).join(' · ')}
                onPress={() => nav.go({ name: 'receipt', id: r.id })}
              />
            ))}
          </Card>
        )}
      </Screen>
    </View>
  );
}

type Stage = { k: 'paste' } | { k: 'review'; draft: ReceiptDraft; id?: string; status: 'draft' | 'confirmed'; duplicate: SavedReceipt | null };

export function ReceiptScreen({ nav, id }: { nav: Nav; id?: string }) {
  const st = useStore();
  const [text, setText] = useState('');
  const [stage, setStage] = useState<Stage>({ k: 'paste' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const db = await getDb();
      const r = db && (await getReceipt(db, id));
      if (r) setStage({ k: 'review', id: r.id, status: r.status, duplicate: null, draft: { merchant: r.merchant, currency: r.currency, date: r.purchased_on, totalMinor: r.total_minor, lines: r.lines, privateLinesDropped: 0, warnings: [] } });
    })();
  }, [id]);

  async function read() {
    setMsg(null);
    const draft = parseReceipt(text, st.currency);
    if (!draft.lines.length) {
      setMsg(t('bateekh couldn’t find any items with prices. Check the text has one item per line with its price.'));
      return;
    }
    const db = await getDb();
    if (db) {
      // Suggest a product for each item from products already on this phone. Never applied without a tap.
      for (const l of draft.lines) {
        if (l.kind !== 'item') continue;
        let hits: Awaited<ReturnType<typeof searchProducts>> = [];
        for (const q of matchQueries(l.name)) {
          hits = await searchProducts(db, q, 3);
          if (hits.length) break;
        }
        if (hits.length === 1) Object.assign(l, { productKey: hits[0].key, productName: hits[0].name, match: 'suggested' });
        else if (hits.length > 1) l.match = 'ambiguous';
      }
    }
    const duplicate = db ? await findDuplicateReceipt(db, draft) : null;
    setText(''); // the pasted text isn't kept
    setStage({ k: 'review', draft, status: 'draft', duplicate });
  }

  if (stage.k === 'paste') {
    return (
      <View style={{ flex: 1 }}>
        <Header title={t('Add a receipt')} onBack={nav.back} />
        <Screen style={{ paddingTop: 4 }}>
          <T>{t('Copy the text of your receipt and paste it below. On most phones you can copy text straight from a photo in your photos app.')}</T>
          <Btn
            label={t('Paste from clipboard')}
            icon="copy"
            kind="secondary"
            small
            onPress={async () => {
              try {
                const s = await Clipboard.getStringAsync();
                if (s) setText(s);
              } catch {}
            }}
          />
          <Field label={t('Receipt text')} value={text} onChangeText={setText} multiline style={{ height: 220 }} placeholder={'SHOP NAME\n17/12/2026\nMILK 2L      0.850\nTOTAL        0.850'} />
          <Card tint={colors.soft}>
            <T v="small">{t('Card numbers, payment details and loyalty numbers are left out. Nothing leaves your phone.')}</T>
            <T v="small">{t('Reading receipt photos directly isn’t available yet.')}</T>
          </Card>
          {msg && <T v="bodyBold" style={{ color: colors.haramText }}>{msg}</T>}
          <Btn label={t('Read receipt')} disabled={text.trim().length < 5} onPress={read} />
        </Screen>
      </View>
    );
  }

  return <Review nav={nav} stage={stage} setStage={setStage} busy={busy} setBusy={setBusy} msg={msg} setMsg={setMsg} done={done} setDone={setDone} />;
}

function Review({
  nav, stage, setStage, busy, setBusy, msg, setMsg, done, setDone,
}: {
  nav: Nav;
  stage: Extract<Stage, { k: 'review' }>;
  setStage: (s: Stage) => void;
  busy: boolean;
  setBusy: (b: boolean) => void;
  msg: string | null;
  setMsg: (m: string | null) => void;
  done: string | null;
  setDone: (m: string | null) => void;
}) {
  const store = useStore();
  const { draft, status, duplicate } = stage;
  const locked = status === 'confirmed';
  const rec = useMemo(() => reconcile(draft), [draft]);
  const confirmedCount = draft.lines.filter((l) => l.include && l.kind === 'item' && l.match === 'confirmed').length;
  const set = (patch: Partial<ReceiptDraft>) => setStage({ ...stage, draft: { ...draft, ...patch } });
  const setLine = (lid: string, patch: Partial<ReceiptLine>) => set({ lines: draft.lines.map((l) => (l.id === lid ? { ...l, ...patch } : l)) });

  async function save(confirm: boolean) {
    setBusy(true);
    setMsg(null);
    try {
      const db = await getDb();
      if (!db) throw new Error(t('Storage isn’t available on this device.'));
      const rid = await saveReceiptDraft(db, draft, stage.id);
      store.bumpData();
      if (confirm) {
        const n = await confirmReceipt(db, rid);
        setDone(t('Prices saved from this receipt: {n}.', { n }));
        setStage({ ...stage, id: rid, status: 'confirmed', duplicate: null });
      } else {
        setDone(t('Draft saved.'));
        setStage({ ...stage, id: rid });
      }
    } catch (e) {
      setMsg(niceError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Header
        title={t('Check the receipt')}
        onBack={nav.back}
        right={
          stage.id ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Delete receipt')}
              onPress={async () => {
                const db = await getDb();
                if (db && stage.id) await deleteReceipt(db, stage.id);
                store.bumpData();
                nav.back();
              }}
            >
              <T v="small" style={{ color: colors.haramText }}>{t('Delete')}</T>
            </Pressable>
          ) : undefined
        }
      />
      <Screen style={{ paddingTop: 4 }}>
        {duplicate && (
          <Card tint={colors.doubtBg}>
            <T v="bodyBold">{t('You may have added this receipt already')}</T>
            <T v="small">{[duplicate.merchant, duplicate.purchased_on, money(duplicate.total_minor, duplicate.currency)].filter(Boolean).join(' · ')}</T>
            <Btn label={t('Open the earlier one')} kind="secondary" small onPress={() => nav.replace({ name: 'receipt', id: duplicate.id })} />
          </Card>
        )}
        {draft.privateLinesDropped > 0 && <T v="small">{t('{n} lines with card, payment or loyalty details were left out.', { n: draft.privateLinesDropped })}</T>}

        <Field label={t('Shop')} value={draft.merchant ?? ''} onChangeText={(v) => set({ merchant: v || null })} editable={!locked} />
        <Field label={t('Date (YYYY-MM-DD)')} value={draft.date ?? ''} onChangeText={(v) => set({ date: /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : v || null, warnings: draft.warnings.filter((w) => w !== 'date-ambiguous') })} editable={!locked} />
        {draft.warnings.includes('date-ambiguous') && <T v="small" style={{ color: colors.doubtText }}>{t('Day and month could be swapped on this receipt. Check the date.')}</T>}
        <T v="bodyBold">{t('Currency')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(draft.currency && !CURRENCIES.includes(draft.currency) ? [draft.currency, ...CURRENCIES] : CURRENCIES).map((c) => (
            <Chip key={c} label={c} on={draft.currency === c} onPress={() => !locked && set({ currency: c })} />
          ))}
        </View>
        {!draft.currency && <T v="small" style={{ color: colors.doubtText }}>{t('Choose the currency the receipt is in.')}</T>}

        <T v="label">{t('Items')}</T>
        {draft.lines.map((l) => (
          <LineCard key={l.id} l={l} currency={draft.currency} locked={locked} onChange={(p) => setLine(l.id, p)} />
        ))}

        <Card tint={rec.total === null ? colors.doubtBg : rec.ok ? colors.soft : colors.doubtBg}>
          <T v="bodyBold">
            {rec.total === null
              ? t('No total found. Add it so bateekh can check the items add up.')
              : rec.ok
                ? t('Items add up to the total.')
                : t('Items add up to {a}, the receipt says {b}.', { a: money(rec.sum, draft.currency), b: money(rec.total, draft.currency) })}
          </T>
          {!locked && (
            <AmountField label={t('Total')} minor={draft.totalMinor} currency={draft.currency} onValue={(v) => set({ totalMinor: v })} />
          )}
        </Card>

        {done && <T v="bodyBold" style={{ color: colors.halalText }}>{done}</T>}
        {msg && <T v="bodyBold" style={{ color: colors.haramText }}>{msg}</T>}
        {!locked && (
          <>
            <Btn
              label={confirmedCount ? t('Save confirmed prices ({n})', { n: confirmedCount }) : t('Confirm items to save prices')}
              busy={busy}
              disabled={!confirmedCount || !draft.currency}
              onPress={() => save(true)}
            />
            <Btn label={t('Save as draft')} kind="secondary" busy={busy} onPress={() => save(false)} />
          </>
        )}
        {locked && <T v="small">{t('Prices from this receipt are saved with the products you linked.')}</T>}
        <View style={{ height: 8 }} />
      </Screen>
    </View>
  );
}

function LineCard({ l, currency, locked, onChange }: { l: ReceiptLine; currency: string | null; locked: boolean; onChange: (p: Partial<ReceiptLine>) => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ key: string; name: string; brand: string | null }[] | null>(null);
  const [open, setOpen] = useState(l.match === 'ambiguous');

  useEffect(() => {
    if (!open) return;
    const query = q || l.name;
    let live = true;
    (async () => {
      const db = await getDb();
      let h: Awaited<ReturnType<typeof searchProducts>> = [];
      if (db) for (const mq of q ? [q] : matchQueries(query)) {
        h = await searchProducts(db, mq, 5);
        if (h.length) break;
      }
      if (live) setHits(h);
    })();
    return () => {
      live = false;
    };
  }, [open, q, l.name]);

  const isItem = l.kind === 'item';
  return (
    <Card style={[!l.include && { opacity: 0.55 }, { gap: 8 }] as any}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T v="bodyBold">{l.name}</T>
          <T v="small">
            {isItem ? (l.qty > 1 ? `${l.qty} × ` : '') : t('Discount') + ' · '}
            {money(l.amountMinor, currency)}
          </T>
        </View>
        {!locked && <Switch value={l.include} onValueChange={(v) => onChange({ include: v })} accessibilityLabel={t('Include {x}', { x: l.name })} />}
      </View>
      {isItem && !locked && l.include && (
        <View style={st.qtyRow}>
          <Btn label={t('Fewer')} icon="minus" kind="secondary" small onPress={() => onChange({ qty: Math.max(1, l.qty - 1) })} />
          <T v="bodyBold">{t('Qty {n}', { n: l.qty })}</T>
          <Btn label={t('More')} icon="plus" kind="secondary" small onPress={() => onChange({ qty: l.qty + 1 })} />
        </View>
      )}
      {isItem && l.include && (
        <View style={{ gap: 6 }}>
          {l.match === 'confirmed' && l.productName && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Pill label={t('Product: {x}', { x: l.productName })} bg={colors.halalBg} fg={colors.halalText} shadow={false} />
              {!locked && <Btn label={t('Change')} kind="secondary" small onPress={() => setOpen(true)} />}
            </View>
          )}
          {l.match === 'suggested' && l.productName && !locked && (
            <View style={{ gap: 6 }}>
              <T v="small">{t('Is this {x}?', { x: l.productName })}</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn label={t('Yes')} small onPress={() => onChange({ match: 'confirmed' })} />
                <Btn label={t('Choose another')} kind="secondary" small onPress={() => setOpen(true)} />
              </View>
            </View>
          )}
          {(l.match === 'none' || l.match === 'ambiguous') && !open && !locked && (
            <Btn label={l.match === 'ambiguous' ? t('Several products match. Choose one') : t('Link to a product')} kind="secondary" small onPress={() => setOpen(true)} />
          )}
          {open && !locked && (
            <View style={{ gap: 6 }}>
              <Field value={q} onChangeText={setQ} placeholder={t('Search products you’ve scanned')} />
              {hits?.length === 0 && <T v="small">{t('No scanned product matches. Scan it once and it will show up here.')}</T>}
              {hits?.map((h) => (
                <Pressable
                  key={h.key}
                  accessibilityRole="button"
                  onPress={() => {
                    onChange({ productKey: h.key, productName: h.name, match: 'confirmed' });
                    setOpen(false);
                  }}
                  style={st.hit}
                >
                  <T v="bodyBold">{h.name}</T>
                  {h.brand ? <T v="small">{h.brand}</T> : null}
                </Pressable>
              ))}
              <Btn label={t('Not now')} kind="secondary" small onPress={() => setOpen(false)} />
            </View>
          )}
        </View>
      )}
      {!locked && !l.include && <T v="small">{t('Left out of totals and prices.')}</T>}
      {/* Changing a price: edit the amount */}
      {!locked && l.include && (
        <AmountField
          minor={Math.abs(l.amountMinor)}
          currency={currency}
          accessibilityLabel={t('Price for {x}', { x: l.name })}
          onValue={(v) => v && onChange({ amountMinor: l.kind === 'discount' ? -Math.abs(v) : Math.abs(v) })}
        />
      )}
    </Card>
  );
}

/** Typed amount → minor units. Only valid amounts are passed on; the text box keeps what was typed. */
function AmountField({ label, minor, currency, onValue, accessibilityLabel }: { label?: string; minor: number | null; currency: string | null; onValue: (v: number | null) => void; accessibilityLabel?: string }) {
  const [txt, setTxt] = useState(minor !== null && currency ? String(fromMinor(minor, currency)) : '');
  return (
    <Field
      label={label}
      value={txt}
      keyboardType="decimal-pad"
      accessibilityLabel={accessibilityLabel ?? label}
      onChangeText={(v) => {
        setTxt(v);
        const m = amountToMinor(v, currency);
        if (m !== null) onValue(m);
        else if (!v.trim()) onValue(null);
      }}
      style={{ height: 44 }}
    />
  );
}

const st = StyleSheet.create({
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hit: { padding: 10, borderRadius: 12, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.card },
});
