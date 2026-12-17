// Amounts are stored in A$ (on the phone and on the server) and shown in the user's own currency.
// Rates are approximate; swap for a daily rates feed before launch if you want exact figures.
import { getLocales } from 'expo-localization';

export const FX: Record<string, number> = {
  AUD: 1, USD: 0.7, EUR: 0.61, GBP: 0.52, NZD: 1.16, CAD: 0.99, MYR: 2.83, SGD: 0.9, IDR: 11500, AED: 2.57, SAR: 2.63,
  BHD: 0.264, QAR: 2.55, KWD: 0.215, OMR: 0.269, JOD: 0.496, TRY: 29, PKR: 199, INR: 61, ZAR: 12.3, EGP: 34,
};

/** The phone's region currency if we know it, else A$. */
export function detectCurrency(): string {
  try {
    for (const l of getLocales()) {
      if (l.currencyCode && FX[l.currencyCode]) return l.currencyCode;
    }
  } catch {}
  return 'AUD';
}

export function formatMoney(aud: number, cur: string) {
  const c = FX[cur] ? cur : 'AUD';
  const v = aud * FX[c];
  try {
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency: c,
      currencyDisplay: c === 'AUD' ? 'symbol' : 'narrowSymbol',
      maximumFractionDigits: v >= 1000 ? 0 : undefined,
      minimumFractionDigits: v >= 1000 ? 0 : undefined,
    }).format(v);
  } catch {
    return `${c} ${v.toFixed(2)}`;
  }
}

/** Typical shelf price by kind of product, used when Open Prices has nothing. */
export const CATEGORY_PRICE: Record<string, number> = {
  sweets: 3.0, drinks: 3.5, snacks: 4.0, biscuits: 3.5, icecream: 6.0, water: 2.0, tea: 5.0, other: 4.0,
};

/** Decimal places a currency uses (BHD 3, JPY 0, AUD 2). */
export function minorDigits(currency: string): number {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}
/** 4.25 BHD → 4250. Rounds to the nearest minor unit. */
export function toMinor(amount: number, currency: string): number {
  return Math.round(amount * 10 ** minorDigits(currency));
}
export function fromMinor(minor: number, currency: string): number {
  return minor / 10 ** minorDigits(currency);
}

/** Formats an exact amount in minor units of its own currency (no conversion). */
export function formatMinor(minor: number, currency: string): string {
  const v = fromMinor(minor, currency);
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency, currencyDisplay: 'narrowSymbol' }).format(v);
  } catch {
    return `${currency} ${v.toFixed(minorDigits(currency))}`;
  }
}
