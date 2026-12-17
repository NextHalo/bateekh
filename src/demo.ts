import type { Health } from './health';
// Demo mode: used only for the playable web preview inside Claude, which can't reach outside servers.
// Turned on at build time with EXPO_PUBLIC_DEMO=1. The phone app never uses this file.
import type { HalalStatus } from './api/halal';

export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';

export interface SampleProduct { id: string; name: string; brand: string; price: number; ings: string[]; cert: string | null }
/** Made-up categories and pack sizes for the demo samples, so alternatives and compare can be tried. */
// Health facts on a few samples so the demo shows the health card (made-up values, like the samples).
const H = (nutri: Health['nutri'], nova: Health['nova'], allergens: string[], additives: string[], extra: Partial<Health> = {}): Health => ({ nutri, nova, allergens, traces: [], additives, palmOil: null, madeIn: null, ...extra });
export const SAMPLE_META: Record<string, { tags: string[]; qty: string; health?: Health }> = {
  gum: { tags: ['en:confectioneries', 'en:candies'], qty: '200 g', health: H('e', 4, [], ['E330', 'E441', 'E120']) },
  kk: { tags: ['en:biscuits-and-cakes', 'en:chocolate-biscuits'], qty: '41.5 g', health: H('e', 4, ['en:milk', 'en:gluten', 'en:soybeans'], ['E322', 'E476'], { traces: ['en:nuts'], palmOil: 'yes', madeIn: 'United Kingdom' }) },
  oat: { tags: ['en:biscuits-and-cakes', 'en:biscuits'], qty: '250 g' },
  oreo: { tags: ['en:biscuits-and-cakes', 'en:biscuits', 'en:chocolate-biscuits'], qty: '154 g' },
  cup: { tags: ['en:biscuits-and-cakes', 'en:cakes'], qty: '300 g' },
  puf: { tags: ['en:appetizers', 'en:crackers'], qty: '150 g' },
  prawn: { tags: ['en:appetizers', 'en:crackers'], qty: '60 g' },
  mm: { tags: ['en:sweetened-beverages', 'en:juices'], qty: '1 L' },
  cc: { tags: ['en:sweetened-beverages', 'en:sodas'], qty: '1.25 L' },
  dat: { tags: ['en:dried-fruits'], qty: '500 g', health: H('c', 1, [], [], { palmOil: 'no', madeIn: 'Palestine' }) },
  saus: { tags: ['en:sausages'], qty: '500 g' },
  chz: { tags: ['en:cheeses'], qty: '250 g' },
};

