// Real bateekh+ subscriptions through Apple's App Store, managed by RevenueCat.
// RevenueCat gives each install an anonymous ID (no sign-in); Apple ties the purchase to the
// person's Apple ID, so "Restore purchases" works on a new phone.
// When no RevenueCat key is in the build (web preview, demo builds), bateekh+ stays the demo.
//
// Set up in RevenueCat: entitlement "plus"; offering "default" with four packages whose App Store
// products are listed in PRODUCTS below. Any active "plus" entitlement unlocks bateekh+;
// a family product makes it the Family plan.
import { Linking, Platform } from 'react-native';
import Purchases, { type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';

const KEY = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;
export const ENTITLEMENT = 'plus';
export const PRODUCTS = {
  plus: { monthly: 'bateekh_plus_monthly', yearly: 'bateekh_plus_yearly' },
  family: { monthly: 'bateekh_family_monthly', yearly: 'bateekh_family_yearly' },
} as const;

export type Plan = 'plus' | 'family';
export type Period = 'monthly' | 'yearly';
export interface Active {
  plan: Plan;
  period: Period | null;
  /** When it renews or ends; null if Apple didn't say. */
  until: string | null;
  willRenew: boolean;
}
export interface Offer {
  plan: Plan;
  period: Period;
  /** Apple's own price in the person's currency, e.g. "BHD 2.990". */
  price: string;
  pricePerMonth: string | null;
  pkg: PurchasesPackage;
}

/** True only in a real phone build that has a RevenueCat key. */
/**
 * The free "demo subscription" only exists in development and the web preview. A store or
 * TestFlight build without a RevenueCat key must not hand out bateekh+ for free.
 */
export const demoSubscriptionAllowed = () => (typeof __DEV__ !== 'undefined' && __DEV__) || process.env.EXPO_PUBLIC_DEMO === '1';
export const purchasesAvailable = () => !!KEY && /^(appl|goog)_[A-Za-z0-9]{10,}$/.test(KEY) && Platform.OS !== 'web';

let configured = false;
export function configurePurchases(onChange: (a: Active | null) => void) {
  if (!purchasesAvailable() || configured) return;
  try {
    Purchases.configure({ apiKey: KEY! });
    configured = true;
    Purchases.addCustomerInfoUpdateListener((info) => onChange(activeOf(info)));
    Purchases.getCustomerInfo().then((info) => onChange(activeOf(info)), () => {});
  } catch {
    configured = false;
  }
}

const planOf = (productId: string | undefined | null): Plan => (productId && /family/.test(productId) ? 'family' : 'plus');
const periodOf = (productId: string | undefined | null): Period | null =>
  productId ? (/year|annual/.test(productId) ? 'yearly' : /month/.test(productId) ? 'monthly' : null) : null;

/** Exported for tests. */
export function activeOf(info: Pick<CustomerInfo, 'entitlements'>): Active | null {
  const e = info.entitlements.active[ENTITLEMENT];
  if (!e) return null;
  return { plan: planOf(e.productIdentifier), period: periodOf(e.productIdentifier), until: e.expirationDate ?? null, willRenew: !!e.willRenew };
}

export async function loadOffers(): Promise<Offer[]> {
  if (!configured) return [];
  const o = await Purchases.getOfferings();
  const pkgs = o.current?.availablePackages ?? [];
  const out: Offer[] = [];
  for (const pkg of pkgs) {
    const id = pkg.product.identifier;
    const period = periodOf(id) ?? (pkg.packageType === 'ANNUAL' ? 'yearly' : pkg.packageType === 'MONTHLY' ? 'monthly' : null);
    if (!period) continue;
    out.push({ plan: planOf(id), period, price: pkg.product.priceString, pricePerMonth: period === 'yearly' ? pkg.product.pricePerMonthString ?? null : null, pkg });
  }
  return out;
}

export type BuyResult = 'bought' | 'cancelled' | 'failed' | 'pending';
export async function buy(o: Offer): Promise<{ result: BuyResult; active: Active | null }> {
  try {
    const r = await Purchases.purchasePackage(o.pkg);
    const active = activeOf(r.customerInfo);
    return { result: active ? 'bought' : 'pending', active };
  } catch (e: any) {
    if (e?.userCancelled) return { result: 'cancelled', active: null };
    if (e?.code === 'PAYMENT_PENDING_ERROR' || e?.code === '20') return { result: 'pending', active: null };
    return { result: 'failed', active: null };
  }
}

export async function restore(): Promise<Active | null> {
  const info = await Purchases.restorePurchases();
  return activeOf(info);
}

/** Opens Apple's own subscription settings, where people change or cancel. */
export async function manageSubscription() {
  try {
    if (configured) return await Purchases.showManageSubscriptions();
  } catch {}
  Linking.openURL(Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions').catch(() => {});
}

/** Apple's standard licence agreement, used as bateekh's Terms of Use. */
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
