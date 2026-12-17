// Apple's Liquid Glass (iOS 26+) for the parts that float over the app: the tab bar, the round
// buttons at the top, the bottom action bar and pop-up messages. Everywhere else (older iPhones,
// Android, the web preview, or "Reduce Transparency" switched on) these keep bateekh's own flat,
// outlined look, passed in as `fallback`.
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

// Layout testing only: EXPO_PUBLIC_FORCE_GLASS=1 draws a frosted stand-in in the web preview.
const FORCE = process.env.EXPO_PUBLIC_FORCE_GLASS === '1' && Platform.OS === 'web';
let available = FORCE;
try {
  if (!FORCE) available = Platform.OS === 'ios' && isLiquidGlassAvailable();
} catch {
  available = false;
}

/** True when Liquid Glass should be drawn: iOS 26+ and Reduce Transparency off. */
export function useGlass(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    if (!available || Platform.OS !== 'ios') return;
    let sub: { remove: () => void } | undefined;
    try {
      AccessibilityInfo.isReduceTransparencyEnabled().then(setReduce).catch(() => {});
      sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduce);
    } catch {}
    return () => sub?.remove();
  }, []);
  return available && !reduce;
}

type Props = ViewProps & {
  /** Shape and layout shared by both looks (size, radius, padding, position). */
  style?: StyleProp<ViewStyle>;
  /** bateekh's usual look, used when glass isn't available. */
  fallback?: StyleProp<ViewStyle>;
  /** Extra style only for the glass look (e.g. no outline). */
  glassStyle?: StyleProp<ViewStyle>;
  interactive?: boolean;
  tint?: string;
  children?: React.ReactNode;
};

export function Glass({ style, fallback, glassStyle, interactive, tint, children, ...rest }: Props) {
  const glass = useGlass();
  if (!glass) return <View {...rest} style={[style, fallback]}>{children}</View>;
  return (
    <GlassView {...rest} glassEffectStyle="regular" isInteractive={interactive} tintColor={tint} style={[style, s.glass, FORCE && s.standIn, glassStyle]}>
      {children}
    </GlassView>
  );
}

/** Extra space a tab's own screen leaves at the bottom so content can scroll out from under the
 *  floating glass tab bar. 0 everywhere the tab bar isn't floating. */
export const TabBarSpace = createContext(0);
export const useTabBarSpace = () => useContext(TabBarSpace);

const s = StyleSheet.create({
  standIn: { backgroundColor: 'rgba(255,255,255,0.55)', backdropFilter: 'blur(18px) saturate(1.6)' } as any,
  glass: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(28,28,28,0.18)' },
});