export const SAMPLES: SampleProduct[] = [
 {
  "id": "gum",
  "name": "Fruit Gummies",
  "brand": "Sample Sweets",
  "price": 2.8,
  "ings": [
   "Sugar",
   "Glucose syrup",
   "Gelatin",
   "E471",
   "Citric acid"
  ],
  "cert": null
 },
 {
  "id": "mm",
  "name": "Minute Maid Orange",
  "brand": "Minute Maid",
  "price": 3.6,
  "ings": [
   "Orange juice",
   "Water",
   "Ascorbic acid"
  ],
  "cert": null
 },
 {
  "id": "kk",
  "name": "KitKat 4 Finger",
  "brand": "KitKat",
  "price": 2.2,
  "ings": [
   "Sugar",
   "Wheat flour",
   "Milk powder",
   "Cocoa butter",
   "Cocoa mass",
   "Vegetable fat",
   "Soy lecithin",
   "Vanillin"
  ],
  "cert": null
 },
 {
  "id": "oat",
  "name": "Oat Biscuits",
  "brand": "Sample Bakery",
  "price": 3,
  "ings": [
   "Oats",
   "Wheat flour",
   "Sugar",
   "Palm oil",
   "Salt"
  ],
  "cert": null
 },
 {
  "id": "puf",
  "name": "Cheese Puffs",
  "brand": "Sample Snacks",
  "price": 3.5,
  "ings": [
   "Corn",
   "Sunflower oil",
   "Cheese powder",
   "Whey powder",
   "Salt"
  ],
  "cert": null
 },
 {
  "id": "oreo",
  "name": "Oreo Original",
  "brand": "Oreo",
  "price": 3.25,
  "ings": [
   "Sugar",
   "Wheat flour",
   "Palm oil",
   "Cocoa powder",
   "Glucose-fructose syrup",
   "Salt",
   "Soy lecithin",
   "Vanillin"
  ],
  "cert": null
 },
 {
  "id": "dat",
  "name": "Medjool Dates",
  "brand": "Sample Farms",
  "price": 7.5,
  "ings": [
   "Dates"
  ],
  "cert": "halalaus"
 },
 {
  "id": "cc",
  "name": "Coca-Cola",
  "brand": "Coca Cola",
  "price": 3.95,
  "ings": [
   "Carbonated water",
   "Sugar",
   "Colour E150d",
   "Phosphoric acid",
   "Natural flavourings",
   "Caffeine"
  ],
  "cert": null
 },
 {
  "id": "saus",
  "name": "Beef Sausages",
  "brand": "Sample Butcher",
  "price": 9,
  "ings": [
   "Beef",
   "Water",
   "Rice flour",
   "Salt",
   "Spices",
   "Sheep casings"
  ],
  "cert": "hmc"
 },
 {
  "id": "cup",
  "name": "Red Velvet Cupcakes",
  "brand": "Sample Bakery",
  "price": 6,
  "ings": [
   "Wheat flour",
   "Sugar",
   "Eggs",
   "Butter",
   "Carmine",
   "Natural flavourings",
   "E471"
  ],
  "cert": "jakim"
 },
 {
  "id": "prawn",
  "name": "Prawn Crackers",
  "brand": "Sample Snacks",
  "price": 2.5,
  "ings": [
   "Tapioca starch",
   "Prawn",
   "Sunflower oil",
   "Salt",
   "Sugar"
  ],
  "cert": null
 },
 {
  "id": "chz",
  "name": "Cheddar Cheese",
  "brand": "Sample Dairy",
  "price": 6.5,
  "ings": [
   "Milk",
   "Salt",
   "Rennet"
  ],
  "cert": null
 }
];

