import { activity } from '../activity';
// Catch the Halal: the pal catches halal food, dodges the rest and The Fake Peacekeeper.
// The monthly leaderboard lives on bateekh's server (no sign-in, a guest player ID on this phone).
import * as Haptics from 'expo-haptics';
import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { FOOD_XML, WARN_XML } from '../catch/art';
import * as B from '../catch/board';
import { bossSize, GAME_XP_PER_DAY, GROUND, newGame, step, xpForGame, type Food, type Game } from '../catch/engine';
import { MysteryPal } from '../catch/Mystery';
import { Pal } from '../components/Pal';
import { Btn, Card, Field, Header, T } from '../components/ui';
import { getLang, t } from '../i18n';
import type { Nav } from '../nav';
import { NetError } from '../net';
import { useStore } from '../store';
import { colors, isDark } from '../theme';

// The play area is always a light, sunny scene, so text drawn on it stays dark in dark mode too.
const SCENE_INK = colors.onFill;
const SCENE_GREEN = '#2E7D3A';

const BOSS = [require('../../assets/game/boss1.png'), require('../../assets/game/boss2.png'), require('../../assets/game/boss3.png')];
type Phase = 'start' | 'play' | 'paused' | 'over';

const FoodIcon = memo(function FoodIcon({ kind }: { kind: Food }) {
  return <SvgXml xml={FOOD_XML[kind]} width={48} height={48} />;
});

