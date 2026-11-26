import { categoryName, type Product } from '@/lib/catalogue';

export type Portraits = Record<string, string>;

/**
 * A fish picture: the first real photograph if the product has one, otherwise
 * the portrait rendered by the aquarium. With `underwater`, the shared card
 * renderer takes over drawing it (see src/effects/fluidCards.ts); the <img>
 * stays in the page as the accessible, lazy-loaded source and the fallback.
 */
export default function FishPicture({ product, portraits, className = '', underwater = false }: { product: Product; portraits: Portraits; className?: string; underwater?: boolean }) {
  const src = product.photos[0] ?? portraits[product.visual];
  return (
    <div className={`relative overflow-hidden bg-[linear-gradient(180deg,#0b4753,#04202e)] ${className}`} {...(underwater ? { 'data-fluid-card': '' } : {})}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={product.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-display text-3xl italic text-foam/40">{categoryName(product.category)}</div>
      )}
    </div>
  );
}
