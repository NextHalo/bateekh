// A soft fade at the edge of something that scrolls, so people can see there's more.
import React from 'react';
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { isRTL } from '../i18n';
import { colors } from '../theme';

let n = 0;
export function Fade({ side, size = 28, color = colors.ground }: { side: 'bottom' | 'end'; size?: number; color?: string }) {
  const id = React.useMemo(() => 'fade' + ++n, []);
  const horizontal = side === 'end';
  const toLeft = horizontal && isRTL();
  const pos = horizontal ? { position: 'absolute', top: 0, bottom: 0, width: size, [toLeft ? 'left' : 'right']: 0 } : { position: 'absolute', left: 0, right: 0, height: size, bottom: 0 };
  return (
    <View pointerEvents="none" style={pos as object}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1={horizontal ? (toLeft ? '1' : '0') : '0'} y1="0" x2={horizontal ? (toLeft ? '0' : '1') : '0'} y2={horizontal ? '0' : '1'}>
            <Stop offset="0" stopColor={color} stopOpacity="0" />
            <Stop offset="1" stopColor={color} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