export function GameScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const win = useWindowDimensions();
  const boxH = Math.round(Math.max(420, Math.min(win.height * 0.62, 600)));
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  const [phase, setPhase] = useState<Phase>('start');
  const [, setTick] = useState(0);
  const g = useRef<Game | null>(null);
  const keys = useRef<{ left?: boolean; right?: boolean }>({});
  const session = useRef(false);
  const reduceMotion = useRef(false);
  const [local, setLocal] = useState<B.LocalGame | null>(null);
  const [nick, setNick] = useState('');
  const [nickMsg, setNickMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{ score: number; xp: number; capped: boolean; best: number; board: string | null; why: Game['over'] } | null>(null);
  const [board, setBoard] = useState<B.Board | null>(null);
  const [boardState, setBoardState] = useState<'loading' | 'ok' | 'offline' | 'error'>('loading');
  const [reporting, setReporting] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<string[]>([]);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled?.().then((v) => (reduceMotion.current = !!v)).catch(() => {});
    B.loadLocal().then((l) => {
      setLocal(l);
      setNick(l.player?.nick ?? '');
    });
  }, []);

  const refresh = useCallback(async (l: B.LocalGame | null) => {
    if (!st.network) {
      setBoardState('offline');
      return;
    }
    try {
      setBoard(await B.board(l?.player ?? null));
      setBoardState('ok');
      if (l?.player) {
        const won = await B.prizes(l.player);
        const fresh = st.addGameWins(won);
        if (fresh.length) setCelebrate(fresh);
      }
    } catch (e) {
      setBoardState(e instanceof NetError && (e.kind === 'offline' || e.kind === 'disabled' || e.kind === 'timeout') ? 'offline' : 'error');
    }
  }, [st.network]);
  useEffect(() => {
    if (local) refresh(local);
  }, [!!local, local?.player?.id, refresh]);

  // Pause when the app goes to the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') setPhase((p) => (p === 'play' ? 'paused' : p));
    });
    return () => sub.remove();
  }, []);

  // Arrow keys on the web preview and on tablets with keyboards.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const set = (on: boolean) => (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.current.left = on;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.current.right = on;
    };
    const down = set(true), up = set(false);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const buzz = (kind: 'light' | 'heavy') => {
    if (!st.haptics || Platform.OS === 'web') return;
    (kind === 'light' ? Haptics.selectionAsync() : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)).catch(() => {});
  };

  // The game loop.
  useEffect(() => {
    if (phase !== 'play' || !g.current) return;
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      const game = g.current!;
      if (keys.current.left) game.tx -= 420 * dt;
      if (keys.current.right) game.tx += 420 * dt;
      const ev = step(game, dt);
      if (ev.includes('hit')) buzz('heavy');
      else if (ev.includes('streak')) buzz('light');
      setTick((n) => n + 1);
      if (game.over) {
        finish(game);
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  async function start() {
    if (!size || !local) return;
    setNickMsg(null);
    let l = local;
    // Joining the leaderboard is optional: a name is enough, no account.
    const name = nick.trim();
    if (st.network && name && (!l.player || l.player.nick !== name)) {
      if (!B.nickOk(name)) {
        setNickMsg(t('Use 2–16 letters, numbers, spaces, dots or dashes.'));
        return;
      }
      try {
        if (l.player) {
          await B.rename(l.player, name);
          l = { ...l, player: { ...l.player, nick: name } };
        } else {
          l = { ...l, player: await B.register(name) };
        }
        setLocal(l);
        await B.saveLocal(l);
      } catch (e) {
        setNickMsg(e instanceof B.NickRejected ? t('Please choose a different name.') : t('Couldn’t reach the leaderboard. You can still play.'));
        if (e instanceof B.NickRejected) return;
      }
    }
    session.current = false;
    if (st.network && l.player) {
      B.startGame(l.player).then(() => (session.current = true)).catch(() => {});
    }
    g.current = newGame(size.W, size.H);
    setResult(null);
    setPhase('play');
  }

  async function finish(game: Game) {
    setPhase('over');
    const l0 = local ?? (await B.loadLocal());
    const day = B.today();
    const before = l0.xpDay === day ? l0.xpToday : 0;
    const xp = xpForGame(game.score, before);
    activity('game1');
    activity('game3');
    if (game.score >= 200) activity('game200');
    st.markActive(); // playing counts for the streak
    if (xp) st.addXP(xp);
    const l: B.LocalGame = { ...l0, best: Math.max(l0.best, game.score), xpDay: day, xpToday: before + xp };
    setLocal(l);
    await B.saveLocal(l);
    let boardMsg: string | null = null;
    if (game.score > 0 && l.player && st.network) {
      if (!session.current) boardMsg = t('This game couldn’t be checked by the leaderboard (no connection when it started).');
      else {
        try {
          const r = await B.submitScore(l.player, game.score);
          if (!r.ok) boardMsg = t('The leaderboard didn’t accept this score.');
          else boardMsg = r.improved ? t('New best this month! You’re on the leaderboard.') : t('Your best this month is still {n}.', { n: r.best ?? 0 });
        } catch {
          boardMsg = t('Couldn’t reach the leaderboard. Your score is saved on this phone.');
        }
      }
    } else if (game.score > 0 && !l.player) boardMsg = t('Add a player name before you play to join the leaderboard.');
    setResult({ score: game.score, xp, capped: before + xp >= GAME_XP_PER_DAY && game.score >= 50, best: l.best, board: boardMsg, why: game.over });
    refresh(l);
  }

  async function doReport(id: string) {
    if (!local?.player) return;
    const l = { ...local, hidden: [...new Set([...local.hidden, id])] };
    setLocal(l);
    await B.saveLocal(l);
    setReporting(null);
    B.report(local.player, id).catch(() => {});
  }

  async function leave() {
    if (!local?.player) return;
    try {
      await B.forget(local.player);
      const l = { ...local, player: null };
      setLocal(l);
      setNick('');
      await B.saveLocal(l);
      refresh(l);
    } catch {
      setNickMsg(t('Couldn’t reach the leaderboard. Try again when you’re online.'));
    }
  }

  const game = g.current;
  const R = game?.R ?? 36;
  const palSize = R * 3;
  const px = game && phase !== 'start' ? game.px : (size?.W ?? 300) / 2;
  const py = game?.py ?? (size ? size.H - GROUND - R * 1.05 : boxH - 80);
  const shake = game && game.shake > 0 && !reduceMotion.current ? { transform: [{ translateX: (Math.random() - 0.5) * 10 }, { translateY: (Math.random() - 0.5) * 6 }] } : null;
  const bs = bossSize(size?.W ?? 360);
  const ends = board ? Math.max(1, Math.ceil((new Date(board.ends).getTime() - Date.now()) / 864e5)) : null;
  const rows = (board?.top ?? []).filter((r) => !local?.hidden.includes(r.id) || r.me);

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Catch the Halal')} onBack={nav.back} />
      <ScrollView
        scrollEnabled={phase !== 'play'}
        keyboardDismissMode="on-drag"
        refreshControl={phase === 'play' ? undefined : <RefreshControl refreshing={boardState === 'loading'} tintColor={colors.ink} onRefresh={() => { setBoardState('loading'); refresh(local); }} />}
        contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={s.hud}>
          <T v="bodyBold">{t('Score')} <T v="h2">{game?.score ?? 0}</T></T>
          <T v="bodyBold" style={{ color: colors.halalText }}>{game && game.combo >= 5 ? t('x2 streak {n}', { n: game.combo }) : game && game.combo > 1 ? t('streak {n}', { n: game.combo }) : ''}</T>
          <T v="h3" style={{ color: '#e8434f', letterSpacing: 2 }} accessibilityLabel={t('{n} lives left', { n: game?.lives ?? 3 })}>
            {'♥'.repeat(game?.lives ?? 3) + '♡'.repeat(3 - (game?.lives ?? 3))}
          </T>
        </View>

        <View
          style={[s.box, { height: boxH }]}
          onLayout={(e) => setSize({ W: e.nativeEvent.layout.width - 8, H: e.nativeEvent.layout.height - 8 })}
          onStartShouldSetResponder={() => phase === 'play'}
          onMoveShouldSetResponder={() => phase === 'play'}
          onResponderGrant={(e) => {
            if (g.current) g.current.tx = e.nativeEvent.locationX - 4; // 4 = border
          }}
          onResponderMove={(e) => {
            if (g.current) g.current.tx = e.nativeEvent.locationX - 4;
          }}
          accessibilityLabel={t('Game area: drag left and right')}
        >
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, shake]}>
            <View style={s.sky} />
            <View style={[s.sun, { left: (size?.W ?? 300) - 94 }]} />
            <View style={[s.ground, { height: GROUND }]} />
            {game?.items.map((it) => (
              <View key={it.id} style={{ position: 'absolute', left: it.x - 24, top: it.y - 24, alignItems: 'center', width: 48 }}>
                <View style={{ transform: [{ rotate: `${it.rot}rad` }] }}>
                  <FoodIcon kind={it.kind} />
                </View>
                <T v="small" style={s.label} numberOfLines={1}>{t(it.kind)}</T>
              </View>
            ))}
            <View style={{ position: 'absolute', left: px - palSize / 2, top: py - (66 / 120) * palSize }}>
              <Pal size={palSize} char={st.char} worn={st.worn} mood={game?.mood ?? 'happy'} label={t('Your pal')} />
            </View>
            {game?.boss && game.boss.warn > 0 && Math.floor(game.boss.warn * 6) % 2 === 0 && (
              <View style={{ position: 'absolute', left: game.boss.x - 20, top: 6 }}>
                <SvgXml xml={WARN_XML} width={40} height={40} />
              </View>
            )}
            {game?.boss && game.boss.warn <= 0 && (
              <Image
                source={BOSS[Math.min(game.boss.n, 2)]}
                accessibilityLabel={t('The Fake Peacekeeper')}
                style={{ position: 'absolute', width: bs * 0.92, height: bs, left: game.boss.x - (bs * 0.92) / 2, top: game.boss.y - bs / 2, transform: [{ rotate: `${Math.sin(game.boss.a * 6) * 0.12}rad` }] }}
              />
            )}
            {game?.pops.map((p) => (
              <T key={p.id} v="h3" style={[s.pop, { left: p.x - 60, top: p.y - 14, opacity: Math.max(0, p.t), color: p.good ? SCENE_GREEN : '#e8434f' }]}>
                {p.good ? p.text : t('Not halal!')}
              </T>
            ))}
          </View>

          {phase === 'start' && (
            <View style={s.overlay}>
              <T v="h1" style={{ textAlign: 'center' }}>{t('Ready, pal?')}</T>
              <View style={s.rules}>
                <T v="small" style={[s.rule, { backgroundColor: '#cdeccf', color: SCENE_INK }]}>{t('Catch: dates, apple, milk, bread, rice')}</T>
                <T v="small" style={[s.rule, { backgroundColor: '#ffd3d6', color: SCENE_INK }]}>{t('Dodge: wine, beer, pork')}</T>
                <T v="small" style={[s.rule, { backgroundColor: colors.ink, color: colors.cream }]}>{t('Dodge The Fake Peacekeeper!')}</T>
              </View>
              <T v="small" style={{ textAlign: 'center', maxWidth: 300 }}>{t('Drag to move. A streak of 5 doubles your points. Every 15–20 seconds The Fake Peacekeeper drops in, angrier each time. If he lands on you, the game ends.')}</T>
              {st.network ? (
                <View style={{ width: '100%', maxWidth: 300, gap: 4 }}>
                  <Field value={nick} onChangeText={setNick} placeholder={t('Player name (optional)')} maxLength={16} autoCorrect={false} accessibilityLabel={t('Player name')} />
                  <T v="small" style={{ textAlign: 'center' }}>{t('Add a name to join the leaderboard.')}</T>
                  {nickMsg && <T v="small" style={{ color: colors.haramText, textAlign: 'center' }}>{nickMsg}</T>}
                </View>
              ) : (
                <T v="small" style={{ textAlign: 'center' }}>{t('Internet is off in your settings, so this game won’t go on the leaderboard.')}</T>
              )}
              <Btn label={t('Play')} icon="bolt" onPress={start} disabled={!size || !local} />
              {local && local.best > 0 && <T v="small">{t('Your best: {n}', { n: local.best })}</T>}
            </View>
          )}
          {phase === 'paused' && (
            <Pressable style={s.overlay} accessibilityRole="button" onPress={() => setPhase('play')}>
              <T v="h1">{t('Paused')}</T>
              <T>{t('Tap to carry on')}</T>
            </Pressable>
          )}
          {phase === 'over' && (
            <View style={s.overlay}>
              <T v="h2" style={{ textAlign: 'center' }}>{result?.why === 'boss' ? t('The Fake Peacekeeper got you!') : t('Game over')}</T>
              <T style={s.big}>{result?.score ?? game?.score ?? 0}</T>
              {result && <T v="bodyBold">{result.score > 0 && result.score >= result.best ? t('New best score!') : t('Best: {n}', { n: result.best })}</T>}
              {result && <T v="small">{result.xp ? t('+{n} XP for your pal', { n: result.xp }) : result.capped ? t('No more game XP today. Come back tomorrow!') : t('Every 50 points earns 1 XP for your pal.')}</T>}
              {result?.board && <T v="small" style={{ textAlign: 'center', maxWidth: 300 }}>{result.board}</T>}
              <Btn label={t('Play again')} icon="refresh" onPress={() => setPhase('start')} />
            </View>
          )}
        </View>

        {celebrate.length > 0 && (
          <Card tint="#FFF3C4" style={{ alignItems: 'center' }}>
            <Pal size={110} char={'champ-' + celebrate[celebrate.length - 1]} mood="excited" label={t('Your golden pal')} />
            <T v="h3" style={{ textAlign: 'center' }}>{t('You finished #1 in {m}!', { m: B.monthName(celebrate[celebrate.length - 1], getLang()) })}</T>
            <T style={{ textAlign: 'center' }}>{t('Your 1-of-1 golden pal is unlocked. Nobody else will ever have this one.')}</T>
            <Btn label={t('Use it now')} onPress={() => { st.setChar('champ-' + celebrate[celebrate.length - 1]); setCelebrate([]); }} />
          </Card>
        )}

        <View style={s.prize}>
          <MysteryPal size={84} label={t('This month’s 1-of-1 golden pal')} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="h3" style={{ color: colors.cream }}>{t('This month’s 1-of-1 pal')}</T>
            <T v="small" style={{ color: colors.cream }}>{t('Finish #1 when the month ends to unlock a one-of-a-kind golden pal. Only the winner ever gets it.')}</T>
            {ends && <T v="small" style={{ color: isDark ? '#8A5A00' : '#ffd166' }}>{t('Ends in {n} days', { n: ends })}</T>}
          </View>
        </View>

        <T v="h2">{board ? t('{m} leaderboard', { m: B.monthName(board.month, getLang()) }) : t('Leaderboard')}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          {boardState === 'loading' && <T style={s.empty}>{t('Loading scores…')}</T>}
          {boardState === 'offline' && <T style={s.empty}>{t('The leaderboard needs the internet. The game works without it.')}</T>}
          {boardState === 'error' && <T style={s.empty}>{t('Leaderboard unavailable right now.')}</T>}
          {boardState === 'ok' && rows.length === 0 && <T style={s.empty}>{t('No scores yet this month. Be the first!')}</T>}
          {boardState === 'ok' &&
            rows.map((r) => (
              <View key={r.id} style={[s.row, r.rank === 1 && { backgroundColor: '#fff3c4' }, r.me && { borderColor: colors.halalText, borderWidth: 3 }]}>
                <View style={[s.rank, r.rank === 1 && { backgroundColor: '#ffd166' }]}><T v="bodyBold">{r.rank}</T></View>
                <T v="bodyBold" style={{ flex: 1 }} numberOfLines={1}>{r.nick}{r.me ? ' ' + t('(you)') : ''}</T>
                <T v="h3">{r.score}</T>
                {!r.me && local?.player && (
                  reporting === r.id ? (
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      <Pressable accessibilityRole="button" onPress={() => doReport(r.id)}><T v="small" style={{ color: colors.haramText }}>{t('Report')}</T></Pressable>
                      <Pressable accessibilityRole="button" onPress={() => setReporting(null)}><T v="small">{t('Cancel')}</T></Pressable>
                    </View>
                  ) : (
                    <Pressable accessibilityRole="button" accessibilityLabel={t('Report the name {x}', { x: r.nick })} onPress={() => setReporting(r.id)} hitSlop={8}>
                      <T v="small" style={{ color: colors.muted }}>⚑</T>
                    </Pressable>
                  )
                )}
              </View>
            ))}
        </Card>
        {board?.me && !rows.some((r) => r.me) && <T v="small">{t('You: #{r} with {n}', { r: board.me.rank, n: board.me.score })}</T>}
        {board?.champion && (
          <T v="small">{t('Last month’s champion: {x} with {n} points, owner of that month’s 1-of-1 pal.', { x: board.champion.nick, n: board.champion.score })}</T>
        )}
        <T v="small" style={{ color: colors.muted }}>
          {t('If you add a player name, it and your best score this month are kept on bateekh’s server for the leaderboard. No account, email or other data. Reported names are hidden.')}
        </T>
        {local?.player && <Btn label={t('Remove me from the leaderboard')} kind="secondary" small onPress={leave} />}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  hud: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  box: { userSelect: 'none', borderWidth: 4, borderColor: colors.ink, borderRadius: 28, overflow: 'hidden', backgroundColor: '#fff6e5', boxShadow: `0px 6px 0px 0px ${colors.ink}` },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#ffefd2' },
  sun: { position: 'absolute', top: 36, width: 68, height: 68, borderRadius: 34, backgroundColor: '#ffd166' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#7cc576', borderTopWidth: 3, borderTopColor: colors.ink },
  label: { fontSize: 12, lineHeight: 14, color: SCENE_INK, backgroundColor: 'rgba(255,246,229,.8)', paddingHorizontal: 3, borderRadius: 4, marginTop: -2 },
  pop: { position: 'absolute', width: 120, textAlign: 'center' },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: isDark ? 'rgba(23,26,22,.94)' : 'rgba(255,246,229,.92)', alignItems: 'center', justifyContent: 'center', padding: 20, gap: 10 },
  rules: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  rule: { borderWidth: 2.5, borderColor: colors.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, overflow: 'hidden' },
  big: { fontSize: 56, lineHeight: 62, fontWeight: '700' },
  prize: { flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: colors.ink, borderRadius: 24, padding: 16, boxShadow: '0px 6px 0px 0px #e8434f' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: 2, borderTopColor: '#f0e2c8', borderColor: 'transparent' },
  rank: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#f0e2c8', alignItems: 'center', justifyContent: 'center' },
  empty: { padding: 16, textAlign: 'center', color: colors.muted },
});