const ING: Record<string, { s: HalalStatus; why: string | null }> = {"sugar": {"s": "HALAL", "why": "Made from sugar cane or sugar beet."}, "glucose syrup": {"s": "HALAL", "why": "A sweet syrup made from corn or wheat starch."}, "glucose-fructose syrup": {"s": "HALAL", "why": "A syrup made from corn or wheat starch."}, "gelatin": {"s": "HARAM", "why": "Made from animal skin and bones, most often pork. Only halal if certified as from halal-slaughtered animals or fish."}, "e441": {"s": "HARAM", "why": "The E-number for gelatin. Most often from pork."}, "e471": {"s": "MUSHBOOH", "why": "Mono- and diglycerides of fatty acids. Can be made from plant oils or animal fat."}, "e472": {"s": "MUSHBOOH", "why": "Esters of mono- and diglycerides. Can be plant or animal based."}, "mono- and diglycerides": {"s": "MUSHBOOH", "why": "Emulsifiers that can be made from plant oils or animal fat."}, "citric acid": {"s": "HALAL", "why": "Made by fermenting sugar. Found naturally in citrus fruit."}, "orange juice": {"s": "HALAL", "why": "Juice from oranges."}, "water": {"s": "HALAL", "why": "Water."}, "carbonated water": {"s": "HALAL", "why": "Water with added carbon dioxide."}, "ascorbic acid": {"s": "HALAL", "why": "Vitamin C."}, "wheat flour": {"s": "HALAL", "why": "Ground wheat."}, "rice flour": {"s": "HALAL", "why": "Ground rice."}, "tapioca starch": {"s": "HALAL", "why": "Starch from the cassava root."}, "milk": {"s": "HALAL", "why": "Milk from cows. Dairy is halal."}, "milk powder": {"s": "HALAL", "why": "Dried milk. Dairy is halal."}, "butter": {"s": "HALAL", "why": "Made from cream. Dairy is halal."}, "eggs": {"s": "HALAL", "why": "Eggs are halal."}, "cocoa butter": {"s": "HALAL", "why": "Fat pressed from cocoa beans."}, "cocoa mass": {"s": "HALAL", "why": "Ground cocoa beans."}, "cocoa powder": {"s": "HALAL", "why": "Ground cocoa solids."}, "vegetable fat": {"s": "HALAL", "why": "Fat from plants such as palm or shea."}, "palm oil": {"s": "HALAL", "why": "Oil from the fruit of oil palms."}, "sunflower oil": {"s": "HALAL", "why": "Oil pressed from sunflower seeds."}, "soy lecithin": {"s": "HALAL", "why": "An emulsifier made from soybeans."}, "vanillin": {"s": "HALAL", "why": "Vanilla flavour, usually made synthetically."}, "vanilla extract": {"s": "MUSHBOOH", "why": "Vanilla beans soaked in alcohol. Some alcohol may remain."}, "natural flavourings": {"s": "MUSHBOOH", "why": "Flavours from natural sources. Alcohol is sometimes used as a carrier."}, "oats": {"s": "HALAL", "why": "Whole grain oats."}, "salt": {"s": "HALAL", "why": "Salt."}, "spices": {"s": "HALAL", "why": "Dried herbs and spices."}, "corn": {"s": "HALAL", "why": "Maize."}, "dates": {"s": "HALAL", "why": "Fruit of the date palm."}, "colour e150d": {"s": "HALAL", "why": "Caramel colour made by heating sugar."}, "phosphoric acid": {"s": "HALAL", "why": "An acid made from phosphate rock."}, "caffeine": {"s": "HALAL", "why": "A stimulant from tea, coffee or made synthetically."}, "cheese powder": {"s": "MUSHBOOH", "why": "Dried cheese. Cheese can be made with animal rennet."}, "whey powder": {"s": "MUSHBOOH", "why": "A by-product of cheese making, which can involve animal rennet."}, "rennet": {"s": "MUSHBOOH", "why": "An enzyme used to make cheese. Can come from calves or from microbes."}, "carmine": {"s": "MUSHBOOH", "why": "A red colour made from cochineal insects."}, "e120": {"s": "MUSHBOOH", "why": "Carmine: a red colour made from cochineal insects."}, "shellac": {"s": "MUSHBOOH", "why": "A glaze made from lac insect resin."}, "e904": {"s": "MUSHBOOH", "why": "Shellac: a glaze made from lac insect resin."}, "prawn": {"s": "HALAL", "why": "Shellfish. Views differ between schools."}, "shrimp": {"s": "HALAL", "why": "Shellfish. Views differ between schools."}, "beef": {"s": "HALAL", "why": "Halal only if the animal was slaughtered Islamically. Look for a certificate."}, "chicken": {"s": "HALAL", "why": "Halal only if the bird was slaughtered Islamically. Look for a certificate."}, "sheep casings": {"s": "HALAL", "why": "Natural sausage casings from sheep intestine. Needs halal slaughter."}, "pork": {"s": "HARAM", "why": "Pork is haram."}, "bacon": {"s": "HARAM", "why": "Bacon is pork."}, "lard": {"s": "HARAM", "why": "Lard is pork fat."}, "alcohol": {"s": "HARAM", "why": "Intoxicating alcohol is haram."}, "ethanol": {"s": "HARAM", "why": "Ethanol is alcohol."}, "wine": {"s": "HARAM", "why": "Wine is an intoxicant."}, "l-cysteine": {"s": "MUSHBOOH", "why": "A dough improver that can be made from feathers, human hair or synthetically."}, "e920": {"s": "MUSHBOOH", "why": "L-cysteine: can come from feathers, hair or be synthetic."}};
const ALIAS: Record<string, string> = {"gelatine": "gelatin", "mono and diglycerides": "mono- and diglycerides", "prawns": "prawn", "shrimps": "shrimp", "natural flavouring": "natural flavourings", "natural flavors": "natural flavourings", "natural flavor": "natural flavourings", "cochineal": "carmine", "e 471": "e471", "e-471": "e471"};

/** Built-in ingredient check standing in for HalalLens. */
export function demoIngredient(name: string): { name: string; status: HalalStatus; explanation: string | null } {
  const k = name.trim().toLowerCase();
  const e = ING[ALIAS[k] ?? k];
  return { name, status: e?.s ?? 'UNKNOWN', explanation: e?.why ?? null };
}

/** A made-up starting figure for "everyone on bateekh" so the demo total isn't empty. */
