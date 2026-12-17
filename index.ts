import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerRootComponent } from 'expo';
import React, { useEffect, useState } from 'react';
import { Appearance, View } from 'react-native';
import { applyScheme, APPEARANCE_KEY } from './src/theme';

// The colour palette is chosen before the app's screens load, because their styles are made
// once when they load. So the app itself is loaded only after the saved choice is read.
function Boot() {
  const [App, setApp] = useState<React.ComponentType | null>(null);
  useEffect(() => {
    (async () => {
      let pref: string | null = null;
      try {
        pref = await AsyncStorage.getItem(APPEARANCE_KEY);
      } catch {}
      applyScheme(pref === 'dark' || (pref !== 'light' && Appearance.getColorScheme() === 'dark'));
      setApp(() => require('./App').default);
    })();
  }, []);
  // A plain ground for the moment before the app loads, matching the phone's light or dark.
  return App ? React.createElement(App) : React.createElement(View, { style: { flex: 1, backgroundColor: Appearance.getColorScheme() === 'dark' ? '#171A16' : '#FFF6EA' } });
}

// registerRootComponent calls AppRegistry.registerComponent('main', () => Boot).
registerRootComponent(Boot);
