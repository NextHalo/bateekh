import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Pal } from '../components/Pal';
import { Bubble, Btn, RoundBtn, T } from '../components/ui';
import type { Nav } from '../nav';
import { DEMO, SAMPLES } from '../demo';
import { ProductNotFound, scanBarcode, scanSample, scanText, type ScanRecord } from '../scan';
import { useStore } from '../store';
import { colors, font } from '../theme';
import { t } from '../i18n';

export function ScanScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(DEMO ? t('Ready! Tap a product above.') : t('Ready! Show me the barcode.'));
  const [text, setText] = useState('');
  const locked = useRef(false);

  async function run(job: () => Promise<ScanRecord>) {
    if (locked.current) return;
    if (!st.canScan) return nav.replace({ name: 'paywall' });
    locked.current = true;
    setBusy(true);
    setMessage(t('Checking ingredients and brand…'));
    try {
      const record = await job();
      st.addScan(record);
      nav.replace({ name: 'result', id: record.id });
    } catch (e) {
      setMessage(
        e instanceof ProductNotFound
          ? t("I couldn't find that one yet. Type the brand or an ingredient below, or report the product.")
          : t('No connection right now. Check your internet and try again.')
      );
      setTimeout(() => (locked.current = false), 1500);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.top}>
        <RoundBtn icon="close" label={t("Close scanner")} onPress={nav.back} dark />
        <T v="h2" style={{ color: colors.cream }}>{t("Scan a product")}</T>
        <View style={{ width: 44 }} />
      </View>

      {DEMO ? (
        <View style={s.samples}>
          <T v="bodyBold" style={{ color: '#E8DFD2' }}>{t("Preview: tap a sample product to scan it")}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {SAMPLES.map((p) => (
              <Pressable key={p.id} accessibilityRole="button" onPress={() => run(async () => scanSample(p))} style={s.sample}>
                <T v="bodyBold" numberOfLines={1}>{p.name}</T>
                <T v="small" numberOfLines={1}>{p.brand}</T>
              </Pressable>
            ))}
          </View>
        </View>
      ) : (
      <View style={s.camera}>
        {!permission ? null : permission.granted ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={busy ? undefined : ({ data }) => run(() => scanBarcode(data))}
          />
        ) : (
          <View style={s.permission}>
            <T v="bodyBold" style={{ color: colors.cream, textAlign: 'center' }}>{t("Allow camera access to scan barcodes.")}</T>
            <Btn label={t("Allow camera")} kind="green" onPress={requestPermission} />
          </View>
        )}
        {permission?.granted && <View pointerEvents="none" style={s.frame} />}
        {busy && (
          <View style={s.busy}>
            <ActivityIndicator size="large" color={colors.green} />
          </View>
        )}
      </View>
      )}

      <View style={s.palRow}>
        <Pal size={76} mood={busy ? 'thinking' : 'excited'} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
        <View style={{ flex: 1, marginBottom: 18 }}>
          <Bubble text={message} />
        </View>
      </View>

      <View style={{ flex: 1 }} />
      <T v="bodyBold" style={{ color: '#E8DFD2' }}>{t("No barcode? Type a brand or ingredient")}</T>
      <View style={s.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t("e.g. gelatin, E471, Nestlé")}
          placeholderTextColor="#A39B90"
          style={s.input}
          returnKeyType="search"
          accessibilityLabel={t("Brand or ingredient")}
          onSubmitEditing={() => text.trim() && run(() => scanText(text))}
        />
        <Pressable accessibilityRole="button" onPress={() => text.trim() && run(() => scanText(text))} style={s.go}>
          <T v="h3">{t("Check")}</T>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={() => nav.replace({ name: 'report' })} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
        <T v="bodyBold" style={{ color: colors.cream, textDecorationLine: 'underline' }}>{t("Report a product we're missing")}</T>
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.dark, padding: 20, gap: 14 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,.14)', alignItems: 'center', justifyContent: 'center' },
  camera: { height: 300, borderRadius: 28, overflow: 'hidden', backgroundColor: '#35322E', alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: '#000' },
  frame: { width: 250, height: 150, borderWidth: 4, borderColor: colors.green, borderRadius: 16 },
  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(38,36,34,.6)', alignItems: 'center', justifyContent: 'center' },
  permission: { padding: 24, gap: 14, alignSelf: 'stretch' },
  samples: { gap: 10 },
  sample: { width: '48%', flexGrow: 1, padding: 10, borderRadius: 14, backgroundColor: colors.ground, borderWidth: 2.5, borderColor: '#000' },
  palRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, height: 52, borderRadius: 16, paddingHorizontal: 16, fontSize: 16, fontFamily: font.body, backgroundColor: 'rgba(255,255,255,.12)', color: colors.cream },
  go: { height: 52, paddingHorizontal: 18, borderRadius: 16, backgroundColor: colors.green, borderWidth: 2.5, borderColor: '#000', alignItems: 'center', justifyContent: 'center' },
});
