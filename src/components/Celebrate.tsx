// Full-screen celebration for big moments: a level up, the pal evolving, or finishing all of
// today's challenges. Confetti is skipped when the phone asks for reduced motion.
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { onCelebrate, type Celebration } from '../activity';
import { successHaptic } from '../haptics';
import { t } from '../i18n';
import { useStore } from '../store';
import { colors } from '../theme';
import { charById, EVOLVE } from '../game';
import { Pal } from './Pal';
import { Btn, T } from './ui';

const BITS = 26;
const BIT_COLOURS = ['#E94F4F', '#5DBB63', '#1F1D1B', '#FFD166', '#FFFFFF', '#F4A6B7'];

export function Celebrate() {
  const st = useStore();
  const [c, setC] = useState<Celebration | null>(null);
  const [still, setStill] = useState(false);
  const fall = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  const bits = useRef(
    Array.from({ length: BITS }, (_, i) => ({ x: Math.random(), delay: Math.random() * 0.35, spin: (Math.random() - 0.5) * 6, w: 6 + Math.random() * 6, color: BIT_COLOURS[i % BIT_COLOURS.length] })),
  ).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {});
    return onCelebrate((x) => {
      setC(x);
      successHaptic();
    });
  }, []);

  useEffect(() => {
    if (!c) return;
    fall.setValue(0);
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start();
    if (!still) Animated.timing(fall, { toValue: 1, duration: 2600, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    const name = c.kind === 'challenges' ? t('All three challenges done!') : c.kind === 'evolve' ? t('{name} evolved!', { name: charById(st.char).name }) : t('Level {n}!', { n: c.level ?? st.level });
    AccessibilityInfo.announceForAccessibility?.(name);
  }, [c]);

  if (!c) return null;
  const close = () => setC(null);
  const title = c.kind === 'challenges' ? t('All three challenges done!') : c.kind === 'evolve' ? t('{name} evolved!', { name: charById(st.char).name }) : t('Level {n}!', { n: c.level ?? st.level });
  const sub =
    c.kind === 'challenges'
      ? t('+{n} XP, and a bonus challenge is waiting.', { n: 20 })
      : c.unlocked?.length
        ? t('Unlocked: {x}.', { x: c.unlocked.join(', ') })
        : c.kind === 'level' && (c.level ?? 0) < EVOLVE
          ? t('{n} levels until {name} evolves.', { n: EVOLVE - (c.level ?? 0), name: charById(st.char).name })
          : t('Keep scanning to grow your bond.');

  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Pressable style={[StyleSheet.absoluteFill, s.dim]} onPress={close} accessibilityRole="button" accessibilityLabel={t('Close')} />
      {!still &&
        bits.map((b, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={[
              s.bit,
              {
                width: b.w,
                height: b.w * 1.6,
                backgroundColor: b.color,
                left: b.x * width,
                transform: [
                  { translateY: fall.interpolate({ inputRange: [0, b.delay, 1], outputRange: [-40, -40, height + 40] }) },
                  { rotate: fall.interpolate({ inputRange: [0, 1], outputRange: ['0rad', `${b.spin}rad`] }) },
                ],
              },
            ]}
          />
        ))}
      <View style={s.center} pointerEvents="box-none">
        <Animated.View style={[s.card, { transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }], opacity: pop }]}>
          <Pal size={130} mood="excited" char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
          <T v="h1" style={{ textAlign: 'center' }} accessibilityRole="header">{title}</T>
          <T style={{ textAlign: 'center' }}>{sub}</T>
          <Btn label={t('Nice!')} onPress={close} />
        </Animated.View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  dim: { backgroundColor: 'rgba(31,29,27,0.55)' },
  bit: { position: 'absolute', top: 0, borderRadius: 2 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, backgroundColor: colors.ground, borderRadius: 28, borderWidth: 3, borderColor: colors.line, padding: 22, gap: 12, alignItems: 'center', boxShadow: `4px 4px 0px 0px ${colors.shadow}` },
});
