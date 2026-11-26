'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import type { FluidHandle } from '@/effects/fluidCards';
import { categoryName, formatPrice, stockLabel, type Product } from '@/lib/catalogue';
import FishPicture, { type Portraits } from './FishPicture';
import { Icon } from './ui';

const tone: Record<string, string> = { ok: 'bg-reed', warn: 'bg-amber-300', off: 'bg-foam/30', ask: 'bg-aqua' };

/**
 * Wrap a list of <UnderwaterFishCard>s in this. It owns the ONE shared WebGL
 * canvas that draws every card's picture; cards never create a context of
 * their own. `watch` is any string that changes when the set of cards or
 * their images change (filtering, search, portraits arriving).
 *
 * Without WebGL, or with reduced motion, nothing is mounted and the plain
 * images show as they are.
 */
export function UnderwaterGrid({ children, watch }: { children: ReactNode; watch: string }) {
  const root = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const fx = useRef<FluidHandle | null>(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let dead = false;
    import('@/effects/fluidCards')
      .then((m) => { if (!dead && root.current && canvas.current) fx.current = m.createFluidCards(root.current, canvas.current); })
      .catch((err) => console.warn('[underwater cards] unavailable, using plain images.', err));
    return () => { dead = true; fx.current?.dispose(); fx.current = null; };
  }, []);
  useEffect(() => { fx.current?.refresh(); }, [watch]);
  return (
    <div ref={root} className="relative">
      {children}
      <canvas ref={canvas} className="fluid-canvas" aria-hidden="true" />
    </div>
  );
}

interface CardProps {
  product: Product;
  portraits: Portraits;
  /** Touch: this card has been tapped and is showing its underwater state. */
  active: boolean;
  onActivate: () => void;
  onOpen: () => void;
  onAdd: () => void;
  added: boolean;
}

/**
 * One fish card: a window into the tank (the picture, always under water,
 * drawn by the shared renderer and kept free of text) with a crisp DOM
 * information layer beneath it.
 *
 *   mouse     hovering stirs the water over the picture and reveals "Add to enquiry"
 *   touch     first tap on the picture does the same; a second tap opens details
 *   keyboard  focusing anything in the card reveals the same
 *
 * "View details" is always visible and always one tap away.
 */
export default function UnderwaterFishCard({ product: p, portraits, active, onActivate, onOpen, onAdd, added }: CardProps) {
  const lastPointer = useRef('mouse');
  const st = stockLabel(p);
  return (
    <div
      className="uw-card"
      data-uw-card=""
      {...(active ? { 'data-active': '' } : {})}
      onPointerDown={(e) => { lastPointer.current = e.pointerType; }}
    >
      <button
        type="button"
        className="relative block w-full rounded-[18px] text-left"
        aria-label={`View details for ${p.name}`}
        onClick={() => { if (lastPointer.current !== 'mouse' && !active) onActivate(); else onOpen(); }}
      >
        <FishPicture product={p} portraits={portraits} className="aspect-[4/3] rounded-[18px]" underwater />
      </button>

      <div className="uw-info mt-4">
        <p className="text-[0.68rem] uppercase tracking-[0.22em] text-foam/55">{categoryName(p.category)}</p>
        <h3 className="mt-1.5 font-display text-[1.45rem] leading-tight md:text-[1.7rem]">{p.name}</h3>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foam/85">
          <span>{formatPrice(p)}</span>
          <span className="flex items-center gap-1.5 text-xs text-foam/60">
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${tone[st.tone]}`} aria-hidden="true" />{st.text}
          </span>
        </p>
        <p className="sr-only">{p.blurb} {p.adultSize}. {p.care.level} care.</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-6">
          <button type="button" className="uw-link" onClick={onOpen}>
            View details <Icon.arrow className="h-4 w-4" />
          </button>
          <button type="button" className="uw-link uw-more" onClick={onAdd} disabled={p.stock.status === 'out_of_stock'}>
            {added ? 'Added ✓' : '+ Add to enquiry'}
          </button>
        </div>
        {/* narrow screens: the picture is too small to carry a caption, so the same details open beneath it */}
        <div className="uw-drawer">
          <div>
            <p className="pt-2 font-display text-[1.02rem] italic leading-snug text-foam/90" aria-hidden="true">{p.blurb}</p>
            <p className="mt-1.5 text-[0.62rem] uppercase tracking-[0.16em] text-foam/60" aria-hidden="true">{p.adultSize} · {p.care.level} care</p>
            <button type="button" className="uw-link mt-1" onClick={onAdd} disabled={p.stock.status === 'out_of_stock'}>
              {added ? 'Added ✓' : '+ Add to enquiry'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
