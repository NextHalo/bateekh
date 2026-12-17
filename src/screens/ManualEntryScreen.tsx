import { gate } from '../gate';
import { activity } from '../activity';
// Type or paste a product by hand: for barcodes Open Food Facts doesn't have, for labels
// whose text was incomplete, or to correct what was read. Shows how the text was understood
// before anything is checked.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ocrSupported, readLabel } from '../ocr';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Btn, Card, Field, Header, Screen, T } from '../components/ui';
import { niceError } from '../errors';
import { leaves, parseIngredientText } from '../ingredients/parse';
import type { Nav } from '../nav';
import { manualProduct } from '../scan';
import { useStore } from '../store';
import { colors } from '../theme';
import { t } from '../i18n';

export function ManualEntryScreen({ nav, barcode, editId, photo }: { nav: Nav; barcode?: string; editId?: string; photo?: boolean }) {
  const st = useStore();
  const from = editId ? st.history.find((h) => h.id === editId) : undefined;
  const [name, setName] = useState(from?.name ?? '');
  const [brand, setBrand] = useState(from?.brand ?? '');
  const [code, setCode] = useState(from?.barcode ?? barcode ?? '');
  const [qty, setQty] = useState(from?.quantity ?? '');
  const [text, setText] = useState(from?.list?.originalText ?? (from?.ingredients ?? []).map((i) => i.name).join(', '));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const preview = useMemo(() => parseIngredientText(text), [text]);
  const items = leaves(preview.nodes);
  const ok = name.trim().length > 0 && items.length > 0;

  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  async function fromPhoto(src: 'camera' | 'library') {
    setReading(true);
    setNote(null);
    const r = await readLabel(src);
    setReading(false);
    if (r.ok) {
      setText(r.text);
      setNote(r.found ? t('Read from your photo. Check it against the label: photo reading can make mistakes.') : t('bateekh couldn’t find the word “Ingredients”, so it filled in everything it read. Remove anything that isn’t an ingredient.'));
    } else if (r.reason === 'no-text') setNote(t('No text found. Try again closer, in good light, with the label flat.'));
    else if (r.reason === 'no-permission') setNote(t('bateekh needs the camera to read the label. You can allow it in your phone’s Settings, or choose a photo instead.'));
    else if (r.reason === 'failed') setNote(t('Couldn’t read that photo. Try another, or type the ingredients.'));
  }
  // Opened from the scanner's "Photo of a label": go straight to the camera once.
  const autoPhoto = useRef(!!photo);
  useEffect(() => {
    if (autoPhoto.current && ocrSupported()) {
      autoPhoto.current = false;
      fromPhoto('camera');
    }
  }, []);

  async function save() {
    if (!gate(nav, 'scan-limit', st.canScan)) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await manualProduct({ name, brand, barcode: code, quantity: qty, ingredientsText: text });
      st.addScan(r);
      activity('label1');
      nav.replace({ name: 'result', id: r.id });
    } catch (e) {
      setMsg(niceError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={editId ? t('Complete the check') : t('Add a product')} onBack={nav.back} />
      <Screen>
        <T>{t('Copy the ingredients exactly as printed, including anything in brackets, or read them from a photo.')}</T>
        <Field label={t('Product name')} value={name} onChangeText={setName} placeholder={t('e.g. Chocolate wafer bar')} />
        <Field label={t('Brand (optional)')} value={brand} onChangeText={setBrand} />
        <Field label={t('Barcode (optional)')} value={code} onChangeText={setCode} keyboardType="number-pad" placeholder={t('The number under the barcode')} />
        <Field label={t('Size (optional)')} value={qty} onChangeText={setQty} placeholder={t('e.g. 200 g')} />
        {ocrSupported() && (
          <Card tint={colors.greenBg} style={{ gap: 8 }}>
            <T v="bodyBold">{t('Read the ingredients from a photo')}</T>
            <T v="small">{t('Read on your phone. The photo isn’t sent anywhere or kept.')}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><Btn small icon="camera" label={t('Take a photo')} busy={reading} onPress={() => fromPhoto('camera')} /></View>
              <View style={{ flex: 1 }}><Btn small kind="secondary" icon="image" label={t('Choose a photo')} disabled={reading} onPress={() => fromPhoto('library')} /></View>
            </View>
          </Card>
        )}
        <Field label={t('Ingredients')} value={text} onChangeText={setText} multiline placeholder={t('e.g. Sugar, filling (gelatin, water), salt')} style={{ height: 160 }} />
        {note && <T v="small" style={{ color: colors.muted }}>{note}</T>}
        {text.trim().length > 0 && (
          <Card tint={preview.complete ? colors.soft : colors.doubtBg}>
            <T v="bodyBold">{t('bateekh read {n} ingredients', { n: items.length })}</T>
            <T v="small" numberOfLines={6}>{items.map((i) => i.text).join(' · ')}</T>
            {preview.issues.includes('unbalanced-brackets') && <T v="small">{t('The brackets don’t match up. Check for a missing ")".')}</T>}
            {preview.issues.includes('truncated') && <T v="small">{t('The text seems to stop early. Add the rest if you can.')}</T>}
          </Card>
        )}
        {msg && <T v="bodyBold" style={{ color: colors.haramText }}>{msg}</T>}
        <Btn label={t('Check these ingredients')} busy={busy} disabled={!ok} onPress={save} />
        <View style={{ height: 8 }} />
      </Screen>
    </KeyboardAvoidingView>
  );
}
