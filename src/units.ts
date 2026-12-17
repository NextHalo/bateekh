// Pack sizes and unit prices. A price per unit is only compared between products measured the
// same way (mass with mass, volume with volume, count with count). Anything else is "not comparable".
export type Dimension = 'mass' | 'volume' | 'count';
export interface Qty {
  /** Base units: grams, millilitres or pieces. */
  amount: number;
  dim: Dimension;
}

const UNITS: Record<string, [number, Dimension]> = {
  g: [1, 'mass'], gr: [1, 'mass'], gram: [1, 'mass'], grams: [1, 'mass'], gm: [1, 'mass'], kg: [1000, 'mass'], mg: [0.001, 'mass'], oz: [28.3495, 'mass'], lb: [453.592, 'mass'], lbs: [453.592, 'mass'],
  ml: [1, 'volume'], cl: [10, 'volume'], dl: [100, 'volume'], l: [1000, 'volume'], lt: [1000, 'volume'], litre: [1000, 'volume'], liter: [1000, 'volume'], litres: [1000, 'volume'], liters: [1000, 'volume'], 'fl oz': [29.5735, 'volume'],
  pcs: [1, 'count'], pc: [1, 'count'], pieces: [1, 'count'], piece: [1, 'count'], x: [1, 'count'], pack: [1, 'count'], packs: [1, 'count'], ea: [1, 'count'], units: [1, 'count'], unit: [1, 'count'],
  'غ': [1, 'mass'], 'غرام': [1, 'mass'], 'جرام': [1, 'mass'], 'كغ': [1000, 'mass'], 'كجم': [1000, 'mass'], 'مل': [1, 'volume'], 'لتر': [1000, 'volume'],
};

/** "400 g", "1,5 L", "6 x 330 ml", "2×100g", "12 pcs" → base amount, or null when unclear. */
export function parseQuantity(s: string | null | undefined): Qty | null {
  if (!s) return null;
  const t = s.toLowerCase().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/(\d),(\d)/g, '$1.$2').replace(/×/g, 'x').trim();
  const unit = '(fl oz|[a-z\u0600-\u06ff]+)';
  const multi = new RegExp(`^(\\d+)\\s*x\\s*(\\d+(?:\\.\\d+)?)\\s*${unit}\\b`).exec(t);
  if (multi && UNITS[multi[3]] && UNITS[multi[3]][1] !== 'count') {
    const [f, dim] = UNITS[multi[3]];
    return { amount: +multi[1] * +multi[2] * f, dim };
  }
  const one = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}`).exec(t);
  if (one && UNITS[one[2]]) {
    const [f, dim] = UNITS[one[2]];
    const amount = +one[1] * f;
    return amount > 0 ? { amount, dim } : null;
  }
  return null;
}

/** Price per 100 g / 100 ml / 1 piece, in minor units. */
export function unitPrice(minor: number, q: Qty | null): { per: number; label: string; dim: Dimension } | null {
  if (!q || !(minor > 0) || !(q.amount > 0)) return null;
  if (q.dim === 'count') return { per: minor / q.amount, label: 'each', dim: q.dim };
  return { per: (minor / q.amount) * 100, label: q.dim === 'mass' ? '100 g' : '100 ml', dim: q.dim };
}

export const sameDimension = (a: Qty | null, b: Qty | null) => !!a && !!b && a.dim === b.dim;
/** Equivalent quantities: same dimension and within 2% of each other (needed before calling a difference a saving). */
export const equivalent = (a: Qty | null, b: Qty | null) => sameDimension(a, b) && Math.abs(a!.amount - b!.amount) / Math.max(a!.amount, b!.amount) <= 0.02;
