// Subscriptions. For now this is a placeholder so the app runs in Expo Go.
//
// To connect RevenueCat later:
// 1. npx expo install react-native-purchases
// 2. Make a development build (RevenueCat doesn't run inside Expo Go): npx expo run:ios / eas build
// 3. Replace the three functions below with the RevenueCat calls shown in the comments.
// 4. In RevenueCat, create an entitlement called "plus" (and "family" for the family plan) and an offering with monthly, yearly and family packages.

export const ENTITLEMENT = 'plus';

export interface Plan {
  id: 'yearly' | 'monthly' | 'family';
  title: string;
  price: string; // filled from RevenueCat; placeholder until then
  badge?: string;
}

let devPro = false; // lets you test the unlocked app before RevenueCat is set up

export async function configurePurchases() {
  // Purchases.configure({ apiKey: Platform.OS === 'ios' ? IOS_KEY : ANDROID_KEY });
}

export async function getPlans(): Promise<Plan[]> {
  // const offerings = await Purchases.getOfferings();
  // map offerings.current.availablePackages → Plan, using pkg.product.priceString
  return [
    { id: 'yearly', title: 'Yearly', price: 'A$29.99 / year', badge: 'BEST VALUE' },
    { id: 'monthly', title: 'Monthly', price: 'A$4.99 / month' },
    { id: 'family', title: 'Family', price: 'A$59.99 / year · up to 6 people', badge: 'FAMILY' },
  ];
}

export async function getIsPro(): Promise<boolean> {
  // const info = await Purchases.getCustomerInfo();
  // return !!info.entitlements.active[ENTITLEMENT];
  return devPro;
}

export async function purchase(_plan: Plan['id']): Promise<boolean> {
  // const { customerInfo } = await Purchases.purchasePackage(pkg);
  // return !!customerInfo.entitlements.active[ENTITLEMENT];
  devPro = true; // TEST ONLY: unlocks without paying. Remove when RevenueCat is connected.
  return true;
}

export async function restore(): Promise<boolean> {
  // const info = await Purchases.restorePurchases();
  // return !!info.entitlements.active[ENTITLEMENT];
  return devPro;
}
