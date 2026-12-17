// Product reports: users send them, you (the admin) approve or reject them.
// Approved reports show up for everyone on their next scan of that product.
import * as ImagePicker from 'expo-image-picker';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { adminQueue, mySubmissions, photoUrl, reviewSubmission, submitReport, type Submission } from '../api/backend';
import { useAuth } from '../auth';
import { refreshCommunity } from '../community';
import { Btn, Card, Field, Header, Pill, Screen, T } from '../components/ui';
import { XP } from '../game';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { t } from '../i18n';
import { niceError } from '../errors';

type Kind = 'haram' | 'boycott';

export function ReportScreen({ nav, id }: { nav: Nav; id?: string }) {
  const st = useStore();
  const auth = useAuth();
  const r = id ? st.history.find((h) => h.id === id) : undefined;
  const [name, setName] = useState(r?.name ?? '');
  const [brand, setBrand] = useState(r?.brand ?? '');
  const [barcode, setBarcode] = useState(r?.barcode ?? '');
  const [kinds, setKinds] = useState<Kind[]>([]);
  const [reason, setReason] = useState('');
  const [link, setLink] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (k: Kind) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));

  async function pick(camera: boolean) {
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'], quality: 0.4, allowsEditing: true, exif: false,
      // iPhones save photos as HEIC, which many screens can't show. Ask iOS for a JPEG copy.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  }

  async function send() {
    setBusy(true);
    try {
      await submitReport({ product_name: name.trim(), brand: brand.trim(), barcode: barcode.trim() || undefined, kinds, reason: reason.trim(), source_url: link.trim() || undefined, photoUri: photo ?? undefined });
      st.addXP(XP.report);
      Alert.alert(t('Thanks! Report sent'), t("We'll check it and let you know in My reports."));
      nav.back();
    } catch (e: any) {
      Alert.alert(t('Could not send'), niceError(e));
    } finally {
      setBusy(false);
    }
  }

  if (!auth.session) {
    return (
      <View style={{ flex: 1 }}>
        <Header title={t("Report a product")} onBack={nav.back} />
        <Screen>
          <Card>
            <T v="h3">{t("Sign in to send reports")}</T>
            <T>{t("So we can tell you when your report is approved, and stop spam.")}</T>
          </Card>
          <Btn label={t("Sign in")} onPress={() => nav.go({ name: 'signin', then: { name: 'report', id } })} />
        </Screen>
      </View>
    );
  }

  const ok = name.trim().length > 1 && brand.trim().length > 0 && kinds.length > 0 && reason.trim().length >= 10;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={t("Report a product")} onBack={nav.back} />
      <Screen>
        <T>{t("Know something we got wrong or missed? Tell us. Every report is checked before it goes live.")}</T>
        <T v="bodyBold">{t("What's the problem?")}</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {([['haram', t('Not halal')], ['boycott', t('Should be boycotted')]] as [Kind, string][]).map(([k, label]) => {
            const on = kinds.includes(k);
            return (
              <Pressable key={k} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggle(k)} style={[s.chip, on && { backgroundColor: colors.ink }]}>
                <T v="bodyBold" style={{ color: on ? colors.cream : colors.ink }}>{label}</T>
              </Pressable>
            );
          })}
        </View>
        <Field label={t("Product name")} value={name} onChangeText={setName} placeholder={t("e.g. Chocolate wafer bar")} />
        <Field label={t("Brand")} value={brand} onChangeText={setBrand} placeholder={t("e.g. Example Foods")} />
        <Field label={t("Barcode (optional)")} value={barcode} onChangeText={setBarcode} keyboardType="number-pad" placeholder={t("The number under the barcode")} />
        <Field label={t("Why?")} value={reason} onChangeText={setReason} multiline placeholder={t("e.g. Contains pork gelatin (see ingredients photo)")} />
        <Field label={t("Source link (optional)")} value={link} onChangeText={setLink} autoCapitalize="none" keyboardType="url" placeholder={t("https://")} />
        <T v="bodyBold">{t("Photo of the label (optional)")}</T>
        {photo ? (
          <View style={{ gap: 8 }}>
            <Image source={{ uri: photo }} style={s.photo} />
            <Btn label={t("Remove photo")} kind="secondary" small onPress={() => setPhoto(null)} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn label={t("Camera")} icon="camera" kind="secondary" small onPress={() => pick(true)} style={{ flex: 1 }} />
            <Btn label={t("Photos")} icon="image" kind="secondary" small onPress={() => pick(false)} style={{ flex: 1 }} />
          </View>
        )}
        <Btn label={t("Send report")} busy={busy} disabled={!ok} onPress={send} />
        {!ok && <T v="small">{t("Pick a problem, add the product name and brand, and say why in a sentence.")}</T>}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const STATUS_LOOK = {
  pending: { label: 'Waiting', bg: colors.doubtBg, fg: colors.doubtText },
  approved: { label: 'Approved', bg: colors.halalBg, fg: colors.halalText },
  rejected: { label: 'Not approved', bg: colors.haramBg, fg: colors.haramText },
};

