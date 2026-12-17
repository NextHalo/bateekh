// Share a result as an image: 4:5 for feed posts, 9:16 for Instagram / TikTok / WhatsApp stories.
// The phone's share sheet lists every installed app (Instagram, TikTok, Facebook, WhatsApp, Messages…).
import * as Sharing from 'expo-sharing';
import React, { useRef, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Pal, Slice } from '../components/Pal';
import { Btn, Header, Screen, T } from '../components/ui';
import { SHARE_URL } from '../config';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { assessmentOf, boycottMatchOf, boycottOf, type ScanRecord } from '../scan';
import { useStore } from '../store';
import { colors, font } from '../theme';
import { DEMO } from '../demo';
import { boycottWord, coverageText, headline, ingredientMark, ingredientWord } from '../verdict';
import { t } from '../i18n';
import { niceError } from '../errors';

const CARD_W = 300;
const FORMATS = { post: { label: 'Post 4:5', ratio: 5 / 4, out: [1080, 1350] }, story: { label: 'Story 9:16', ratio: 16 / 9, out: [1080, 1920] } } as const;

/** Plain-text share. Keeps the uncertainty, the coverage, the sources and the date. No private notes. */
export function shareText(r: ScanRecord) {
  const v = headline(r);
  const a = assessmentOf(r);
  const m = boycottMatchOf(r);
  return [
    `${r.name}${r.brand ? ` (${r.brand})` : ''}: ${v.head}`,
    a ? `${t('Ingredients')}: ${ingredientWord(a.state)} · ${coverageText(a)}` : '',
    `${t('Boycott lists')}: ${boycottWord(m)}${m.state === 'listed' && m.list ? ` (${t(m.list.name)})` : ''}`,
    r.source ? t('Source: {x}, {d}', { x: t(r.source.name), d: new Date(r.source.retrievedAt).toLocaleDateString() }) : '',
    r.kind === 'demo' ? t('Demo sample, not a real product record') : '',
    t('Checked with bateekh 🍉 {url}', { url: SHARE_URL }),
  ]
    .filter(Boolean)
    .join('\n');
}

