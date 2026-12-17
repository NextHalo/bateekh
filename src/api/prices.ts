// Recent shelf price for a barcode from Open Prices (prices.openfoodfacts.org), read-only and keyless.
// Returns null when there is no real observation. bateekh never makes up a "typical" price.
import { OFF_USER_AGENT } from '../config';
import { DEMO, SAMPLES } from '../demo';
import { t } from '../i18n';
import { FX } from '../money';
import { getJson } from '../net';

export interface PriceObservation {
  aud: number;
  currency: string;
  amount: number;
  date: string | null;
  place: string | null;
  /** Short line for the UI, e.g. "Open Prices · 3 Dec 2026 · Lulu Seef". */
  label: string;
}

export async function estimatePrice(barcode: string | null): Promise<PriceObservation | null> {
  if (DEMO) {
    const p = SAMPLES.find((x) => 'demo-' + x.id === barcode);
    return p ? { aud: p.price, currency: 'AUD', amount: p.price, date: null, place: null, label: t('Demo price, not a real observation') } : null;
  }
  if (!barcode || barcode.startsWith('demo-')) return null;
  try {
    const q = new URLSearchParams({ product_code: barcode, order_by: '-date', size: '10' });
    const data = await getJson<{ items?: any[] }>(`https://prices.openfoodfacts.org/api/v1/prices?${q}`, { headers: { 'User-Agent': OFF_USER_AGENT }, timeoutMs: 8000 });
    for (const it of data.items ?? []) {
      const rate = FX[it.currency];
      const amount = Number(it.price);
      if (!rate || !(amount > 0)) continue;
      const aud = Math.round((amount / rate) * 100) / 100;
      const place: string | null = it.location?.osm_name ?? null;
      const date: string | null = typeof it.date === 'string' ? it.date : null;
      return { aud, currency: it.currency, amount, date, place, label: ['Open Prices', date, place].filter(Boolean).join(' · ') };
    }
  } catch {}
  return null;
}
