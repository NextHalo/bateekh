import { Glass, useGlass, useTabBarSpace } from './Glass';
// bateekh UI building blocks, following the brand kit: cream ground, 2.5px solid ink outlines,
// hard 4px offset shadows (no blur), pill buttons and chips, Fredoka titles, Nunito text.
import React, { useEffect, useRef, useState } from 'react';
import { onTabReselect } from '../nav';
import { tapHaptic } from '../haptics';
import { Pal } from './Pal';
import {
  ActivityIndicator, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import type { HalalStatus } from '../api/halal';
import { fontFor, isRTL, t } from '../i18n';
import { colors, font, OUTLINE, radius, SHADOW, SHADOW_SM } from '../theme';
import { Icon, type IconName } from './Icon';

/** The brand's hard offset shadow. Pressed elements drop it and move 4px down-right. */
export const chunky = (n = SHADOW): ViewStyle => ({ boxShadow: `${n}px ${n}px 0px 0px ${colors.shadow}` });
const pressedLook: ViewStyle = { boxShadow: 'none', transform: [{ translateX: SHADOW }, { translateY: SHADOW }] };

type Variant = 'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyBold' | 'small' | 'label';
const TV: Record<Variant, TextStyle> = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.4, color: colors.ink }, // display
  h1: { fontFamily: font.display, fontSize: 30, lineHeight: 36, color: colors.ink }, // title-1
  h2: { fontFamily: font.displayMed, fontSize: 22, lineHeight: 28, color: colors.ink }, // title-2
  h3: { fontFamily: font.displayMed, fontSize: 18, lineHeight: 23, color: colors.ink },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: colors.ink },
  bodyBold: { fontFamily: font.bodyBold, fontSize: 16, lineHeight: 24, color: colors.ink },
  small: { fontFamily: font.bodyMed, fontSize: 13, lineHeight: 18, color: colors.muted }, // caption
  label: { fontFamily: font.bodyBold, fontSize: 13, lineHeight: 16, letterSpacing: 0.26, color: colors.muted, textTransform: 'uppercase' }, // chip
};
export function T({ v = 'body', style, ...rest }: TextProps & { v?: Variant }) {
  const flat = StyleSheet.flatten([TV[v], style]) as TextStyle;
  // Follows the phone's text size, capped so buttons and tabs keep working at the largest sizes.
  const cap = { maxFontSizeMultiplier: rest.maxFontSizeMultiplier ?? 1.6 };
  if (!isRTL()) return <Text {...rest} {...cap} style={flat} />;
  // Arabic script: the brand's Arabic font, a little more line height, right-to-left reading.
  const lh = flat.lineHeight ? flat.lineHeight + 4 : undefined;
  // Product names and brands are often in English: they keep left-to-right reading (so a cut-off
  // name loses its end, not its start) but stay aligned with the right-to-left layout.
  const ltr = !flat.writingDirection && isLatinOnly(rest.children);
  const dir = flat.writingDirection ?? (ltr ? 'ltr' : 'rtl');
  return (
    <Text
      {...rest}
      {...cap}
      {...(Platform.OS === 'web' ? ({ dir } as object) : null)}
      style={[flat, { fontFamily: fontFor(flat.fontFamily), lineHeight: lh, writingDirection: dir, letterSpacing: 0 }, ltr && !flat.textAlign ? { textAlign: 'right' } : null]}
    />
  );
}

const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
function isLatinOnly(children: React.ReactNode): boolean {
  const parts = Array.isArray(children) ? children : [children];
  if (!parts.every((c) => typeof c === 'string' || typeof c === 'number' || c == null || c === false)) return false;
  const text = parts.filter((c) => typeof c === 'string' || typeof c === 'number').join('');
  return /[A-Za-z]/.test(text) && !ARABIC_SCRIPT.test(text);
}

/** The lowercase wordmark. The brand name is always "bateekh", never capitalised. */
export function Wordmark({ size = 30, color = colors.ink }: { size?: number; color?: string }) {
  return (
    <Text accessibilityRole="header" style={{ fontFamily: font.display, fontSize: size, lineHeight: size * 1.15, color, letterSpacing: -0.3 }}>
      bateekh
    </Text>
  );
}

