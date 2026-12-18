// Share a result as an image: 4:5 for feed posts, 9:16 for Instagram / TikTok / WhatsApp stories.
import { weekOf } from '../recap';
// The phone's share sheet lists every installed app (Instagram, TikTok, Facebook, WhatsApp, Messages…).
import * as Sharing from 'expo-sharing';
import React, { useRef, useState } from 'react';
import { Alert, Image, Pressable, Share, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Pal, Slice } from '../components/Pal';
import { Btn, Header, Screen, T } from '../components/ui';
import { SHARE_URL } from '../config';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { assessmentOf, boycottMatchOf, type ScanRecord } from '../scan';
import { useStore } from '../store';
import { colors, font } from '../theme';
import { DEMO } from '../demo';
import { banner, boycottWord, coverageText, verdictColours } from '../verdict';
import { halalOf, VERDICT_MARK, VERDICT_WORD } from '../halal/verdict';
import { t } from '../i18n';
import { niceError } from '../errors';

const CARD_W = 300;
const BANNER_BG = { bad: colors.haramBg, good: colors.halalBg, doubt: colors.doubtBg, unknown: colors.unknownBg } as const;
const FORMATS = { post: { label: 'Post 4:5', ratio: 5 / 4, out: [1080, 1350] }, story: { label: 'Story 9:16', ratio: 16 / 9, out: [1080, 1920] } } as const;

/** Plain-text share. Keeps the uncertainty, the coverage, the sources and the date. No private notes. */
export function shareText(r: ScanRecord) {
  const v = banner(r);
  const a = assessmentOf(r);
  const m = boycottMatchOf(r);
  return [
    `${r.name}${r.brand ? ` (${r.brand})` : ''}: ${v.head}`,
    a ? `${t('Halal check')}: ${VERDICT_MARK[halalOf(r).verdict]} ${t(VERDICT_WORD[halalOf(r).verdict])} · ${coverageText(a)}` : '',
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
  const [photoFailed, setPhotoFailed] = useState(false);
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

  const v = banner(r);
  const a = assessmentOf(r);
  const m = boycottMatchOf(r);
  const hv = halalOf(r).verdict;
  const hs = verdictColours(hv, colors);
  const story = fmt === 'story';
  const listed = m.state === 'listed';
  const photo = !photoFailed && r.imageUrl && /^https:\/\//.test(r.imageUrl) ? r.imageUrl : null;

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
            {photo ? (
              // The product photo, so whoever sees the card knows what was scanned; the pal stands beside it.
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
                <View style={[s.photoBox, { width: story ? 132 : 74, height: story ? 132 : 74 }]}>
                  <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="contain" onError={() => setPhotoFailed(true)} accessibilityLabel={t('Product photo')} />
                </View>
                <Pal size={story ? 92 : 56} mood={v.mood} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
              </View>
            ) : (
              <Pal size={story ? 120 : 84} mood={v.mood} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
            )}
            <T v="label" style={{ color: colors.muted, textAlign: 'center' }} numberOfLines={1}>{r.brand || t('I checked')}</T>
            <T style={[s.name, { fontSize: story ? 22 : 19 }]} numberOfLines={2}>{r.name}</T>
            <View style={[s.banner, { backgroundColor: BANNER_BG[v.tone] }]}>
              <T style={[s.verdict, { fontSize: story ? 24 : 20 }]} numberOfLines={2}>{v.head}</T>
              {story ? <T style={s.sub} numberOfLines={2}>{v.sub}</T> : null}
            </View>
          </View>
          {/* The two tilted tiles from the result screen */}
          <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 2 }}>
            <View style={[s.tile, { backgroundColor: a && hv !== 'not-food' ? hs.bg : colors.unknownBg, transform: [{ rotate: '-3deg' }] }]}>
              <T style={[s.tileLabel, { color: a ? hs.fg : colors.unknownText }]}>{t('HALAL')}</T>
              <T style={[s.tileValue, { color: a ? hs.fg : colors.unknownText }]} numberOfLines={2}>{hv === 'not-food' ? t('Not food') : a ? (hv === 'certified' ? t('Halal label') : t(VERDICT_WORD[hv])) : t('Not checked')}</T>
            </View>
            <View style={[s.tile, { backgroundColor: listed ? colors.boycott : colors.card, transform: [{ rotate: '3deg' }] }]}>
              <T style={[s.tileLabel, { color: listed ? colors.paper : colors.ink }]}>{t('BOYCOTT')}</T>
              {listed ? <Slice size={22} /> : null}
              <T style={[s.tileValue, { color: listed ? colors.paper : colors.ink }]} numberOfLines={2}>{listed ? t('Boycotted') : m.state === 'no-match' ? t('Not listed') : boycottWord(m)}</T>
            </View>
          </View>
          <T style={s.alt} numberOfLines={3}>
            {[
              listed && m.entry?.a.length ? t('Try instead: {x}', { x: m.entry.a.slice(0, 3).join(', ') }) : null,
              r.kept != null ? t('I put it back (est. {x})', { x: formatMoney(r.kept, st.currency) }) : null,
              r.kind === 'demo' ? t('Demo sample') : null,
            ].filter(Boolean).join(' · ')}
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
  opt: { flex: 1, minHeight: 44, borderRadius: 22, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', boxShadow: `2px 2px 0px 0px ${colors.shadow}` },
  card: { backgroundColor: colors.cream, borderRadius: 24, borderWidth: 3, borderColor: colors.line, padding: 18, justifyContent: 'space-between', overflow: 'hidden' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center' },
  // Always white behind the photo: product shots are made on white, in light or dark mode.
  photoBox: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, padding: 6, overflow: 'hidden', transform: [{ rotate: '-3deg' }], boxShadow: `3px 3px 0px 0px ${colors.shadow}` },
  logo: { fontFamily: font.display, fontSize: 22, color: colors.ink },
  name: { fontFamily: font.displayMed, color: colors.ink, textAlign: 'center' },
  verdict: { fontFamily: font.display, color: colors.ink, textAlign: 'center', lineHeight: 28 },
  banner: { alignSelf: 'stretch', borderRadius: 16, borderWidth: 2.5, borderColor: colors.line, paddingVertical: 8, paddingHorizontal: 10, gap: 2 },
  sub: { fontFamily: font.bodyMed, fontSize: 13, color: colors.ink, textAlign: 'center' },
  tile: { flex: 1, borderRadius: 16, borderWidth: 2.5, borderColor: colors.line, padding: 10, gap: 4, boxShadow: `2px 2px 0px 0px ${colors.shadow}` },
  tileLabel: { fontFamily: font.bodyBold, fontSize: 10, letterSpacing: 0.8 },
  tileValue: { fontFamily: font.display, fontSize: 17 },
  alt: { fontFamily: font.bodyMed, fontSize: 13, color: colors.ink, textAlign: 'center' },
  foot: { backgroundColor: colors.ink, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12, alignSelf: 'center' },
  footText: { fontFamily: font.bodyBold, fontSize: 12, color: colors.cream },
});

