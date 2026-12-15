import React, { useMemo } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { palSvg, sliceSvg, type Mood } from '../pal/art';

export type { Mood };

export function Pal({
  size = 120,
  mood = 'happy',
  char = 'melon',
  worn = null,
  extra = null,
  evolved = false,
  label,
}: {
  size?: number;
  mood?: Mood;
  char?: string;
  worn?: string | null;
  extra?: string | null;
  evolved?: boolean;
  label?: string;
}) {
  const xml = useMemo(() => palSvg(size, mood, worn, char, evolved, '', extra), [size, mood, worn, char, evolved, extra]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label ?? 'Your pal'} style={{ width: size, height: size }}>
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
}

export function Slice({ size = 28 }: { size?: number }) {
  const xml = useMemo(() => sliceSvg(size), [size]);
  return <SvgXml xml={xml} width={size} height={Math.round(size * 0.67)} />;
}