/** "bateekh+" — the subscription's name. A melon-red plus in a chunky circle after the wordmark. */
export function PlusMark({ size = 24, color = colors.ink }: { size?: number; color?: string }) {
  const d = Math.round(size * 0.95);
  return (
    <View accessible accessibilityLabel="bateekh plus" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.14 }}>
      <Text style={{ fontFamily: font.display, fontSize: size, lineHeight: size * 1.15, color, letterSpacing: -0.3 }}>bateekh</Text>
      <View style={[s.plusDot, { width: d, height: d, borderRadius: d / 2 }, chunky(SHADOW_SM)]}>
        <Text style={{ fontFamily: font.display, fontSize: size * 0.8, lineHeight: size * 0.9, color: colors.ink, marginTop: -size * 0.04 }}>+</Text>
      </View>
    </View>
  );
}

export function Card({ children, style, tint }: { children: React.ReactNode; style?: ViewStyle; tint?: string }) {
  return <View style={[s.card, chunky(), tint ? { backgroundColor: tint } : null, style]}>{children}</View>;
}

export function Btn({
  label, onPress, kind = 'primary', icon, disabled, busy, small, style, left,
}: {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'green' | 'scan';
  icon?: IconName; disabled?: boolean; busy?: boolean; small?: boolean; style?: ViewStyle; left?: React.ReactNode;
}) {
  const bg = { primary: colors.ink, danger: colors.haramText, green: colors.green, scan: colors.green, secondary: colors.card }[kind];
  const fg = kind === 'primary' || kind === 'danger' ? colors.cream : kind === 'green' || kind === 'scan' ? colors.onFill : colors.ink;
  const h = kind === 'scan' ? 64 : small ? 44 : 52;
  // A second tap within 0.8s is ignored, so a double tap can't send, pay or count twice.
  const last = React.useRef(0);
  const press = () => {
    const now = Date.now();
    if (now - last.current < 800) return;
    last.current = now;
    tapHaptic();
    onPress();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!busy }}
      onPress={press}
      disabled={disabled || busy}
      style={({ pressed }) => [
        s.btn,
        { height: h, backgroundColor: bg, opacity: disabled ? 0.45 : 1, paddingLeft: left ? 10 : 20 },
        chunky(small ? SHADOW_SM : SHADOW),
        pressed && pressedLook,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {left}
          {icon && <Icon name={icon} size={small ? 18 : 20} color={fg} />}
          <Text style={[s.btnText, { color: fg, fontSize: kind === 'scan' ? 20 : small ? 15 : 17, fontFamily: fontFor(font.displayMed) }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

// Verdict words are fixed: Halal, Not halal, Doubtful, Boycott. Unknown is "Not sure" (no verdict yet).
const STATUS: Record<HalalStatus, { label: string; mark: string; fg: string; bg: string }> = {
  HALAL: { label: 'Halal', mark: '✓', fg: colors.halalText, bg: colors.halalBg },
  HARAM: { label: 'Not halal', mark: '✕', fg: colors.haramText, bg: colors.haramBg },
  MUSHBOOH: { label: 'Doubtful', mark: '?', fg: colors.doubtText, bg: colors.doubtBg },
  UNKNOWN: { label: 'Not sure', mark: '·', fg: colors.unknownText, bg: colors.unknownBg },
  NOT_FOOD: { label: 'Not food', mark: '·', fg: colors.unknownText, bg: colors.unknownBg },
};
export const statusStyle = (st: HalalStatus) => STATUS[st] ?? STATUS.UNKNOWN;

export function Pill({ label, fg = colors.ink, bg = colors.soft, shadow = true }: { label: string; fg?: string; bg?: string; shadow?: boolean }) {
  return (
    <View style={[s.pill, { backgroundColor: bg, maxWidth: '100%', flexShrink: 1 }, shadow && chunky(SHADOW_SM)]}>
      <Text style={[s.pillText, { flexShrink: 1 }, { color: fg }, isRTL() && { fontFamily: fontFor(font.bodyBold), textTransform: 'none', letterSpacing: 0 }]}>{label}</Text>
    </View>
  );
}
export function StatusPill({ status }: { status: HalalStatus }) {
  const st = statusStyle(status);
  return <Pill label={`${st.mark} ${t(st.label)}`} fg={st.fg} bg={st.bg} />;
}
export function BoycottPill() {
  return <Pill label={t('Boycott')} fg={colors.cream} bg={colors.boycott} />;
}

/** Tilted square tile used for the two verdicts on a result. */
export function Tile({ title, value, bg, fg = colors.ink, tilt = -2, children }: { title: string; value: string; bg: string; fg?: string; tilt?: number; children?: React.ReactNode }) {
  return (
    <View style={[s.tile, chunky(), { backgroundColor: bg, transform: [{ rotate: `${tilt}deg` }] }]}>
      <T v="label" style={{ color: fg, opacity: 0.85 }}>{title}</T>
      {children}
      <T v="h1" style={{ color: fg, fontSize: 26, lineHeight: 30 }}>{value}</T>
    </View>
  );
}

export function RoundBtn({ icon, label, onPress: onPress0, dark }: { icon: IconName; label: string; onPress: () => void; dark?: boolean }) {
  const onPress = () => {
    tapHaptic();
    onPress0();
  };
  const glass = useGlass();
  if (glass) {
    // Liquid Glass circle (iOS 26+): the glass itself reacts to the touch.
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}>
        <Glass interactive tint={dark ? 'rgba(23,26,22,0.35)' : undefined} style={s.roundGlass}>
          <Icon name={icon} size={20} color={dark ? colors.cream : colors.ink} />
        </Glass>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [s.round, dark ? { backgroundColor: 'rgba(255,246,234,.14)', borderColor: 'transparent' } : chunky(SHADOW_SM), pressed && !dark && pressedLook]}
    >
      <Icon name={icon} size={20} color={dark ? colors.cream : colors.ink} />
    </Pressable>
  );
}

export function Header({ title, onBack, right }: { title?: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={s.header}>
      {onBack ? <RoundBtn icon="back" label={t('Back')} onPress={onBack} /> : <View style={{ width: 44 }} />}
      <T v="h2" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>{title}</T>
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Screen({ children, style, onRefresh }: { children: React.ReactNode; style?: ViewStyle; onRefresh?: () => Promise<unknown> | void }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [refreshing, setRefreshing] = useState(false);
  const under = useTabBarSpace(); // room for the floating glass tab bar, if any
  // Tapping the tab you're on scrolls back to the top.
  useEffect(() => onTabReselect(() => ref.current?.scrollTo({ y: 0, animated: true })), []);
  return (
    <ScrollView
      ref={ref}
      contentContainerStyle={[s.screen, style, under ? { paddingBottom: 48 + under } : null]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.ink}
            onRefresh={async () => {
              setRefreshing(true);
              try {
                await onRefresh();
              } finally {
                setRefreshing(false);
              }
            }}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

export function Field({ label, style, ...rest }: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {label && <T v="bodyBold">{label}</T>}
      <TextInput placeholderTextColor={colors.placeholder} maxFontSizeMultiplier={1.6} maxLength={rest.multiline ? 20000 : 300} {...rest} style={[s.field, rest.multiline && { height: 104, paddingTop: 12, textAlignVertical: 'top' }, isRTL() && { fontFamily: fontFor(font.body), textAlign: 'right', writingDirection: 'rtl' }, style]} />
    </View>
  );
}

export function Row({ icon, title, detail, onPress, danger, right, toggle }: { icon?: IconName; title: string; detail?: string; onPress?: () => void; danger?: boolean; right?: React.ReactNode; toggle?: { value: boolean; onChange: (v: boolean) => void } }) {
  // A row with a toggle is one big switch: tapping anywhere on it flips it.
  const press = toggle ? () => { tapHaptic(); toggle.onChange(!toggle.value); } : onPress;
  return (
    <Pressable
      accessibilityRole={toggle ? 'switch' : 'button'}
      accessibilityState={toggle ? { checked: toggle.value } : undefined}
      accessibilityLabel={title}
      onPress={press}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.soft }]}
    >
      {icon && <Icon name={icon} size={22} color={danger ? colors.haramText : colors.ink} />}
      <T v="bodyBold" style={{ flex: 1, color: danger ? colors.haramText : colors.ink }}>{title}</T>
      {detail ? <T v="small" numberOfLines={1} style={{ maxWidth: 150 }}>{detail}</T> : null}
      {right}
      {toggle ? <SwitchKnob on={toggle.value} /> : onPress && !danger && <Icon name="chevron" size={18} color={colors.muted} />}
    </Pressable>
  );
}

/** The bateekh toggle: chunky outline, green when on. Same edge as the › arrows in rows. */
function SwitchKnob({ on, disabled }: { on: boolean; disabled?: boolean }) {
  return (
    <View style={[s.track, on && { backgroundColor: colors.green }, disabled && { opacity: 0.4 }]}>
      <View style={[s.knob, on ? { [isRTL() ? 'left' : 'right']: 3 } : { [isRTL() ? 'right' : 'left']: 3 }]} />
    </View>
  );
}
export function Switch({ value, onValueChange, accessibilityLabel, disabled }: { value: boolean; onValueChange: (v: boolean) => void; accessibilityLabel?: string; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={10}
      onPress={() => {
        tapHaptic();
        onValueChange(!value);
      }}
    >
      <SwitchKnob on={value} disabled={disabled} />
    </Pressable>
  );
}

/** An empty screen: the sleepy pal, one line about what goes here, and what to do next. */
export function Empty({ title, text, action }: { title: string; text?: string; action?: { label: string; icon?: IconName; onPress: () => void } }) {
  return (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
      <Pal size={96} mood="sleepy" char="melon" label={t('bateekh, sleeping')} />
      <T v="h3" style={{ textAlign: 'center' }}>{title}</T>
      {text ? <T v="small" style={{ textAlign: 'center', maxWidth: 300 }}>{text}</T> : null}
      {action ? <Btn label={action.label} icon={action.icon} kind="secondary" small onPress={action.onPress} /> : null}
    </View>
  );
}

/** Speech bubble next to the pal. */
export function Bubble({ text }: { text: string }) {
  return (
    <View style={[s.bubble, chunky(SHADOW_SM)]}>
      <T v="bodyBold">{text}</T>
    </View>
  );
}

/** Short message at the bottom of the screen, gone after 3.5 seconds. */
export function Toast({ text, onDone }: { text: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(onDone, 3500);
    return () => clearTimeout(t);
  }, [text]);
  const glass = useGlass();
  if (!text) return null;
  return (
    // A message only: taps go straight through to whatever is underneath, and it fades by itself.
    <Glass
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={s.toastBox}
      fallback={[s.toast, { boxShadow: `${SHADOW}px ${SHADOW}px 0px 0px ${colors.green}` }]}
      glassStyle={{ borderRadius: 26 }}
    >
      <T v="bodyBold" numberOfLines={2} style={{ color: glass ? colors.ink : colors.cream, fontSize: 15, lineHeight: 20, textAlign: 'center' }}>{text}</T>
    </Glass>
  );
}

export const s = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 48, gap: 24 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, borderWidth: OUTLINE, borderColor: colors.line, gap: 12 },
  btn: { borderRadius: radius.pill, borderWidth: OUTLINE, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingRight: 20 },
  btnText: { fontFamily: font.displayMed },
  pill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, borderWidth: OUTLINE, borderColor: colors.line, alignSelf: 'flex-start' },
  pillText: { fontFamily: font.bodyBold, fontSize: 12, lineHeight: 15, letterSpacing: 0.24, textTransform: 'uppercase' },
  plusDot: { backgroundColor: colors.red, borderWidth: OUTLINE, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  tile: { flex: 1, minHeight: 136, borderRadius: radius.tile, borderWidth: OUTLINE, borderColor: colors.line, padding: 14, gap: 6, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  field: { height: 52, borderRadius: radius.sm, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: font.body, fontSize: 16, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 56 },
  plusCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.card, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.plusBg },
  plusCta: { backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 16, minHeight: 40, justifyContent: 'center' },
  track: { width: 50, height: 30, borderRadius: 15, borderWidth: 2.5, borderColor: colors.line, backgroundColor: '#E6DCCB', justifyContent: 'center' },
  knob: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: colors.card, borderWidth: 2.5, borderColor: colors.line },
  bubble: { backgroundColor: colors.card, borderRadius: 18, borderBottomLeftRadius: 4, borderWidth: OUTLINE, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 10, flexShrink: 1 },
  toast: { backgroundColor: colors.ink, borderRadius: radius.card, borderWidth: OUTLINE, borderColor: colors.line },
  toastBox: { position: 'absolute', left: 24, right: 24, top: 58, paddingVertical: 10, padding: 14 },
  roundGlass: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1.5, backgroundColor: colors.hairline, marginLeft: 16 },
});
