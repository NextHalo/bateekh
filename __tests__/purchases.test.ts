jest.mock('react-native-purchases', () => ({ __esModule: true, default: {} }));
import { activeOf, purchasesAvailable } from '../src/purchases';

const info = (productIdentifier: string, extra: object = {}) => ({ entitlements: { active: { plus: { productIdentifier, expirationDate: '2027-01-18T00:00:00Z', willRenew: true, ...extra } } } }) as any;

test('an active "plus" entitlement unlocks bateekh+, and the product decides Plus or Family', () => {
  expect(activeOf(info('bateekh_plus_yearly'))).toEqual({ plan: 'plus', period: 'yearly', until: '2027-01-18T00:00:00Z', willRenew: true });
  expect(activeOf(info('bateekh_family_monthly', { willRenew: false }))).toMatchObject({ plan: 'family', period: 'monthly', willRenew: false });
});

test('no entitlement means no bateekh+', () => {
  expect(activeOf({ entitlements: { active: {} } } as any)).toBeNull();
});

test('builds without a RevenueCat key stay on the demo', () => {
  expect(purchasesAvailable()).toBe(false);
});

describe('the free demo subscription', () => {
  const g = globalThis as { __DEV__?: boolean };
  const was = g.__DEV__;
  const env = process.env.EXPO_PUBLIC_DEMO;
  afterEach(() => { g.__DEV__ = was; process.env.EXPO_PUBLIC_DEMO = env; });

  test('is never offered in a store or TestFlight build', () => {
    const { demoSubscriptionAllowed } = require('../src/purchases');
    g.__DEV__ = false;
    delete process.env.EXPO_PUBLIC_DEMO;
    expect(demoSubscriptionAllowed()).toBe(false);
  });

  test('stays in development and the web preview', () => {
    const { demoSubscriptionAllowed } = require('../src/purchases');
    g.__DEV__ = true;
    expect(demoSubscriptionAllowed()).toBe(true);
    g.__DEV__ = false;
    process.env.EXPO_PUBLIC_DEMO = '1';
    expect(demoSubscriptionAllowed()).toBe(true);
  });
});
