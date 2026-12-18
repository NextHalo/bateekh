import { activity } from '../activity';
import { ocrSupported } from '../ocr';
// Scanner. A scan is never lost: if the lookup fails, the barcode can be retried, saved for
// later, or the product added by hand. Typed lookups are split into barcode number, brand and
// ingredient, and brand suggestions are only ever applied when the person picks one.
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { cleanBarcode } from '../api/products';
import { searchBrands } from '../boycott';
import { Pal } from '../components/Pal';
import { Bubble, Btn, RoundBtn, T } from '../components/ui';
import type { Nav } from '../nav';
import { DEMO, SAMPLES } from '../demo';
import { NetError } from '../net';
import { ProductNotFound, scanBarcode, scanBrand, scanIngredients, scanSample, type ScanRecord } from '../scan';
import { scansResetOn, useStore } from '../store';
import { colors, font } from '../theme';
import { addListItem, addToPantry, createList, lists as allLists, productKeyOf } from '../db/repo';
import { XP } from '../game';
import { gate } from '../gate';
import { can } from '../entitlements';
import { halalOf, VERDICT_MARK, VERDICT_WORD } from '../halal/verdict';
import { t } from '../i18n';

type Mode = 'barcode' | 'brand' | 'ingredient';
type Failure = { kind: 'not-found' | 'offline' | 'timeout' | 'throttled' | 'service' | 'disabled'; barcode: string | null };

const FAIL_TEXT: Record<Failure['kind'], string> = {
  'not-found': 'This product isn’t in the database yet. Take a photo of the ingredients and bateekh will check them.',
  offline: 'No connection right now. Retry, save it for later, or add it by hand.',
  timeout: 'The product database took too long to answer. Retry, save it for later, or add it by hand.',
  throttled: 'The product database asked us to slow down. Wait a minute and retry, or save it for later.',
  service: 'The product database had a problem. Retry, save it for later, or add it by hand.',
  disabled: 'Internet lookups are switched off in Profile. Add the product by hand, or switch lookups on.',
};

interface TrayItem {
  code: string;
  status: 'looking' | 'done' | 'failed';
  id?: string;
  name?: string;
  note?: string;
}

