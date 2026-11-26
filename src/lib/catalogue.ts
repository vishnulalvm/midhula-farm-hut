/**
 * Catalogue data.
 *
 * This file is the seam for a future admin panel / backend: every component
 * reads products through `getProducts()` and the `Product` type, so swapping
 * the static array for an API call or CMS query touches nothing else.
 *
 * IMPORTANT — the entries below are SAMPLE listings built from the example
 * categories in the brief. Prices, stock and sizes on sale are deliberately
 * empty (`null` / 'unknown'): they must come from the business, never guessed.
 * Care and water figures are general species guidance, not seller-specific.
 */

export type CategoryId = 'betta' | 'guppy' | 'goldfish' | 'angelfish' | 'molly' | 'tetra' | 'gourami';

export interface Category { id: CategoryId; name: string }

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown';

export interface Product {
  id: string;
  /** Key of the 3D look used for the swimming fish and the rendered portrait. */
  visual: string;
  name: string;
  category: CategoryId;
  scientificName?: string;
  /** Price per fish in INR. `null` → "Price on request". */
  price: number | null;
  /** e.g. "per fish", "per pair". */
  priceUnit?: string;
  stock: { status: StockStatus; quantity: number | null };
  /** Size currently on sale, e.g. "2 inch". `null` until the business confirms. */
  sizeOnSale: string | null;
  /** Typical adult size for the species. */
  adultSize: string;
  blurb: string;
  description: string;
  care: { level: 'Easy' | 'Moderate' | 'Experienced'; temperament: string; diet: string; minTank: string; lifespan: string };
  water: { temperature: string; ph: string; notes?: string };
  /** Real photographs (URLs or imported images). Rendered portrait is used when empty. */
  photos: string[];
  sample: boolean;
}

export const categories: Category[] = [
  { id: 'betta', name: 'Betta' },
  { id: 'guppy', name: 'Guppy' },
  { id: 'goldfish', name: 'Goldfish' },
  { id: 'angelfish', name: 'Angelfish' },
  { id: 'molly', name: 'Molly' },
  { id: 'tetra', name: 'Tetra' },
  { id: 'gourami', name: 'Gourami' },
];

const unknownStock = { status: 'unknown' as const, quantity: null };

