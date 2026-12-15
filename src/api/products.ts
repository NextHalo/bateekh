// Barcode → product name, brand and ingredients, from Open Food Facts (free, open database).
import { OFF_USER_AGENT } from '../config';

export interface Product {
  barcode: string;
  name: string;
  brands: string[];
  owner: string | null;
  ingredients: string[];
  imageUrl: string | null;
  category: string;
}

interface OffIngredient {
  text?: string;
  ingredients?: OffIngredient[];
}

function flatten(list: OffIngredient[] | undefined, out: string[] = []): string[] {
  for (const i of list ?? []) {
    if (i.text) out.push(i.text.replace(/_/g, '').trim());
    if (i.ingredients) flatten(i.ingredients, out);
  }
  return out;
}

/** Fallback when Open Food Facts has text but no parsed list. */
function splitText(text: string): string[] {
  return text
    .replace(/\([^)]*\)/g, ',')
    .split(/[,;.]/)
    .map((s) => s.replace(/_/g, '').replace(/\d+(\.\d+)?\s*%/g, '').trim())
    .filter((s) => s.length > 1 && s.length < 60);
}

export async function lookupBarcode(barcode: string): Promise<Product | null> {
  const fields = 'product_name,product_name_en,brands,brand_owner,ingredients,ingredients_text_en,ingredients_text,image_front_small_url,categories_tags';
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${fields}`, {
    headers: { 'User-Agent': OFF_USER_AGENT, Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;
  const p = data.product;
  let ingredients = flatten(p.ingredients);
  if (ingredients.length === 0) ingredients = splitText(p.ingredients_text_en || p.ingredients_text || '');
  return {
    barcode,
    name: p.product_name_en || p.product_name || 'Unknown product',
    brands: String(p.brands || '')
      .split(',')
      .map((b: string) => b.trim())
      .filter(Boolean),
    owner: p.brand_owner || null,
    ingredients,
    imageUrl: p.image_front_small_url || null,
    category: categoryOf(p.categories_tags || []),
  };
}

/** Rough product kind, used to guess a shelf price when no real price is known. */
export function categoryOf(tags: string[]): string {
  const t = tags.join(' ');
  if (/ice-cream|frozen-dessert/.test(t)) return 'icecream';
  if (/waters\b|mineral-water/.test(t)) return 'water';
  if (/teas\b|coffees/.test(t)) return 'tea';
  if (/beverages|drinks|sodas|juices/.test(t)) return 'drinks';
  if (/biscuits|cookies|wafers/.test(t)) return 'biscuits';
  if (/chocolates|candies|confectioneries|sweets/.test(t)) return 'sweets';
  if (/snacks|chips|crisps/.test(t)) return 'snacks';
  return 'other';
}
