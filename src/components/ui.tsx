// bateekh building blocks: outlined cards, black pill buttons with a green shadow, tilted tiles.
import React, { useEffect } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import type { HalalStatus } from '../api/halal';
import { colors, font, OUTLINE, radius } from '../theme';
import { Icon, type IconName } from './Icon';

type Variant = 'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyBold' | 'small' | 'label';
const TV: Record<Variant, TextStyle> = {
  hero: { fontFamily: font.display, fontSize: 34, lineHeight: 38, color: colors.ink },
  h1: { fontFamily: font.display, fontSize: 26, lineHeight: 31, color: colors.ink },
  h2: { fontFamily: font.display, fontSize: 20, lineHeight: 25, color: colors.ink },
  h3: { fontFamily: font.displayMed, fontSize: 17, lineHeight: 22, color: colors.ink },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 21, color: colors.ink },
  bodyBold: { fontFamily: font.bodyBold, fontSize: 15, lineHeight: 21, color: colors.ink },
  small: { fontFamily: font.bodyMed, fontSize: 13, lineHeight: 18, color: colors.muted },
  label: { fontFamily: font.bodyBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase' },
};
export function T({ v = 'body', style, ...rest }: TextProps & { v?: Variant }) {
  return <Text {...rest} style={[TV[v], style]} />;
}

export function Card({ children, style, tint }: { children: React.ReactNode; style?: ViewStyle; tint?: string }) {
  return <View style={[s.card, tint ? { backgroundColor: tint } : null, style]}>{children}</View>;
}

export function Btn({
  label, onPress, kind = 'primary', icon, disabled, busy, small, style,
}: {
  label: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'danger' | 'green';
  icon?: IconName; disabled?: boolean; busy?: boolean; small?: boolean; style?: ViewStyle;
}) {
  const bg = kind === 'primary' ? colors.ink : kind === 'danger' ? colors.haramText : kind === 'green' ? colors.green : colors.card;
  const fg = kind === 'secondary' || kind === 'green' ? colors.ink : '#fff';
  const h = small ? 44 : 56;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={[{ height: h + 4 }, style]}
    >
      {({ pressed }) => (
        <View style={{ flex: 1 }}>
          {kind !== 'secondary' && <View style={[s.btnShadow, { height: h, top: 4, backgroundColor: kind === 'green' ? colors.ink : colors.green }]} />}
          <View
            style={[
              s.btn,
              { height: h, backgroundColor: bg, opacity: disabled ? 0.45 : 1, transform: [{ translateY: pressed && kind !== 'secondary' ? 3 : 0 }] },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={fg} />
            ) : (
              <>
                {icon && <Icon name={icon} size={small ? 18 : 20} color={fg} />}
                <Text style={[s.btnText, { color: fg, fontSize: small ? 15 : 17 }]}>{label}</Text>
              </>
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}

const STATUS: Record<HalalStatus, { label: string; fg: string; bg: string }> = {
  HALAL: { label: 'HALAL', fg: colors.halalText, bg: colors.halalBg },
  HARAM: { label: 'NOT HALAL', fg: colors.haramText, bg: colors.haramBg },
  MUSHBOOH: { label: 'DOUBTFUL', fg: colors.doubtText, bg: colors.doubtBg },
  UNKNOWN: { label: 'UNKNOWN', fg: colors.unknownText, bg: colors.unknownBg },
  NOT_FOOD: { label: 'NOT FOOD', fg: colors.unknownText, bg: colors.unknownBg },
};
export const statusStyle = (st: HalalStatus) => STATUS[st] ?? STATUS.UNKNOWN;

export function Pill({ label, fg = colors.ink, bg = colors.soft }: { label: string; fg?: string; bg?: string }) {
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}
export function StatusPill({ status }: { status: HalalStatus }) {
  const st = statusStyle(status);
  return <Pill label={st.label} fg={st.fg} bg={st.bg} />;
}
export function BoycottPill() {
  return <Pill label="BOYCOTT" fg="#fff" bg={colors.ink} />;
}

/** Tilted square tile used for the two verdicts on a result. */
export function Tile({ title, value, bg, fg = colors.ink, tilt = -2, children }: { title: string; value: string; bg: string; fg?: string; tilt?: number; children?: React.ReactNode }) {
  return (
    <View style={[s.tile, { backgroundColor: bg, transform: [{ rotate: `${tilt}deg` }] }]}>
      <T v="label" style={{ color: fg, opacity: 0.8 }}>{title}</T>
      {children}
      <T v="h2" style={{ color: fg }}>{value}</T>
    </View>
  );
}

export function Header({ title, onBack, right }: { title?: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={s.header}>
      {onBack ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={s.round} hitSlop={8}>
          <Icon name="back" size={20} />
        </Pressable>
      ) : (
        <View style={{ width: 44 }} />
      )}
      <T v="h2" style={{ flex: 1, textAlign: 'center' }} numberOfLines={1}>{title}</T>
      <View style={{ minWidth: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Screen({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <ScrollView contentContainerStyle={[s.screen, style]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

export function Field({ label, style, ...rest }: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {label && <T v="bodyBold">{label}</T>}
      <TextInput placeholderTextColor="#9A948C" {...rest} style={[s.field, rest.multiline && { height: 96, paddingTop: 12, textAlignVertical: 'top' }, style]} />
    </View>
  );
}

export function Row({ icon, title, detail, onPress, danger }: { icon?: IconName; title: string; detail?: string; onPress?: () => void; danger?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.soft }]}>
      {icon && <Icon name={icon} size={22} color={danger ? colors.haramText : colors.ink} />}
      <T v="bodyBold" style={{ flex: 1, color: danger ? colors.haramText : colors.ink }}>{title}</T>
      {detail ? <T v="small" numberOfLines={1} style={{ maxWidth: 150 }}>{detail}</T> : null}
      {onPress && !danger && <Icon name="chevron" size={18} color={colors.muted} />}
    </Pressable>
  );
}

/** Speech bubble next to the pal. */
export function Bubble({ text, dark }: { text: string; dark?: boolean }) {
  return (
    <View style={[s.bubble, dark && { backgroundColor: colors.card }]}>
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
  if (!text) return null;
  return (
    <Pressable onPress={onDone} style={s.toast} accessibilityLiveRegion="polite">
      <T v="bodyBold" style={{ color: '#fff' }}>{text}</T>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  screen: { padding: 20, paddingBottom: 40, gap: 16 },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 16, borderWidth: OUTLINE, borderColor: colors.line, gap: 10 },
  btn: { borderRadius: radius.pill, borderWidth: OUTLINE, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  btnShadow: { position: 'absolute', left: 0, right: 0, borderRadius: radius.pill, borderWidth: OUTLINE, borderColor: colors.line },
  btnText: { fontFamily: font.display },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, alignSelf: 'flex-start' },
  pillText: { fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 0.6 },
  tile: { flex: 1, minHeight: 132, borderRadius: radius.tile, borderWidth: OUTLINE, borderColor: colors.line, padding: 14, gap: 6, justifyContent: 'space-between' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  field: { height: 52, borderRadius: 14, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, fontFamily: font.body, fontSize: 16, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 56 },
  bubble: { backgroundColor: colors.card, borderRadius: 18, borderBottomLeftRadius: 4, borderWidth: OUTLINE, borderColor: colors.line, paddingHorizontal: 14, paddingVertical: 10, flexShrink: 1 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 100, backgroundColor: colors.ink, borderRadius: 16, padding: 14, borderWidth: OUTLINE, borderColor: colors.green },
  divider: { height: 1.5, backgroundColor: colors.line, opacity: 0.15, marginLeft: 16 },
});
