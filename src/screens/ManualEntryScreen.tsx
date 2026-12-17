import { gate } from '../gate';
import { activity } from '../activity';
// Type or paste a product by hand: for barcodes Open Food Facts doesn't have, for labels
// whose text was incomplete, or to correct what was read. Shows how the text was understood
// before anything is checked.
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Btn, Card, Field, Header, Screen, T } from '../components/ui';
import { niceError } from '../errors';
import { leaves, parseIngredientText } from '../ingredients/parse';
import type { Nav } from '../nav';
import { manualProduct } from '../scan';
import { useStore } from '../store';
import { colors } from '../theme';
import { t } from '../i18n';

export function ManualEntryScreen({ nav, barcode, editId }: { nav: Nav; barcode?: string; editId?: string }) {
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
        <T>{t('Copy the ingredients exactly as printed, including anything in brackets. You can paste text from a photo app.')}</T>
        <Field label={t('Product name')} value={name} onChangeText={setName} placeholder={t('e.g. Chocolate wafer bar')} />
        <Field label={t('Brand (optional)')} value={brand} onChangeText={setBrand} />
        <Field label={t('Barcode (optional)')} value={code} onChangeText={setCode} keyboardType="number-pad" placeholder={t('The number under the barcode')} />
        <Field label={t('Size (optional)')} value={qty} onChangeText={setQty} placeholder={t('e.g. 200 g')} />
        <Field label={t('Ingredients')} value={text} onChangeText={setText} multiline placeholder={t('e.g. Sugar, filling (gelatin, water), salt')} style={{ height: 160 }} />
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
