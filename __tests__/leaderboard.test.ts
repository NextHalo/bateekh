// The old Catch the Halal game is gone; its leaderboard identity is still stored so "Delete everything" can remove it.
jest.mock('expo-secure-store', () => {
  const m = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
    isAvailableAsync: async () => true,
    getItemAsync: async (k: string) => m.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void m.set(k, v),
    deleteItemAsync: async (k: string) => void m.delete(k),
  };
});

describe('game secret storage', () => {
  test('the secret is not kept in ordinary storage, and an old stored secret is moved out', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default ?? require('@react-native-async-storage/async-storage');
    const B = require('../src/catch/board');
    await AsyncStorage.clear();
    await B.saveLocal({ player: { id: 'p1', secret: 's'.repeat(64), nick: 'Ali' }, best: 0, xpDay: '', xpToday: 0, wins: [], hidden: [] });
    expect(await AsyncStorage.getItem('bateekh:game:v1')).not.toContain('s'.repeat(64));
    expect((await B.loadLocal()).player.secret).toBe('s'.repeat(64));
    // older format: secret stored inline
    await AsyncStorage.setItem('bateekh:game:v1', JSON.stringify({ player: { id: 'p2', secret: 't'.repeat(64), nick: 'Old' } }));
    expect((await B.loadLocal()).player.secret).toBe('t'.repeat(64));
    expect(await AsyncStorage.getItem('bateekh:game:v1')).not.toContain('t'.repeat(64));
    await B.clearLocal();
    expect((await B.loadLocal()).player).toBeNull();
  });
});
