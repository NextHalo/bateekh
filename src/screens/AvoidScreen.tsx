// Everything the person chooses to avoid, in one place: ingredients, brands, and boycott lists
// (the bundled one, plus any list file they import). Nothing here is decided by bateekh.
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import { importList, listsInfo, personalAvoid, removeImportedList, setPersonalAvoid } from '../boycott';
import { Btn, Card, Field, Header, Pill, Screen, T } from '../components/ui';
import { t } from '../i18n';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';

const IMPORT_ERRORS: Record<string, string> = {
  'not-json': 'That file isn’t a bateekh list file (it must be JSON).',
  'bad-format': 'The file needs a "name" and a list of "entries".',
  'no-source': 'The file needs a "source" link starting with https:// so people can see where the list comes from.',
  'no-date': 'The file needs a "date" so people can see how current the list is.',
  empty: 'The file has no usable entries.',
  'too-big': 'That file is too big (over 5 MB).',
};

const lines = (s: string) => s.split(/[\n,،]/).map((x) => x.trim()).filter(Boolean);

export function AvoidScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [ingredients, setIngredients] = useState(st.avoidIngredients.join('\n'));
  const [brands, setBrands] = useState(personalAvoid().join('\n'));
  const [info, setInfo] = useState(listsInfo());
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    st.setAvoidIngredients(lines(ingredients));
    await setPersonalAvoid(lines(brands));
    setInfo(listsInfo());
    setMsg(t('Saved.'));
  }

  async function pickFile() {
    setMsg(null);
    setBusy(true);
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true, multiple: false });
      if (res.canceled || !res.assets?.[0]) return;
      const a = res.assets[0];
      if ((a.size ?? 0) > 5_000_000) return setMsg(t(IMPORT_ERRORS['too-big']));
      const text = a.file ? await a.file.text() : await (await fetch(a.uri)).text();
      // Some file providers don't report a size: check what was actually read too.
      if (text.length > 5_000_000) return setMsg(t(IMPORT_ERRORS['too-big']));
      const r = await importList(text);
      if (!r.ok) return setMsg(t(IMPORT_ERRORS[r.error ?? ''] ?? 'Couldn’t read that file.'));
      setInfo(listsInfo());
      setMsg(t('Imported "{x}" with {n} entries.', { x: r.meta!.name, n: r.added! }));
    } catch {
      setMsg(t('Couldn’t read that file.'));
    } finally {
      setBusy(false);
    }
  }

  function remove(id: string, name: string) {
    const go = async () => {
      await removeImportedList(id);
      setInfo(listsInfo());
    };
    if (Platform.OS === 'web') return go();
    Alert.alert(t('Remove "{x}"?', { x: name }), t('You can import it again later.'), [
      { text: t('Cancel'), style: 'cancel' },
      { text: t('Remove'), style: 'destructive', onPress: go },
    ]);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={t('Avoid lists')} onBack={nav.back} />
      <Screen>
        <Card>
          <T v="label">{t('Ingredients you avoid')}</T>
          <T v="small">{t('One per line. Results flag these by name, wherever they appear in a label.')}</T>
          <Field value={ingredients} onChangeText={setIngredients} multiline placeholder={t('e.g. carmine, E120')} style={{ height: 110 }} />
        </Card>
        <Card>
          <T v="label">{t('Brands you avoid')}</T>
          <T v="small">{t('One per line. Exact brand or company names only.')}</T>
          <Field value={brands} onChangeText={setBrands} multiline style={{ height: 110 }} />
        </Card>
        <Btn label={t('Save')} onPress={save} />

        <T v="label">{t('Boycott lists on this phone')}</T>
        {info.filter((l) => l.kind !== 'personal').length === 0 && <T v="small">{t('No lists loaded.')}</T>}
        {info
          .filter((l) => l.kind !== 'personal')
          .map((l) => (
            <Card key={l.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <T v="bodyBold" style={{ flex: 1 }}>{t(l.name)}</T>
                <Pill label={l.kind === 'imported' ? t('Imported') : t('Included')} />
              </View>
              <T v="small">{l.date ? t('Copy from {d}', { d: new Date(l.date).toLocaleDateString() }) : t('date unknown')}{l.url ? ' · ' + l.url.replace(/^https:\/\//, '') : ''}</T>
              {l.kind === 'imported' && <Btn small kind="secondary" icon="trash" label={t('Remove')} onPress={() => remove(l.id, l.name)} />}
            </Card>
          ))}

        <Card tint={colors.soft}>
          <T v="label">{t('Import a list file')}</T>
          <T v="small">{t('A JSON file with a name, a source link, a date and entries. Only import lists you trust and are allowed to use.')}</T>
          <Btn small kind="secondary" icon="box" label={t('Choose a file')} busy={busy} onPress={pickFile} />
        </Card>
        {msg && <T v="bodyBold">{msg}</T>}
      </Screen>
    </KeyboardAvoidingView>
  );
}
