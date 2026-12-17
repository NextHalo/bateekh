import { activity } from '../activity';
// Ask bateekh. Mode: "Guided answers" (no AI model): questions are matched to answers built
// from your own records, with the evidence for each. Conversations stay on this phone.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { answer, EXAMPLES, type Action, type Answer, type AskData, type Evidence } from '../assistant/guided';
import { Icon } from '../components/Icon';
import { Pal } from '../components/Pal';
import { Btn, Header, Pill, RoundBtn, T } from '../components/ui';
import { addListItem, createList, latestPrices, lists as allLists, listPantry, productKeyOf } from '../db/repo';
import { isRTL, t } from '../i18n';
import type { Nav } from '../nav';
import type { ScanRecord } from '../scan';
import { useStore } from '../store';
import { colors, font } from '../theme';
import { inbox } from '../watch';

const STORE = 'bateekh:ask:v1';

interface Msg {
  id: string;
  role: 'you' | 'bateekh';
  text: string;
  /** Shown so far, while the answer is still appearing. */
  shown?: number;
  stopped?: boolean;
  evidence?: Evidence[];
  actions?: Action[];
  choose?: Answer['choose'];
  missing?: string;
  /** The question this answers, for retry. */
  q?: string;
  intent?: Answer['intent'];
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function AskScreen({ nav, id, ids }: { nav: Nav; id?: string; ids?: string[] }) {
  const st = useStore();
  const [ctxId, setCtxId] = useState<string | undefined>(id);
  const [ctxIds, setCtxIds] = useState<string[] | undefined>(ids);
  const product = ctxId ? st.history.find((h) => h.id === ctxId) ?? null : null;
  const compare = (ctxIds ?? []).map((x) => st.history.find((h) => h.id === x)).filter(Boolean) as ScanRecord[];
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState('');
  const [confirming, setConfirming] = useState<{ msg: string; action: Action } | null>(null);
  const [data, setData] = useState<AskData | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Load the conversation (text and evidence only) and the records answers are built from.
  useEffect(() => {
    AsyncStorage.getItem(STORE)
      .then((v) => v && setMsgs((JSON.parse(v) as Msg[]).map((m) => ({ ...m, shown: undefined, actions: undefined }))))
      .catch(() => {});
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, []);
  useEffect(() => {
    (async () => {
      const pantry = st.db ? await listPantry(st.db) : [];
      const pr = st.db ? await latestPrices(st.db, [...new Set(st.history.map(productKeyOf))]) : new Map();
      const ev = st.db ? await inbox(st.db, 50) : [];
      setData({
        history: st.history,
        pantry: pantry.map((p) => ({ id: p.id, product_key: p.product_key, name: p.name })),
        inbox: ev,
        prices: new Map([...pr].map(([k, v]) => [k, { minor: v.amount_minor, currency: v.currency }])),
        avoid: st.avoidAll,
        preferCertified: st.preferCertified,
        dietary: st.dietary,
      });
    })();
  }, [st.db, st.history.length, st.dataVersion]);
  useEffect(() => {
    const keep = msgs.filter((m) => m.shown == null).slice(-40).map(({ actions, ...m }) => m);
    AsyncStorage.setItem(STORE, JSON.stringify(keep)).catch(() => {});
  }, [msgs]);

  const busy = msgs.some((m) => m.shown != null);

  function ask(question: string, productOverride?: ScanRecord | null) {
    if (question.trim()) activity('ask1');
    const text = question.trim();
    if (!text || !data || busy) return;
    setQ('');
    setConfirming(null);
    const a = answer(text, { product: productOverride === undefined ? product : productOverride, compare }, data);
    const reply: Msg = { id: uid(), role: 'bateekh', text: a.text, shown: 0, evidence: a.evidence, actions: a.actions, choose: a.choose, missing: a.missing, q: text, intent: a.intent };
    setMsgs((m) => [...m, { id: uid(), role: 'you', text }, reply]);
    // The answer appears a few words at a time so it can be read as it comes, and stopped.
    const words = a.text.split(/(\s+)/);
    let i = 0;
    if (timer.current) clearInterval(timer.current);
    timer.current = setInterval(() => {
      i += 3;
      const shown = words.slice(0, i).join('').length;
      setMsgs((m) => m.map((x) => (x.id === reply.id ? { ...x, shown: i >= words.length ? undefined : shown } : x)));
      if (i >= words.length && timer.current) clearInterval(timer.current);
      scroll.current?.scrollToEnd({ animated: true });
    }, 40);
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    setMsgs((m) => m.map((x) => (x.shown != null ? { ...x, text: x.text.slice(0, x.shown), shown: undefined, stopped: true, actions: [], evidence: [] } : x)));
  }

  async function run(a: Action) {
    setConfirming(null);
    if (a.kind === 'swaps' && a.ids?.[0]) return nav.go({ name: 'swaps', id: a.ids[0] });
    if (a.kind === 'open' && a.ids?.[0]) return nav.go({ name: 'manual', editId: a.ids[0] });
    if (a.kind === 'owner') return nav.go({ name: 'owner', query: a.query });
    if (a.kind === 'compare' && a.ids) return nav.go({ name: 'compare', ids: a.ids });
    if (a.kind === 'add-to-list' && a.scan && st.db) {
      const ls = await allLists(st.db);
      const listId = ls[0]?.id ?? (await createList(st.db, t('Shopping list')));
      await addListItem(st.db, listId, { label: [a.scan.brand, a.scan.name].filter(Boolean).join(' '), productKey: productKeyOf(a.scan) });
      st.bumpData();
      setMsgs((m) => [...m, { id: uid(), role: 'bateekh', text: t('Added to "{x}"', { x: ls[0]?.name ?? t('Shopping list') }) }]);
    }
  }

  const ctxLabel = compare.length > 1 ? t('Comparing {n} products', { n: compare.length }) : product ? product.name : null;
  const last = [...msgs].reverse().find((m) => m.role === 'bateekh');

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header
        title={t('Ask bateekh')}
        onBack={nav.back}
        right={msgs.length ? <RoundBtn icon="trash" label={t('Clear conversation')} onPress={() => { stop(); setMsgs([]); AsyncStorage.removeItem(STORE).catch(() => {}); }} /> : undefined}
      />
      <View style={s.mode}>
        <Pill label={t('Guided answers')} shadow={false} />
        <T v="small" style={{ flex: 1 }}>{t('Answers from your saved records, not an AI model. Nothing leaves your phone.')}</T>
      </View>
      {ctxLabel && (
        <View style={s.ctx}>
          <Icon name={compare.length > 1 ? 'list' : 'box'} size={16} />
          <T v="bodyBold" numberOfLines={1} style={{ flex: 1 }}>{t('About: {x}', { x: ctxLabel })}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Stop asking about this')} onPress={() => (setCtxId(undefined), setCtxIds(undefined))} style={s.x}>
            <Icon name="close" size={16} />
          </Pressable>
        </View>
      )}

      <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 24 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {msgs.length === 0 && (
          <View style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
              <Pal size={56} mood="happy" char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
              <View style={[s.bot, { flex: 1 }]}>
                <T>{product ? t('Ask me anything about {x}.', { x: product.name }) : t('Ask me about the products you’ve scanned, your pantry or your watched products.')}</T>
              </View>
            </View>
          </View>
        )}
        {msgs.map((m) =>
          m.role === 'you' ? (
            <View key={m.id} style={s.you}>
              <T style={{ color: colors.cream }}>{m.text}</T>
            </View>
          ) : (
            <View key={m.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
                <Pal size={40} mood={m.missing ? 'thinking' : 'happy'} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
                <View style={[s.bot, { flex: 1 }]} accessibilityLiveRegion="polite">
                  <T selectable>{m.shown != null ? m.text.slice(0, m.shown) + '…' : m.text}</T>
                  {m.stopped && <T v="small" style={{ color: colors.muted }}>{t('Stopped.')}</T>}
                  {m.missing && m.shown == null && <T v="small" style={{ color: colors.muted }}>{t('Missing: {x}', { x: m.missing })}</T>}
                </View>
              </View>
              {m.shown == null && m.choose && (
                <View style={s.wrap}>
                  {m.choose.map((c) => (
                    <Pressable key={c.id} accessibilityRole="button" onPress={() => ask(m.q ?? '', st.history.find((h) => h.id === c.id) ?? null)} style={s.chip}>
                      <T v="bodyBold" style={{ fontSize: 14 }}>{c.label}</T>
                    </Pressable>
                  ))}
                </View>
              )}
              {m.shown == null && m.evidence?.map((e, i) => (
                <Pressable key={i} accessibilityRole={e.open ? 'button' : undefined} disabled={!e.open} accessibilityHint={e.open ? t('Opens the saved record') : undefined} onPress={() => e.open && nav.go(e.open as any)} style={[s.ev, { borderLeftColor: e.tone === 'bad' ? colors.haramText : e.tone === 'doubt' ? colors.doubtText : e.tone === 'good' ? colors.halalText : colors.muted }]}>
                  <T v="bodyBold">{e.title}</T>
                  <T v="small">{e.detail}</T>
                </Pressable>
              ))}
              {m.shown == null && m.actions && m.actions.length > 0 && (
                <View style={s.wrap}>
                  {m.actions.map((a, i) => (
                    <Btn key={i} small kind="secondary" label={a.label} onPress={() => (a.confirm ? setConfirming({ msg: m.id, action: a }) : run(a))} />
                  ))}
                </View>
              )}
              {confirming?.msg === m.id && (
                <View style={s.confirm}>
                  <T v="bodyBold">{confirming.action.confirm}</T>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn small label={t('Yes')} onPress={() => run(confirming.action)} />
                    <Btn small kind="secondary" label={t('No')} onPress={() => setConfirming(null)} />
                  </View>
                </View>
              )}
              {m === last && m.shown == null && m.q && (
                <Pressable accessibilityRole="button" onPress={() => ask(m.q!)} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                  <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Ask again')}</T>
                </Pressable>
              )}
            </View>
          ),
        )}
        {msgs.length === 0 && (
          <View style={s.wrap}>
            {EXAMPLES.map((e) => (
              <Pressable key={e} accessibilityRole="button" onPress={() => ask(t(e))} style={s.chip}>
                <T v="bodyBold" style={{ fontSize: 14 }}>{t(e)}</T>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {msgs.length > 0 && !q && !busy && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 12, paddingVertical: 8 }} style={{ flexGrow: 0, flexShrink: 0, minHeight: 62, borderTopWidth: 1.5, borderTopColor: colors.hairline }}>
          {EXAMPLES.map((e) => (
            <Pressable key={e} accessibilityRole="button" onPress={() => ask(t(e))} style={s.chip}>
              <T v="bodyBold" style={{ fontSize: 14 }}>{t(e)}</T>
            </Pressable>
          ))}
        </ScrollView>
      )}
      <View style={s.bar}>
        <TextInput
          maxLength={300}
          value={q}
          onChangeText={setQ}
          placeholder={t('Ask a question')}
          placeholderTextColor={colors.placeholder}
          onSubmitEditing={() => ask(q)}
          returnKeyType="send"
          accessibilityLabel={t('Ask a question')}
          style={[s.input, isRTL() && { textAlign: 'right' }]}
        />
        {busy ? (
          <RoundBtn icon="close" label={t('Stop')} onPress={stop} />
        ) : (
          <RoundBtn icon="chat" label={t('Send')} onPress={() => ask(q)} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  mode: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  ctx: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingLeft: 12, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.soft },
  x: { minWidth: 44, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  you: { alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: colors.ink, borderRadius: 18, borderBottomRightRadius: 4, padding: 12 },
  bot: { backgroundColor: colors.card, borderRadius: 18, borderBottomLeftRadius: 4, borderWidth: 2, borderColor: colors.line, padding: 12, gap: 4 },
  ev: { marginLeft: 50, padding: 10, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.hairline, borderLeftWidth: 5, gap: 2, minHeight: 44 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginLeft: 50 },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' },
  confirm: { marginLeft: 50, padding: 12, borderRadius: 14, backgroundColor: colors.doubtBg, gap: 8 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderTopWidth: 2.5, borderTopColor: colors.line, backgroundColor: colors.ground },
  input: { flex: 1, minHeight: 48, borderRadius: 24, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 16, fontSize: 16, fontFamily: font.body, color: colors.ink },
});
