// The month's prize before anyone has won it: a gold pal shape with a question mark.
import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';

const XML = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="56" r="36" fill="#ffd166" stroke="#1C1C1C" stroke-width="4"/><path d="M50 20l3-10" stroke="#1C1C1C" stroke-width="4"/><ellipse cx="61" cy="12" rx="9" ry="5" fill="#2f8f46" stroke="#1C1C1C" stroke-width="3"/><text x="50" y="70" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="40" fill="#1C1C1C">?</text><path d="M12 22l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM88 70l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ffd166" stroke="#1C1C1C" stroke-width="1.2"/></svg>`;

export function MysteryPal({ size = 72, label }: { size?: number; label: string }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: size, height: size }}>
      <SvgXml xml={XML} width={size} height={size} />
    </View>
  );
}
