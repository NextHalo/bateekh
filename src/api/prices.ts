// Shelf price for a barcode from Open Prices (prices.openfoodfacts.org), a free crowd-sourced price database.
// Falls back to a typical price for that kind of product.
import { OFF_USER_AGENT } from '../config';
import { DEMO, SAMPLES } from '../demo';
import { CATEGORY_PRICE, FX } from '../money';

export async function estimatePrice(barcode: string | null, category: string): Promise<{ aud: number; source: 'open-prices' | 'typical' }> {
  const typical = { aud: CATEGORY_PRICE[category] ?? CATEGORY_PRICE.other, source: 'typical' as const };
  if (DEMO) {
    const p = SAMPLES.find((x) => 'demo-' + x.id === barcode);
    return p ? { aud: p.price, source: 'open-prices' } : typical;
  }
  if (!barcode) return typical;
  try {
    const q = new URLSearchParams({ product_code: barcode, order_by: '-date', size: '10' });
    const res = await fetch(`https://prices.openfoodfacts.org/api/v1/prices?${q}`, { headers: { 'User-Agent': OFF_USER_AGENT, Accept: 'application/json' } });
    if (!res.ok) return typical;
    const data = await res.json();
    for (const it of data.items ?? []) {
      const rate = FX[it.currency];
      const price = Number(it.price);
      if (rate && price > 0) {
        const aud = Math.round((price / rate) * 100) / 100;
        if (aud > 0.2 && aud < 200) return { aud, source: 'open-prices' };
      }
    }
  } catch {}
  return typical;
}