export function ScanScreen({ nav, mode: initialMode, bulk: initialBulk }: { nav: Nav; mode?: Mode; bulk?: boolean }) {
  const st = useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(DEMO ? t('Demo: tap a sample product below.') : t('Point the camera at a barcode.'));
  const [failure, setFailure] = useState<Failure | null>(null);
  const [mode, setMode] = useState<Mode>(initialMode ?? 'barcode');
  const [torch, setTorch] = useState(false);
  const [bulk, setBulk] = useState(!!initialBulk);
  const [tray, setTray] = useState<TrayItem[]>([]);
  const [review, setReview] = useState(false);
  const asked = useRef(false);

  // Ask for the camera the first time someone opens the scanner, not before.
  useEffect(() => {
    if (!DEMO && permission && !permission.granted && permission.canAskAgain && !asked.current) {
      asked.current = true;
      requestPermission();
    }
  }, [permission]);

  const buzz = () => {
    if (st.haptics && Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  /** Bulk mode: each accepted read goes into the tray and is looked up in the background. */
  async function addToTray(code: string) {
    if (outOfScans(code)) return;
    if (tray.some((x) => x.code === code)) {
      setMessage(t('{x} is already in your basket.', { x: code }));
      return;
    }
    buzz();
    setTray((tr) => [{ code, status: 'looking' }, ...tr]);
    setMessage(t('Added {x}. Keep scanning.', { x: code }));
    try {
      const r = await scanBarcode(code);
      st.addScan(r);
      const hv = halalOf(r).verdict;
      setTray((tr) => tr.map((x) => (x.code === code ? { ...x, status: 'done', id: r.id, name: r.name, note: hv === 'not-food' ? t('Not food') : `${VERDICT_MARK[hv]} ${t(VERDICT_WORD[hv])}` } : x)));
    } catch (e) {
      const kind = e instanceof ProductNotFound ? 'not-found' : e instanceof NetError ? e.kind : 'service';
      if (kind !== 'not-found') st.addPending(code, kind);
      setTray((tr) => tr.map((x) => (x.code === code ? { ...x, status: 'failed', note: kind === 'not-found' ? t('Not in Open Food Facts') : t('Saved to check later') } : x)));
    }
  }
  const [text, setText] = useState('');
  const locked = useRef(false);
  const last = useRef<{ code: string; at: number } | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  /** Free plan: 10 product checks a month. Brand lookups stay free. */
  // Scanning something you already checked this month again doesn't use a scan, so it's never blocked.
  const seen = (code: string | null) => !!code && st.history.some((h) => h.barcode === code);
  const outOfScans = (code: string | null = null) => !st.canScan && !seen(code) && !gate(nav, 'scan-limit', false);

  async function run(job: (signal: AbortSignal) => Promise<ScanRecord>, barcode: string | null, stage: string, metered = true) {
    if (locked.current) return;
    if (metered && outOfScans(barcode)) return;
    locked.current = true;
    const ctrl = new AbortController();
    abort.current = ctrl;
    setBusy(true);
    setFailure(null);
    setMessage(stage);
    try {
      const record = await job(ctrl.signal);
      if (ctrl.signal.aborted) return;
      st.addScan(record);
      if (record.kind === 'ingredient') activity('label1');
      nav.replace({ name: 'result', id: record.id });
    } catch (e) {
      if (ctrl.signal.aborted || (e instanceof NetError && e.kind === 'cancelled')) {
        setMessage(t('Cancelled. Ready when you are.'));
      } else {
        const kind: Failure['kind'] = e instanceof ProductNotFound ? 'not-found' : e instanceof NetError && e.kind in FAIL_TEXT ? (e.kind as Failure['kind']) : 'service';
        setFailure({ kind, barcode });
        setMessage(t(FAIL_TEXT[kind]));
      }
    } finally {
      setBusy(false);
      abort.current = null;
      // The camera resumes only when the person is ready (see "Scan again"), not on its own.
      if (!barcode) locked.current = false;
    }
  }

  const lookup = (raw: string) => {
    const code = cleanBarcode(raw);
    if (!code) return setMessage(t('That doesn’t look like a barcode. Check the number under the bars.'));
    run((signal) => scanBarcode(code, { signal }), code, t('Looking up {x} on Open Food Facts…', { x: code }));
  };

  const onCamera = ({ data }: { data: string }) => {
    if (locked.current || busy) return;
    const now = Date.now();
    // A barcode held still in front of the camera is read once, not over and over.
    if (last.current && last.current.code === data && now - last.current.at < 4000) return;
    last.current = { code: data, at: now };
    if (bulk) {
      const code = cleanBarcode(data);
      if (code) addToTray(code);
      return;
    }
    buzz();
    lookup(data);
  };

  const resume = () => {
    locked.current = false;
    last.current = null;
    setFailure(null);
    setMessage(t('Point the camera at a barcode.'));
  };

  const submitText = () => {
    const q = text.trim();
    if (!q) return;
    if (mode === 'barcode') lookup(q);
    else if (mode === 'brand') run(async () => scanBrand(q), null, t('Checking boycott lists…'), false);
    else run((signal) => scanIngredients(q, { signal }), null, t('Checking ingredients…'));
  };

  const suggestions = mode === 'brand' ? searchBrands(text, 6) : [];
  const denied = permission && !permission.granted && !permission.canAskAgain;

  return (
    <KeyboardAvoidingView style={s.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.top}>
        <RoundBtn icon="close" label={t('Close scanner')} onPress={nav.back} dark />
        <T v="h2" style={{ color: colors.cream }} accessibilityRole="header">{t('Scan a product')}</T>
        <View style={{ width: 44 }} />
      </View>
      {Number.isFinite(st.scansLeft) && (
        <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'paywall', reason: st.scansLeft === 0 ? 'scan-limit' : undefined })} style={{ minHeight: 36, justifyContent: 'center', alignSelf: 'center' }}>
          <T v="small" style={{ color: '#E8DFD2', textAlign: 'center' }}>{st.scansLeft === 0 ? t('No free scans left · they come back on {d} · Get bateekh+', { d: scansResetOn() }) : t('{n} of 10 free scans left · resets on {d}', { n: st.scansLeft, d: scansResetOn() })}</T>
        </Pressable>
      )}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14, paddingBottom: 24 }}>
        {DEMO ? (
          <View style={{ gap: 10 }}>
            <T v="bodyBold" style={{ color: '#E8DFD2' }}>{t('Demo samples (not real product records)')}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SAMPLES.map((p) => (
                <Pressable key={p.id} accessibilityRole="button" onPress={() => run(async () => scanSample(p), null, t('Checking ingredients…'))} style={s.sample}>
                  <T v="bodyBold" numberOfLines={1}>{p.name}</T>
                  <T v="small" numberOfLines={1}>{p.brand}</T>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <View style={s.camera}>
            {permission?.granted ? (
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
                enableTorch={torch}
                onBarcodeScanned={busy || failure || review ? undefined : onCamera}
              />
            ) : (
              <View style={s.permission}>
                <T v="bodyBold" style={{ color: colors.cream, textAlign: 'center' }}>
                  {denied ? t('Camera access is off for bateekh. You can type the barcode below, or turn it on in Settings.') : t('bateekh needs the camera to read barcodes. Nothing is recorded or uploaded.')}
                </T>
                {denied ? (
                  <Btn label={t('Open Settings')} kind="secondary" onPress={() => Linking.openSettings()} />
                ) : (
                  <Btn label={t('Allow camera')} kind="green" onPress={requestPermission} />
                )}
              </View>
            )}
            {permission?.granted && <View pointerEvents="none" style={s.frame} accessibilityLabel={t('Line up the barcode inside the frame')} />}
            {permission?.granted && Platform.OS !== 'web' && (
              <View style={s.camTools}>
                <RoundBtn icon="torch" label={torch ? t('Turn torch off') : t('Turn torch on')} onPress={() => setTorch(!torch)} dark />
              </View>
            )}
            {busy && (
              <View style={s.busy}>
                <ActivityIndicator size="large" color={colors.green} />
              </View>
            )}
          </View>
        )}

        <View style={s.palRow}>
          <Pal size={64} mood={busy ? 'thinking' : failure ? 'worried' : 'excited'} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
          <View style={{ flex: 1, marginBottom: 14 }} accessibilityLiveRegion="polite">
            <Bubble text={message} />
          </View>
        </View>

        {busy && <Btn label={t('Cancel')} kind="secondary" onPress={() => abort.current?.abort()} />}

        {failure && !busy && (
          <View style={{ gap: 10 }}>
            {failure.kind !== 'not-found' && failure.kind !== 'disabled' && failure.barcode && (
              <Btn label={t('Retry')} icon="refresh" kind="green" onPress={() => { locked.current = false; lookup(failure.barcode!); }} />
            )}
            {failure.barcode && failure.kind !== 'not-found' && (
              <Btn label={t('Save for later')} kind="secondary" onPress={() => { st.addPending(failure.barcode!, failure.kind); setMessage(t('Saved. Find it on Home under “Waiting to check”.')); setFailure(null); }} />
            )}
            {failure.kind === 'not-found' ? (
              <>
                <Btn label={t('Scan the ingredients')} icon="camera" kind="green" onPress={() => nav.replace({ name: 'manual', barcode: failure.barcode ?? undefined, photo: true })} />
                <Btn label={t('Type them instead')} icon="edit" kind="secondary" small onPress={() => nav.replace({ name: 'manual', barcode: failure.barcode ?? undefined })} />
              </>
            ) : (
              <Btn label={t('Add it by hand')} icon="edit" kind="secondary" onPress={() => nav.replace({ name: 'manual', barcode: failure.barcode ?? undefined })} />
            )}
            {!DEMO && <Btn label={t('Scan again')} icon="scan" kind="secondary" small onPress={resume} />}
          </View>
        )}

        {!DEMO && (
          <Pressable accessibilityRole="switch" accessibilityState={{ checked: bulk }} onPress={() => { if (!bulk && !gate(nav, 'bulk-scan', can('bulk-scan'))) return; setBulk(!bulk); setReview(false); }} style={s.bulkRow}>
            <View style={[s.toggle, bulk && { backgroundColor: colors.green }]}>{bulk && <T v="bodyBold" style={{ color: colors.onFill }}>✓</T>}</View>
            <View style={{ flex: 1 }}>
              <T v="bodyBold" style={{ color: colors.cream }}>{t('Scan several in a row')}</T>
              <T v="small" style={{ color: '#CFC6B8' }}>{t('Builds a basket instead of opening each result.')}</T>
            </View>
          </Pressable>
        )}
        {bulk && tray.length > 0 && (
          <View style={s.tray}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T v="bodyBold" style={{ flex: 1 }}>{t('Basket: {n}', { n: tray.length })}</T>
              <Btn small kind="secondary" icon="undo" label={t('Undo last')} onPress={() => setTray((tr) => tr.slice(1))} />
            </View>
            {(review ? tray : tray.slice(0, 3)).map((x) => (
              <Pressable key={x.code} accessibilityRole="button" disabled={!x.id} onPress={() => x.id && nav.go({ name: 'result', id: x.id })} style={s.trayRow}>
                <T v="bodyBold" style={{ flex: 1 }} numberOfLines={1}>{x.name ?? x.code}</T>
                <T v="small">{x.status === 'looking' ? t('Looking up…') : x.note ?? t('Open')}</T>
              </Pressable>
            ))}
            {!review ? (
              <Btn small label={t('Review basket')} onPress={() => setReview(true)} />
            ) : (
              <>
                <BasketActions tray={tray} nav={nav} />
                <Btn small kind="secondary" label={t('Keep scanning')} onPress={() => setReview(false)} />
              </>
            )}
          </View>
        )}

        <View style={s.modes} accessibilityRole="tablist">
          {(['barcode', 'brand', 'ingredient'] as Mode[]).map((m) => (
            <Pressable key={m} accessibilityRole="tab" accessibilityState={{ selected: mode === m }} onPress={() => setMode(m)} style={[s.mode, mode === m && { backgroundColor: colors.cream }]}>
              <T v="bodyBold" numberOfLines={1} style={{ color: mode === m ? colors.ink : colors.cream }}>{m === 'barcode' ? t('Barcode') : m === 'brand' ? t('Brand') : t('Ingredient')}</T>
            </Pressable>
          ))}
        </View>
        <View style={s.inputRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={mode === 'barcode' ? t('e.g. 0049000028911') : mode === 'brand' ? t('e.g. Nestlé') : t('e.g. gelatin, E471')}
            placeholderTextColor="#A39B90"
            keyboardType={mode === 'barcode' ? 'number-pad' : 'default'}
            style={s.input}
            returnKeyType="search"
            accessibilityLabel={mode === 'barcode' ? t('Barcode number') : mode === 'brand' ? t('Brand') : t('Ingredient')}
            onSubmitEditing={submitText}
          />
          <Pressable accessibilityRole="button" onPress={submitText} style={s.go}>
            <T v="h3">{t('Check')}</T>
          </Pressable>
        </View>
        {suggestions.length > 0 && (
          <View style={{ gap: 6 }}>
            <T v="small" style={{ color: '#E8DFD2' }}>{t('Did you mean… (pick one)')}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {suggestions.map((e) => (
                <Pressable key={e.n} accessibilityRole="button" onPress={() => run(async () => scanBrand(e.n), null, t('Checking boycott lists…'), false)} style={s.chip}>
                  <T v="bodyBold">{e.n}</T>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        {ocrSupported() && (
          <Btn icon="camera" kind="secondary" label={t('No barcode? Photo of the ingredients')} onPress={() => { if (!st.canScan && !gate(nav, 'scan-limit', false)) return; nav.replace({ name: 'manual', photo: true }); }} />
        )}
        <Pressable accessibilityRole="button" onPress={() => nav.replace({ name: 'manual' })} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
          <T v="bodyBold" style={{ color: colors.cream, textDecorationLine: 'underline' }}>{t('Paste a label instead')}</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.dark, paddingHorizontal: 16, paddingTop: 8, gap: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  camera: { height: 280, borderRadius: 24, overflow: 'hidden', backgroundColor: '#35322E', alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#000' },
  frame: { width: 250, height: 150, borderWidth: 4, borderColor: colors.green, borderRadius: 16 },
  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(38,36,34,.6)', alignItems: 'center', justifyContent: 'center' },
  permission: { padding: 24, gap: 14, alignSelf: 'stretch' },
  sample: { width: '48%', flexGrow: 1, padding: 10, minHeight: 48, borderRadius: 14, backgroundColor: colors.ground, borderWidth: 2.5, borderColor: '#000' },
  palRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  modes: { flexDirection: 'row', gap: 6, backgroundColor: 'rgba(255,255,255,.08)', borderRadius: 24, padding: 4 },
  mode: { flex: 1, minHeight: 44, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, height: 52, borderRadius: 16, paddingHorizontal: 16, fontSize: 16, fontFamily: font.body, backgroundColor: 'rgba(255,255,255,.12)', color: colors.cream },
  go: { height: 52, paddingHorizontal: 18, borderRadius: 16, backgroundColor: colors.green, borderWidth: 2.5, borderColor: '#000', alignItems: 'center', justifyContent: 'center' },
  camTools: { position: 'absolute', top: 10, right: 10, gap: 8 },
  bulkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  toggle: { width: 28, height: 28, borderRadius: 8, borderWidth: 2.5, borderColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  tray: { backgroundColor: colors.ground, borderRadius: 18, borderWidth: 2.5, borderColor: '#000', padding: 12, gap: 8 },
  trayRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderTopWidth: 1.5, borderTopColor: colors.hairline },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.cream, borderWidth: 2.5, borderColor: '#000', justifyContent: 'center' },
});

/** What to do with everything in the basket at once. */
function BasketActions({ tray, nav }: { tray: TrayItem[]; nav: Nav }) {
  const st = useStore();
  const [done, setDone] = useState<string | null>(null);
  const found = tray.filter((x) => x.id);
  const records = found.map((x) => st.history.find((h) => h.id === x.id)).filter(Boolean) as ScanRecord[];
  if (!st.db || !records.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Btn
        small
        kind="secondary"
        icon="box"
        label={t('Save {n} to pantry', { n: records.length })}
        onPress={async () => {
          for (const r of records) await addToPantry(st.db!, productKeyOf(r));
          st.bumpData();
          st.rewardOnce('pantry-first', XP.pantry, 'pantry');
          setDone(t('Saved to your pantry.'));
        }}
      />
      <Btn
        small
        kind="secondary"
        icon="list"
        label={t('Add {n} to a shopping list', { n: records.length })}
        onPress={async () => {
          const ls = await allLists(st.db!);
          const id = ls[0]?.id ?? (await createList(st.db!, t('Shopping list')));
          for (const r of records) await addListItem(st.db!, id, { label: r.name, productKey: productKeyOf(r) });
          st.bumpData();
          nav.go({ name: 'list', id });
        }}
      />
      {done && <T v="bodyBold">{done}</T>}
    </View>
  );
}
