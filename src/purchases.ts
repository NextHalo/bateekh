// Billing. This build has NO billing: nothing can be bought, charged, restored or renewed,
// and no call ever reports success. There is no billing SDK and no store connection.
// What people can use is decided by src/entitlements.ts.

export class BillingUnavailable extends Error {
  constructor() {
    super('Billing is not available in this version of bateekh.');
    this.name = 'BillingUnavailable';
  }
}

export const BILLING_AVAILABLE = false as const;

export async function configurePurchases() {
  // Nothing to set up: no billing provider is connected.
}

/** Always throws: there is nothing to buy in this build. */
export async function purchase(_plan: string): Promise<never> {
  throw new BillingUnavailable();
}

/** There are no purchases to restore. Returns false, never a fake success. */
export async function restore(): Promise<false> {
  return false;
}
