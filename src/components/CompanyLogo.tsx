// A company's logo when Wikidata has one for the same website, otherwise its first letter
// on a coloured badge. The letter shows straight away and stays if the logo can't load.
import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { knownLogo, logoFor } from '../api/logos';
import { colors } from '../theme';
import { T } from './ui';

const TINTS = () => [colors.greenBg, colors.haramBg, colors.goldBg, colors.soft, colors.halalBg];

export function CompanyLogo({ name, website, size = 40 }: { name: string; website: string | null; size?: number }) {
  const [url, setUrl] = useState<string | null | undefined>(() => knownLogo(name));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    if (url === undefined) logoFor(name, website).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [name]);
  const tints = TINTS();
  const tint = tints[[...name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % tints.length];
  const r = size * 0.28;
  const box = { width: size, height: size, borderRadius: r, borderWidth: 2, borderColor: colors.line, overflow: 'hidden' as const, alignItems: 'center' as const, justifyContent: 'center' as const };
  if (url && !failed) {
    return (
      // Logos are made for white backgrounds, so the tile stays white in dark mode too.
      <View style={[box, { backgroundColor: '#FFFFFF', padding: size * 0.12 }]}>
        <Image source={{ uri: url }} style={{ width: '100%', height: '100%' }} resizeMode="contain" onError={() => setFailed(true)} accessibilityIgnoresInvertColors />
      </View>
    );
  }
  return (
    <View style={[box, { backgroundColor: tint }]}>
      <T v="bodyBold" style={{ fontSize: size * 0.45, lineHeight: size * 0.56 }}>{(name.match(/[A-Za-z0-9]/)?.[0] ?? '•').toUpperCase()}</T>
    </View>
  );
}
