// Recent shelf price for a barcode from Open Prices (prices.openfoodfacts.org), read-only and keyless.
// Returns null when there is no real observation. bateekh never makes up a "typical" price.
// Amounts are kept exactly, in minor units of their own currency; the A$ figure is only an
// approximate conversion for the put-back estimate.
import { OFF_USER_AGENT } from '../config';
import { DEMO, SAMPLES } from '../demo';
import { t } from '../i18n';
import { FX, toMinor } from '../money';
import { getJson } from '../net';

export interface PriceObservation {
  amountMinor: number;
  currency: string;
  /** Approximate A$ value for estimates only. */
  aud: number;
  date: string | null;
  place: string | null;
  packQuantity: number | null;
  packUnit: string | null;
  source: 'open-prices' | 'demo';
  /** Short line for the UI, e.g. "Open Prices · 2026-12-03 · Lulu Seef". */
  label: string;
}

/** Converts one Open Prices item. Returns null for anything incomplete or unusable. */
export function parseOpenPricesItem(it: any): PriceObservation | null {
  const currency = typeof it?.currency === 'string' && /^[A-Z]{3}$/.test(it.currency) ? it.currency : null;
  const amount = Number(it?.price);
  if (!currency || !(amount > 0)) return null;
  const rate = FX[currency];
  const date: string | null = typeof it.date === 'string' ? it.date : null;
  const place: string | null = it.location?.osm_name ?? null;
  const q = Number(it.product?.product_quantity);
  return {
    amountMinor: toMinor(amount, currency),
    currency,
    aud: rate ? Math.round((amount / rate) * 100) / 100 : NaN,
    date,
    place,
    packQuantity: q > 0 ? q : null,
    packUnit: typeof it.product?.product_quantity_unit === 'string' ? it.product.product_quantity_unit : null,
    source: 'open-prices',
    label: ['Open Prices', date, place].filter(Boolean).join(' · '),
  };
}

export async function estimatePrice(barcode: string | null): Promise<PriceObservation | null> {
  if (DEMO) {
    const p = SAMPLES.find((x) => 'demo-' + x.id === barcode);
    return p ? { amountMinor: Math.round(p.price * 100), currency: 'AUD', aud: p.price, date: null, place: null, packQuantity: null, packUnit: null, source: 'demo', label: t('Demo price, not a real observation') } : null;
  }
  if (!barcode || barcode.startsWith('demo-')) return null;
  try {
    const q = new URLSearchParams({ product_code: barcode, order_by: '-date', size: '10' });
    const data = await getJson<{ items?: any[] }>(`https://prices.openfoodfacts.org/api/v1/prices?${q}`, { headers: { 'User-Agent': OFF_USER_AGENT }, timeoutMs: 8000 });
    for (const it of data.items ?? []) {
      const obs = parseOpenPricesItem(it);
      // The put-back estimate needs an A$ figure; skip currencies we can't convert.
      if (obs && Number.isFinite(obs.aud) && obs.aud > 0) return obs;
    }
  } catch {}
  return null;
}