export function ShareScreen({ nav, id }: { nav: Nav; id: string }) {
  const st = useStore();
  const r = st.history.find((h) => h.id === id);
  const [fmt, setFmt] = useState<keyof typeof FORMATS>('story');
  const [busy, setBusy] = useState(false);
  const card = useRef<any>(null); // the native view that gets captured as an image
  if (!r) return <View style={{ flex: 1 }}><Header onBack={nav.back} /></View>;

  const done = () => {
    st.progress('share');
    st.award('share');
  };

  async function shareImage() {
    setBusy(true);
    try {
      const [w, h] = FORMATS[fmt].out;
      const uri = await captureRef(card, { format: 'png', quality: 1, width: w, height: h, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) throw new Error(t('Sharing is not available on this device.'));
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('Share your bateekh result') });
      done();
    } catch (e: any) {
      Alert.alert(t('Could not share'), niceError(e));
    } finally {
      setBusy(false);
    }
  }

  const v = headline(r);
  const a = assessmentOf(r);
  const m = boycottMatchOf(r);
  const b = boycottOf(r);
  const hs = a?.state === 'flagged' ? { bg: colors.haramBg, fg: colors.haramText } : a?.state === 'needs-check' ? { bg: colors.doubtBg, fg: colors.doubtText } : a?.state === 'no-flags' ? { bg: colors.halalBg, fg: colors.halalText } : { bg: colors.unknownBg, fg: colors.unknownText };
  const story = fmt === 'story';

  return (
    <View style={{ flex: 1 }}>
      <Header title={t("Share")} onBack={nav.back} />
      <Screen style={{ alignItems: 'center' }}>
        <View style={s.toggle}>
          {(Object.keys(FORMATS) as (keyof typeof FORMATS)[]).map((k) => (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: fmt === k }} onPress={() => setFmt(k)} style={[s.opt, fmt === k && { backgroundColor: colors.ink }]}>
              <T v="bodyBold" style={{ color: fmt === k ? colors.cream : colors.ink }}>{t(FORMATS[k].label)}</T>
            </Pressable>
          ))}
        </View>

        {/* The card that becomes the image */}
        <View ref={card} collapsable={false} style={[s.card, { width: CARD_W, height: CARD_W * FORMATS[fmt].ratio }]}>
          <View style={s.brand}>
            <Slice size={26} />
            <T style={s.logo}>bateekh</T>
          </View>
          <View style={{ alignItems: 'center', gap: story ? 10 : 6 }}>
            <Pal size={story ? 120 : 84} mood={v.mood} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
            <T v="label" style={{ color: colors.muted, textAlign: 'center' }} numberOfLines={1}>{r.brand || t('I checked')}</T>
            <T style={[s.name, { fontSize: story ? 22 : 19 }]} numberOfLines={2}>{r.name}</T>
            <T style={[s.verdict, { fontSize: story ? 26 : 22 }]} numberOfLines={2}>{v.head}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={[s.tile, { backgroundColor: hs.bg }]}>
              <T style={[s.tileLabel, { color: hs.fg }]}>{t('INGREDIENTS')}</T>
              <T style={[s.tileValue, { color: hs.fg }]} numberOfLines={2}>{a ? `${ingredientMark[a.state]} ${ingredientWord(a.state)}` : '–'}</T>
              {a ? <T style={[s.tileLabel, { color: hs.fg }]} numberOfLines={1}>{coverageText(a)}</T> : null}
            </View>
            <View style={[s.tile, { backgroundColor: b ? colors.ink : colors.card }]}>
              <T style={[s.tileLabel, { color: b ? colors.cream : colors.ink }]}>{t('BOYCOTT LISTS')}</T>
              <T style={[s.tileValue, { color: b ? colors.cream : colors.ink }]} numberOfLines={2}>{boycottWord(m)}</T>
            </View>
          </View>
          <T style={s.alt} numberOfLines={2}>
            {[r.kind === 'demo' ? t('Demo sample') : null, r.source ? t('Source: {x}, {d}', { x: t(r.source.name), d: new Date(r.source.retrievedAt).toLocaleDateString() }) : null, r.kept != null ? t('I put it back (est. {x})', { x: formatMoney(r.kept, st.currency) }) : null].filter(Boolean).join(' · ')}
          </T>
          <View style={s.foot}>
            <T style={s.footText} numberOfLines={1}>{t('Check yours at {url}', { url: SHARE_URL })}</T>
          </View>
        </View>

        <View style={{ alignSelf: 'stretch', gap: 10 }}>
          {DEMO ? (
            <Btn label={t("Share image (phone app only)")} icon="share" onPress={done} />
          ) : (
            <Btn label={t("Share image")} icon="share" busy={busy} onPress={shareImage} />
          )}
          <T v="small" style={{ textAlign: 'center' }}>{t("Pick Instagram, TikTok, Facebook, WhatsApp or any app from the list.")}</T>
          <Btn
            label={t("Share as text")}
            kind="secondary"
            small
            onPress={async () => {
              try {
                const res = await Share.share({ message: shareText(r) });
                if (res.action === Share.sharedAction) done();
              } catch {}
            }}
          />
        </View>
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  toggle: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  opt: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', boxShadow: `2px 2px 0px 0px ${colors.ink}` },
  card: { backgroundColor: colors.cream, borderRadius: 24, borderWidth: 3, borderColor: colors.line, padding: 18, justifyContent: 'space-between', overflow: 'hidden' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center' },
  logo: { fontFamily: font.display, fontSize: 22, color: colors.ink },
  name: { fontFamily: font.displayMed, color: colors.ink, textAlign: 'center' },
  verdict: { fontFamily: font.display, color: colors.ink, textAlign: 'center', lineHeight: 30 },
  tile: { flex: 1, borderRadius: 16, borderWidth: 2.5, borderColor: colors.line, padding: 10, gap: 4 },
  tileLabel: { fontFamily: font.bodyBold, fontSize: 10, letterSpacing: 0.8 },
  tileValue: { fontFamily: font.display, fontSize: 17 },
  alt: { fontFamily: font.bodyMed, fontSize: 13, color: colors.ink, textAlign: 'center' },
  foot: { backgroundColor: colors.ink, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12, alignSelf: 'center' },
  footText: { fontFamily: font.bodyBold, fontSize: 12, color: colors.cream },
});