function SubCard({ sub, children }: { sub: Submission; children?: React.ReactNode }) {
  const look = STATUS_LOOK[sub.status];
  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T v="h3">{sub.product_name}</T>
          <T v="small">{sub.brand}{sub.barcode ? ` · ${sub.barcode}` : ''}</T>
        </View>
        <Pill label={t(look.label)} bg={look.bg} fg={look.fg} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {sub.kinds.map((k) => <Pill key={k} label={k === 'haram' ? t('Not halal') : t('Boycott')} />)}
      </View>
      <T>{sub.reason}</T>
      {sub.source_url ? <T v="small" selectable>{sub.source_url}</T> : null}
      {sub.admin_note ? <T v="small">{t('Note from bateekh: {x}', { x: sub.admin_note })}</T> : null}
      <T v="small">{new Date(sub.created_at).toLocaleDateString()}</T>
      {children}
    </Card>
  );
}

export function MyReportsScreen({ nav }: { nav: Nav }) {
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const load = useCallback(() => mySubmissions().then(setSubs).catch(() => setSubs([])), []);
  useEffect(() => {
    load();
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <Header title={t("My reports")} onBack={nav.back} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} refreshControl={<RefreshControl refreshing={subs == null} onRefresh={load} />}>
        {subs?.length === 0 && <Card><T>{t("No reports yet. Use Report on any result to send one.")}</T></Card>}
        {subs?.map((x) => <SubCard key={x.id} sub={x} />)}
      </ScrollView>
    </View>
  );
}

export function AdminScreen({ nav }: { nav: Nav }) {
  const auth = useAuth();
  const [tab, setTab] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [subs, setSubs] = useState<Submission[] | null>(null);
  const load = useCallback(() => {
    setSubs(null);
    adminQueue(tab).then(setSubs).catch(() => setSubs([]));
  }, [tab]);
  useEffect(() => {
    load();
  }, [tab]);

  if (!auth.admin) {
    return (
      <View style={{ flex: 1 }}>
        <Header title={t("Review reports")} onBack={nav.back} />
        <Screen><T>{t("Only admins can see this page.")}</T></Screen>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={t("Review reports")} onBack={nav.back} />
      <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20 }}>
        {(['pending', 'approved', 'rejected'] as const).map((tb) => (
          <Pressable key={tb} accessibilityRole="tab" accessibilityState={{ selected: tab === tb }} onPress={() => setTab(tb)} style={[s.chip, { flex: 1 }, tab === tb && { backgroundColor: colors.ink }]}>
            <T v="bodyBold" style={{ color: tab === tb ? colors.cream : colors.ink }}>{tb === 'pending' ? t('Waiting') : tb === 'approved' ? t('Approved') : t('Rejected')}</T>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} refreshControl={<RefreshControl refreshing={subs == null} onRefresh={load} />}>
        {subs?.length === 0 && <Card><T>{t("Nothing here.")}</T></Card>}
        {subs?.map((x) => <AdminItem key={x.id} sub={x} onDone={load} />)}
      </ScrollView>
    </View>
  );
}

function AdminItem({ sub, onDone }: { sub: Submission; onDone: () => void }) {
  const [img, setImg] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    if (sub.photo_path) photoUrl(sub.photo_path).then(setImg);
  }, [sub.photo_path]);

  async function decide(d: 'approved' | 'rejected') {
    setBusy(d);
    try {
      await reviewSubmission(sub.id, d, note.trim() || undefined);
      refreshCommunity();
      onDone();
    } catch (e: any) {
      Alert.alert(t('Could not save'), niceError(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <SubCard sub={sub}>
      {img ? <Image source={{ uri: img }} style={s.photo} accessibilityLabel={t("Label photo sent with the report")} /> : null}
      <Field value={note} onChangeText={setNote} placeholder={t("Note to the person who sent it (optional)")} />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {sub.status !== 'approved' && <Btn label={t("Approve")} icon="check" kind="green" small busy={busy === 'approved'} onPress={() => decide('approved')} style={{ flex: 1 }} />}
        {sub.status !== 'rejected' && <Btn label={sub.status === 'approved' ? t('Remove') : t('Reject')} icon="close" kind="danger" small busy={busy === 'rejected'} onPress={() => decide('rejected')} style={{ flex: 1 }} />}
      </View>
    </SubCard>
  );
}

const s = StyleSheet.create({
  chip: { minHeight: 48, paddingHorizontal: 14, borderRadius: 24, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', boxShadow: `2px 2px 0px 0px ${colors.shadow}` },
  photo: { width: '100%', height: 220, borderRadius: 16, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.soft },
});