/** "My week with bateekh": the Home weekly recap as an image. */
export function RecapShareScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [fmt, setFmt] = useState<keyof typeof FORMATS>('story');
  const [busy, setBusy] = useState(false);
  const card = useRef<any>(null);
  const w = weekOf(st.history, Date.now(), DEMO);
  const story = fmt === 'story';
  const done = () => {
    st.progress('share');
    st.award('share');
  };
  async function shareImage() {
    setBusy(true);
    try {
      const [cw, ch] = FORMATS[fmt].out;
      const uri = await captureRef(card, { format: 'png', quality: 1, width: cw, height: ch, result: 'tmpfile' });
      if (!(await Sharing.isAvailableAsync())) throw new Error(t('Sharing is not available on this device.'));
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('Share your week') });
      done();
    } catch (e: any) {
      Alert.alert(t('Could not share'), niceError(e));
    } finally {
      setBusy(false);
    }
  }
  const tiles: [string, string, string, string][] = [
    [String(w.scans), t('products checked'), colors.card, colors.ink],
    [String(w.caught), t('not halal or doubtful caught'), colors.doubtBg, colors.doubtText],
    [String(w.putBack), t('boycotted products put back'), colors.boycott, colors.paper],
    [String(st.streakNow), t('day streak'), colors.goldBg, colors.ink],
  ];
  const text = [
    t('My week with bateekh 🍉'),
    t('{n} products checked · {c} not halal or doubtful caught · {p} boycotted products put back · {s}-day streak', { n: w.scans, c: w.caught, p: w.putBack, s: st.streakNow }),
    t('Check yours at {url}', { url: SHARE_URL }),
  ].join('\n');
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Share your week')} onBack={nav.back} />
      <Screen style={{ alignItems: 'center' }}>
        <View style={s.toggle}>
          {(Object.keys(FORMATS) as (keyof typeof FORMATS)[]).map((k) => (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: fmt === k }} onPress={() => setFmt(k)} style={[s.opt, fmt === k && { backgroundColor: colors.ink }]}>
              <T v="bodyBold" style={{ color: fmt === k ? colors.cream : colors.ink }}>{t(FORMATS[k].label)}</T>
            </Pressable>
          ))}
        </View>
        <View ref={card} collapsable={false} style={[s.card, { width: CARD_W, height: CARD_W * FORMATS[fmt].ratio }]}>
          <View style={s.brand}>
            <Slice size={26} />
            <T style={s.logo}>bateekh</T>
          </View>
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Pal size={story ? 110 : 76} mood="excited" char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
            <T style={[s.verdict, { fontSize: story ? 24 : 20 }]}>{t('My week with bateekh')}</T>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' }}>
            {tiles.map(([n, label, bg, fg], i) => (
              <View key={i} style={[s.tile, { flexBasis: '46%', flexGrow: 0, backgroundColor: bg, transform: [{ rotate: `${i % 2 ? 2.5 : -2.5}deg` }] }]}>
                <T style={[s.tileValue, { color: fg, fontSize: story ? 26 : 20 }]}>{n}</T>
                <T style={[s.tileLabel, { color: fg, letterSpacing: 0 }]} numberOfLines={2}>{label}</T>
              </View>
            ))}
          </View>
          <View style={s.foot}>
            <T style={s.footText} numberOfLines={1}>{t('Check yours at {url}', { url: SHARE_URL })}</T>
          </View>
        </View>
        <View style={{ alignSelf: 'stretch', gap: 10 }}>
          {DEMO ? <Btn label={t('Share image (phone app only)')} icon="share" onPress={done} /> : <Btn label={t('Share image')} icon="share" busy={busy} onPress={shareImage} />}
          <Btn
            label={t('Share as text')}
            kind="secondary"
            small
            onPress={async () => {
              try {
                const res = await Share.share({ message: text });
                if (res.action === Share.sharedAction) done();
              } catch {}
            }}
          />
        </View>
      </Screen>
    </View>
  );
}
