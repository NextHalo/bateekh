// Scanner. A scan is never lost: if the lookup fails, the barcode can be retried, saved for
// later, or the product added by hand. Typed lookups are split into barcode number, brand and
// ingredient, and brand suggestions are only ever applied when the person picks one.
import { CameraView, useCameraPermissions } from 'expo-camera';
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
import { useStore } from '../store';
import { colors, font } from '../theme';
import { t } from '../i18n';

type Mode = 'barcode' | 'brand' | 'ingredient';
type Failure = { kind: 'not-found' | 'offline' | 'timeout' | 'throttled' | 'service' | 'disabled'; barcode: string | null };

const FAIL_TEXT: Record<Failure['kind'], string> = {
  'not-found': 'Open Food Facts doesn’t have this product yet. You can add it by hand from the label.',
  offline: 'No connection right now. Retry, save it for later, or add it by hand.',
  timeout: 'The product database took too long to answer. Retry, save it for later, or add it by hand.',
  throttled: 'The product database asked us to slow down. Wait a minute and retry, or save it for later.',
  service: 'The product database had a problem. Retry, save it for later, or add it by hand.',
  disabled: 'Internet lookups are switched off in Profile. Add the product by hand, or switch lookups on.',
};

export function ScanScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(DEMO ? t('Demo: tap a sample product below.') : t('Point the camera at a barcode.'));
  const [failure, setFailure] = useState<Failure | null>(null);
  const [mode, setMode] = useState<Mode>('barcode');
  const [text, setText] = useState('');
  const locked = useRef(false);
  const last = useRef<{ code: string; at: number } | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  async function run(job: (signal: AbortSignal) => Promise<ScanRecord>, barcode: string | null, stage: string) {
    if (locked.current) return;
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
    else if (mode === 'brand') run(async () => scanBrand(q), null, t('Checking boycott lists…'));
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
                onBarcodeScanned={busy || failure ? undefined : onCamera}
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
            <Btn label={t('Add it by hand')} icon="edit" kind="secondary" onPress={() => nav.replace({ name: 'manual', barcode: failure.barcode ?? undefined })} />
            {!DEMO && <Btn label={t('Scan again')} icon="scan" kind="secondary" small onPress={resume} />}
          </View>
        )}

        <View style={s.modes} accessibilityRole="tablist">
          {(['barcode', 'brand', 'ingredient'] as Mode[]).map((m) => (
            <Pressable key={m} accessibilityRole="tab" accessibilityState={{ selected: mode === m }} onPress={() => setMode(m)} style={[s.mode, mode === m && { backgroundColor: colors.cream }]}>
              <T v="bodyBold" style={{ color: mode === m ? colors.ink : colors.cream }}>{m === 'barcode' ? t('Barcode number') : m === 'brand' ? t('Brand') : t('Ingredient')}</T>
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
                <Pressable key={e.n} accessibilityRole="button" onPress={() => run(async () => scanBrand(e.n), null, t('Checking boycott lists…'))} style={s.chip}>
                  <T v="bodyBold">{e.n}</T>
                </Pressable>
              ))}
            </View>
          </View>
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
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.cream, borderWidth: 2.5, borderColor: '#000', justifyContent: 'center' },
});
