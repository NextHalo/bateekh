// Regression case 7: a release build can't take money, fake a purchase, switch plans or claim sync,
// and starts without credentials or requests to legacy hosts.
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const releaseFlags = { FLAGS: { devTools: false, legacyCloud: false, halalLens: true } };

describe('release build', () => {
  test('no plan switch: preview modes are ignored; the live plans follow the (demo) subscription', () => {
    jest.isolateModules(() => {
      jest.doMock('../src/flags', () => releaseFlags);
      const ent = require('../src/entitlements');
      expect(ent.canSwitchPlans()).toBe(false);
      ent.setPreviewMode('free');
      expect(ent.planMode()).toBe('local-full');
      // Free: evidence, Ask bateekh, bulk scan and household stay open; Travel, Receipts and bigger limits are bateekh+.
      ent.setSubscription('free');
      for (const f of ['scan', 'evidence', 'assistant', 'bulk-scan', 'household-profiles']) expect(ent.can(f)).toBe(true);
      for (const f of ['receipts', 'travel-packs', 'pantry-unlimited', 'compare-4']) expect(ent.can(f)).toBe(false);
      expect(ent.limits()).toMatchObject({ pantryProducts: 10, watchedProducts: 3, lists: 1, compareProducts: 2 });
      for (const plan of ['plus', 'family']) {
        ent.setSubscription(plan);
        for (const f of ['pantry-unlimited', 'assistant', 'receipts', 'travel-packs', 'compare-4']) expect(ent.can(f)).toBe(true);
        expect(ent.limits().compareProducts).toBe(4);
      }
    });
  });

  test('without a RevenueCat key nothing can be bought, and no offers are shown', async () => {
    const p = require('../src/purchases');
    expect(p.purchasesAvailable()).toBe(false);
    await expect(p.loadOffers()).resolves.toEqual([]);
  });

  // The owner chose RevenueCat for real bateekh+ subscriptions (Dec 2026); nothing else is allowed.
  test('no analytics or crash-reporting SDKs; RevenueCat is the only billing SDK', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps.filter((d) => d !== 'react-native-purchases' && /purchases|revenuecat|analytics|firebase|sentry|amplitude|mixpanel|segment|posthog|appsflyer|adjust|mlkit/i.test(d))).toEqual([]);
  });

  test('no screen claims cross-device sync', () => {
    const files: string[] = [];
    const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? e.name !== 'data' && walk(path.join(d, e.name)) : /\.tsx?$/.test(e.name) && files.push(path.join(d, e.name))));
    walk(path.join(root, 'src'));
    const claims: string[] = [];
    for (const f of files) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/t\('([^']*sync[^']*)'/gi)) {
        if (!/\b(no|not|nothing|never|doesn’t|don’t|isn’t|without)\b/i.test(m[1])) claims.push(`${path.basename(f)}: ${m[1]}`);
      }
    }
    expect(claims).toEqual([]);
  });

  test('startup makes no network requests and restores no session', async () => {
    const calls: string[] = [];
    const orig = global.fetch;
    global.fetch = jest.fn(async (u: any) => {
      calls.push(String(u));
      throw new Error('offline');
    }) as any;
    try {
      await jest.isolateModulesAsync(async () => {
        jest.doMock('../src/flags', () => releaseFlags);
        require('../src/lib/supabase');
        require('../src/community').refreshCommunity();
        await new Promise((r) => setTimeout(r, 50));
      });
    } finally {
      global.fetch = orig;
    }
    expect(calls).toEqual([]);
  });

  test('the network switch blocks every lookup, including HalalLens', async () => {
    const net = require('../src/net');
    net.setNetworkAllowed(false);
    await expect(net.getJson('https://world.openfoodfacts.org/api/v2/product/1')).rejects.toMatchObject({ kind: 'disabled' });
    await expect(net.getJson('https://halallens.no/api')).rejects.toMatchObject({ kind: 'disabled' });
    net.setNetworkAllowed(true);
    await expect(net.getJson('https://bqmzvpmnlnpoppbknkcb.supabase.co/rest/v1/x')).rejects.toMatchObject({ kind: 'disabled' }); // legacy host refused
    // The game's leaderboard opens only its own functions, and the network switch still blocks them.
    require('../src/catch/board');
    await expect(net.getJson('https://bqmzvpmnlnpoppbknkcb.supabase.co/rest/v1/profiles')).rejects.toMatchObject({ kind: 'disabled' });
    await expect(net.getJson('https://bqmzvpmnlnpoppbknkcb.supabase.co/rest/v1/rpc/delete_my_account')).rejects.toMatchObject({ kind: 'disabled' });
    net.setNetworkAllowed(false);
    await expect(net.getJson('https://bqmzvpmnlnpoppbknkcb.supabase.co/rest/v1/rpc/game_board')).rejects.toMatchObject({ kind: 'disabled' });
    net.setNetworkAllowed(true);
  });
});

describe('hostile input never crashes the parsers', () => {
  test('thousands of nested brackets are read as text, not a stack overflow', () => {
    const { parseIngredientText } = require('../src/ingredients/parse');
    const r = parseIngredientText('('.repeat(5000) + 'sugar' + ')'.repeat(5000));
    expect(r.issues).toContain('unbalanced-brackets');
    expect(r.complete).toBe(false);
  });
});
