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
