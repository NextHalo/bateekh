import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { isRTL } from '../i18n';

export type IconName =
  | 'home' | 'scan' | 'pal' | 'history' | 'settings' | 'back' | 'close' | 'heart' | 'lock' | 'star' | 'check'
  | 'share' | 'flag' | 'users' | 'shield' | 'plus' | 'minus' | 'type' | 'flame' | 'chevron' | 'mail' | 'camera' | 'image' | 'copy' | 'trash'
  | 'edit' | 'search' | 'refresh' | 'list' | 'box' | 'chat' | 'user' | 'bolt' | 'inbox' | 'offline' | 'undo' | 'map' | 'torch' | 'stack' | 'bell' | 'book';

export function Icon({ name, size = 24, color = '#1F1D1B', stroke = 2.2 }: { name: IconName; size?: number; color?: string; stroke?: number }) {
  const p = { stroke: color, strokeWidth: stroke, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={isRTL() && (name === 'back' || name === 'chevron') ? { transform: [{ scaleX: -1 }] } : undefined}>
      {name === 'edit' && <Path {...p} d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />}
      {name === 'map' && <><Circle {...p} cx="12" cy="12" r="9" /><Path {...p} d="M3 12h18M12 3c2.5 2.7 3.7 5.7 3.7 9s-1.2 6.3-3.7 9c-2.5-2.7-3.7-5.7-3.7-9S9.5 5.7 12 3z" /></>}
      {name === 'torch' && <Path {...p} d="M8 2h8v5l-2 3v12h-4V10L8 7zM8 7h8M12 14v2" />}
      {name === 'stack' && <Path {...p} d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5" />}
      {name === 'search' && <><Circle {...p} cx="11" cy="11" r="6.5" /><Path {...p} d="M16 16l4.5 4.5" /></>}
      {name === 'refresh' && <Path {...p} d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />}
      {name === 'list' && <Path {...p} d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />}
      {name === 'box' && <Path {...p} d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10" />}
      {name === 'chat' && <Path {...p} d="M4 5h16v11H9l-5 4z" />}
      {name === 'user' && <><Circle {...p} cx="12" cy="8" r="4" /><Path {...p} d="M4 21c1-4 4.5-6 8-6s7 2 8 6" /></>}
      {name === 'bolt' && <Path {...p} d="M13 2L4 14h7l-1 8 9-12h-7z" />}
      {name === 'inbox' && <Path {...p} d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5" />}
      {name === 'offline' && <Path {...p} d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 4.5-2.6M19 13a10 10 0 0 0-2.4-1.7M2 9.5a15 15 0 0 1 4.2-2.6M12 20h.01" />}
      {name === 'undo' && <Path {...p} d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />}
      {name === 'home' && <Path {...p} d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />}
      {name === 'scan' && <Path {...p} d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M9 9v6M12 9v6M15 9v6" />}
      {name === 'pal' && (
        <>
          <Circle {...p} cx={12} cy={13} r={7} />
          <Path {...p} d="M12 6q0-2 2-3M10 16q2 1.5 4 0" />
        </>
      )}
      {name === 'history' && (
        <>
          <Circle {...p} cx={12} cy={12} r={9} />
          <Path {...p} d="M12 7v5l3 2" />
        </>
      )}
      {name === 'settings' && (
        <>
          <Circle {...p} cx={12} cy={12} r={3} />
          <Path {...p} d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
        </>
      )}
      {name === 'back' && <Path {...p} strokeWidth={2.6} d="M15 5l-7 7 7 7" />}
      {name === 'chevron' && <Path {...p} strokeWidth={2.4} d="M9 5l7 7-7 7" />}
      {name === 'close' && <Path {...p} strokeWidth={2.6} d="M6 6l12 12M18 6 6 18" />}
      {name === 'heart' && <Path d="M12 21s-7.5-4.8-7.5-10.6A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8C19.5 16.2 12 21 12 21z" fill={color} />}
      {name === 'lock' && <Path {...p} d="M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3" />}
      {name === 'star' && <Path {...p} d="M12 3l2.7 5.7 6.3.9-4.5 4.3 1 6.1L12 17l-5.5 3 1-6.1L3 9.6l6.3-.9z" />}
      {name === 'check' && <Path {...p} strokeWidth={3} d="M5 12l4 4 10-10" />}
      {name === 'share' && <Path {...p} d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />}
      {name === 'flag' && <Path {...p} d="M5 21V4M5 4h11l-2 4 2 4H5" />}
      {name === 'users' && (
        <>
          <Circle {...p} cx={9} cy={8} r={3.5} />
          <Path {...p} d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
        </>
      )}
      {name === 'shield' && <Path {...p} d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5" />}
      {name === 'plus' && <Path {...p} strokeWidth={2.8} d="M12 5v14M5 12h14" />}
      {name === 'minus' && <Path {...p} strokeWidth={2.8} d="M5 12h14" />}
      {name === 'type' && <Path {...p} d="M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10" />}
      {name === 'bell' && <Path {...p} d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4l2-2zM10 20a2 2 0 0 0 4 0" />}
      {name === 'book' && <Path {...p} d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5zM4 19a2 2 0 0 1 2-2h13M8 7h7M8 11h5" />}
      {name === 'flame' && <Path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z" fill={color} />}
      {name === 'mail' && <Path {...p} d="M3 6h18v12H3zM3 7l9 6 9-6" />}
      {name === 'camera' && (
        <>
          <Path {...p} d="M3 8h4l2-3h6l2 3h4v11H3z" />
          <Circle {...p} cx={12} cy={13} r={3.5} />
        </>
      )}
      {name === 'image' && (
        <>
          <Path {...p} d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6" />
          <Circle {...p} cx={16} cy={9} r={1.5} />
        </>
      )}
      {name === 'copy' && <Path {...p} d="M9 9h11v11H9zM5 15H4V4h11v1" />}
      {name === 'trash' && <Path {...p} d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />}
    </Svg>
  );
}