const products: Product[] = [
  {
    id: 'betta-royal-blue', visual: 'betta-royal-blue', name: 'Halfmoon Betta — Royal Blue', category: 'betta', scientificName: 'Betta splendens',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: 'About 6–7 cm',
    blurb: 'Deep blue body with a full, flowing tail.',
    description: 'A show-stopper that needs very little space. Bettas are curious, recognise the person who feeds them, and display best in a calm, planted tank of their own.',
    care: { level: 'Easy', temperament: 'Keep males singly', diet: 'Betta pellets, frozen or live foods', minTank: '20 litres or more', lifespan: '3–5 years' },
    water: { temperature: '24–28 °C', ph: '6.5–7.5', notes: 'Gentle flow; they breathe from the surface, so leave an air gap under the lid.' },
    photos: [], sample: true,
  },
  {
    id: 'betta-crimson', visual: 'betta-crimson', name: 'Halfmoon Betta — Crimson', category: 'betta', scientificName: 'Betta splendens',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: 'About 6–7 cm',
    blurb: 'Solid red from nose to fin tips.',
    description: 'The classic red betta. Bold against green plants and dark substrate, and just as easy to keep as any other betta.',
    care: { level: 'Easy', temperament: 'Keep males singly', diet: 'Betta pellets, frozen or live foods', minTank: '20 litres or more', lifespan: '3–5 years' },
    water: { temperature: '24–28 °C', ph: '6.5–7.5', notes: 'Gentle flow; avoid fin-nipping tank mates.' },
    photos: [], sample: true,
  },
  {
    id: 'guppy-sunset', visual: 'guppy-sunset', name: 'Delta Guppy — Sunset', category: 'guppy', scientificName: 'Poecilia reticulata',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: 'About 3–5 cm',
    blurb: 'Orange delta tail, always on the move.',
    description: 'Hardy, lively and endlessly colourful, guppies are the fish most people start with — and many never stop keeping. Best enjoyed in a small group.',
    care: { level: 'Easy', temperament: 'Peaceful, active', diet: 'Flake, micro pellets, live foods', minTank: '40 litres for a group', lifespan: '2–3 years' },
    water: { temperature: '22–28 °C', ph: '7.0–8.0', notes: 'Prefers slightly hard water. Livebearer — expect fry.' },
    photos: [], sample: true,
  },
  {
    id: 'guppy-blue', visual: 'guppy-blue', name: 'Delta Guppy — Blue', category: 'guppy', scientificName: 'Poecilia reticulata',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: 'About 3–5 cm',
    blurb: 'Electric blue tail with a dark mosaic.',
    description: 'A cool-toned guppy that flashes under good light. Mixes well with other peaceful community fish.',
    care: { level: 'Easy', temperament: 'Peaceful, active', diet: 'Flake, micro pellets, live foods', minTank: '40 litres for a group', lifespan: '2–3 years' },
    water: { temperature: '22–28 °C', ph: '7.0–8.0', notes: 'Prefers slightly hard water.' },
    photos: [], sample: true,
  },
  {
    id: 'goldfish-red', visual: 'goldfish-red', name: 'Goldfish — Red', category: 'goldfish', scientificName: 'Carassius auratus',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: '15 cm and more',
    blurb: 'The original aquarium fish, in deep orange-red.',
    description: 'Calm, personable and long-lived. Goldfish grow large and eat well, so they do best with generous space and strong filtration.',
    care: { level: 'Moderate', temperament: 'Peaceful', diet: 'Sinking goldfish pellets, greens', minTank: '100 litres or more', lifespan: '10 years and more' },
    water: { temperature: '18–24 °C', ph: '7.0–8.0', notes: 'Coldwater fish; no heater needed in most Indian homes. Change water regularly.' },
    photos: [], sample: true,
  },
  {
    id: 'goldfish-red-white', visual: 'goldfish-red-white', name: 'Goldfish — Red & White', category: 'goldfish', scientificName: 'Carassius auratus',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: '15 cm and more',
    blurb: 'Red cap and saddle over a pearl-white body.',
    description: 'Every red-and-white goldfish carries its own pattern, so no two are alike. Same easy temperament and big appetite as its red cousin.',
    care: { level: 'Moderate', temperament: 'Peaceful', diet: 'Sinking goldfish pellets, greens', minTank: '100 litres or more', lifespan: '10 years and more' },
    water: { temperature: '18–24 °C', ph: '7.0–8.0', notes: 'Coldwater fish. Strong filtration recommended.' },
    photos: [], sample: true,
  },
  {
    id: 'angelfish-zebra', visual: 'angelfish-zebra', name: 'Angelfish — Silver Zebra', category: 'angelfish', scientificName: 'Pterophyllum scalare',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: 'About 15 cm long, taller with fins',
    blurb: 'Tall, slow and graceful, with bold dark bars.',
    description: 'Angelfish glide rather than swim. They become the centrepiece of any tall, planted aquarium and grow impressively with good care.',
    care: { level: 'Moderate', temperament: 'Semi-aggressive when adult', diet: 'Flake, pellets, frozen foods', minTank: '150 litres, tall tank', lifespan: '8–10 years' },
    water: { temperature: '24–30 °C', ph: '6.0–7.5', notes: 'Needs height more than length. Avoid very small tank mates.' },
    photos: [], sample: true,
  },
  {
    id: 'molly-black', visual: 'molly-black', name: 'Black Molly', category: 'molly', scientificName: 'Poecilia sphenops',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: 'About 6–10 cm',
    blurb: 'Velvet black from head to tail.',
    description: 'A striking contrast fish for a community tank, and a tireless algae grazer. Mollies are sociable and happiest in a group.',
    care: { level: 'Easy', temperament: 'Peaceful', diet: 'Flake with vegetable matter, algae', minTank: '60 litres or more', lifespan: '3–5 years' },
    water: { temperature: '24–28 °C', ph: '7.5–8.5', notes: 'Likes hard, alkaline water. Livebearer.' },
    photos: [], sample: true,
  },
  {
    id: 'neon-tetra', visual: 'neon-tetra', name: 'Neon Tetra', category: 'tetra', scientificName: 'Paracheirodon innesi',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: 'About 3–4 cm',
    blurb: 'A living streak of blue and red. Buy a school.',
    description: 'One neon is a small fish. Ten neons are a moving ribbon of light. They are peaceful, stay small, and look their best against plants and a dark background.',
    care: { level: 'Easy', temperament: 'Peaceful schooling fish — keep 6 or more', diet: 'Micro pellets, crushed flake', minTank: '40 litres or more', lifespan: '5–8 years' },
    water: { temperature: '22–26 °C', ph: '6.0–7.0', notes: 'Prefers soft, slightly acidic, well-established water.' },
    photos: [], sample: true,
  },
  {
    id: 'gourami-dwarf', visual: 'gourami-dwarf', name: 'Dwarf Gourami', category: 'gourami', scientificName: 'Trichogaster lalius',
    price: null, stock: unknownStock, sizeOnSale: null, adultSize: 'About 7–9 cm',
    blurb: 'Orange and turquoise stripes, gentle manner.',
    description: 'A calm, colourful fish that explores its tank with two long feelers. Ideal as the feature fish of a peaceful planted community.',
    care: { level: 'Moderate', temperament: 'Peaceful; one male per tank', diet: 'Flake, small pellets, frozen foods', minTank: '40 litres or more', lifespan: '4–6 years' },
    water: { temperature: '22–28 °C', ph: '6.0–7.5', notes: 'Likes floating plants and gentle flow.' },
    photos: [], sample: true,
  },
];

export function getProducts(): Product[] { return products; }
export function getProduct(id: string | null): Product | undefined { return products.find((p) => p.id === id); }
export function categoryName(id: CategoryId): string { return categories.find((c) => c.id === id)?.name ?? id; }

export function formatPrice(p: Product): string {
  if (p.price == null) return 'Price on request';
  return `₹${p.price.toLocaleString('en-IN')}${p.priceUnit ? ` ${p.priceUnit}` : ''}`;
}

export function stockLabel(p: Product): { text: string; tone: 'ok' | 'warn' | 'off' | 'ask' } {
  switch (p.stock.status) {
    case 'in_stock': return { text: p.stock.quantity != null ? `${p.stock.quantity} available` : 'In stock', tone: 'ok' };
    case 'low_stock': return { text: p.stock.quantity != null ? `Only ${p.stock.quantity} left` : 'Few left', tone: 'warn' };
    case 'out_of_stock': return { text: 'Out of stock', tone: 'off' };
    default: return { text: 'Ask for availability', tone: 'ask' };
  }
}
