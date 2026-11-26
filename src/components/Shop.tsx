'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { categories, categoryName, formatPrice, getProduct, getProducts, stockLabel, type CategoryId, type Product } from '@/lib/catalogue';
import { enquiryMessage, productMessage, useEnquiry, whatsappLink } from '@/lib/enquiry';
import { business } from '@/lib/business';
import { Icon, Reveal, Stepper } from './ui';
import Picture, { type Portraits } from './FishPicture';
import UnderwaterFishCard, { UnderwaterGrid } from './UnderwaterFishCard';

const toneClass: Record<string, string> = { ok: 'bg-reed', warn: 'bg-amber-300', off: 'bg-foam/30', ask: 'bg-aqua' };

/* Scene 04 — Fish collection / shop */
export function Shop({ portraits, onOpen }: { portraits: Portraits; onOpen: (id: string) => void }) {
  const products = getProducts();
  const { add } = useEnquiry();
  const [cat, setCat] = useState<CategoryId | 'all'>('all');
  const [q, setQ] = useState('');
  const [justAdded, setJustAdded] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return products.filter((p) => (cat === 'all' || p.category === cat) &&
      (!needle || `${p.name} ${categoryName(p.category)} ${p.scientificName ?? ''} ${p.blurb}`.toLowerCase().includes(needle)));
  }, [products, cat, q]);

  // touch: tapping anywhere outside the cards lets the active one surface again
  useEffect(() => {
    if (!active) return;
    const off = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.('[data-uw-card]')) setActive(null); };
    document.addEventListener('pointerdown', off, { passive: true });
    return () => document.removeEventListener('pointerdown', off);
  }, [active]);

  useEffect(() => {
    if (!justAdded) return;
    const t = window.setTimeout(() => setJustAdded(null), 1600);
    return () => window.clearTimeout(t);
  }, [justAdded]);

  return (
    <section id="collection" className="relative px-6 pb-28 pt-24 md:px-[6vw] md:pt-32" aria-label="Fish collection">
      <div className="mx-auto max-w-[1320px]">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <Reveal><p className="eyebrow">04 — The collection</p></Reveal>
            <Reveal delay={100}><h2 className="display mt-4 text-[clamp(2.5rem,5vw,4.4rem)]">Fish ready for a new home.</h2></Reveal>
          </div>
          <Reveal delay={200} className="w-full lg:max-w-sm">
            <label className="relative block">
              <span className="sr-only">Search fish</span>
              <Icon.search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-foam/50" />
              <input className="field pl-11" type="search" placeholder="Search fish — try “betta” or “tetra”" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
          </Reveal>
        </div>

        <Reveal delay={250}>
          <div className="no-bar -mx-6 mt-8 flex gap-2 overflow-x-auto px-6 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Filter by category">
            <button type="button" className="chip" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>All fish</button>
            {categories.map((c) => (
              <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</button>
            ))}
          </div>
        </Reveal>

        <p className="mt-6 text-sm text-foam/55" aria-live="polite">
          {shown.length} shown · Sample catalogue for preview — prices and today’s stock are confirmed on WhatsApp.
        </p>

        {shown.length === 0 ? (
          <div className="mt-16 border-t hairline pt-10 text-foam/70">
            <p className="font-display text-3xl italic">Nothing by that name in the tank.</p>
            <p className="mt-3 text-sm">Try a different word, or <button type="button" className="underline decoration-aqua underline-offset-4" onClick={() => { setQ(''); setCat('all'); }}>show all fish</button>. We may still be able to source it — ask us on WhatsApp.</p>
          </div>
        ) : (
          <div className="mt-8">
          <UnderwaterGrid watch={shown.map((p) => p.id + (p.photos[0] ?? portraits[p.visual] ?? '').length).join('|')}>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
              {shown.map((p, i) => (
                <Reveal as="li" key={p.id} delay={(i % 4) * 70} className="reveal-fade relative z-[3]">
                  <UnderwaterFishCard
                    product={p}
                    portraits={portraits}
                    active={active === p.id}
                    onActivate={() => setActive(p.id)}
                    onOpen={() => onOpen(p.id)}
                    onAdd={() => { add(p.id); setJustAdded(p.id); }}
                    added={justAdded === p.id}
                  />
                </Reveal>
              ))}
            </ul>
          </UnderwaterGrid>
          </div>
        )}
      </div>
    </section>
  );
}

/* ----------------------------- sheets ----------------------------- */

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  // Subscribe once: re-subscribing while a key event is being dispatched would drop that event.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end md:items-stretch" role="dialog" aria-modal="true" aria-label={title} data-ui>
      <button type="button" className="fade absolute inset-0 bg-abyss/70" onClick={onClose} aria-label="Close" />
      <aside className="sheet panel relative flex max-h-[92svh] w-full flex-col overflow-hidden rounded-t-[26px] [--sy:100%] md:max-h-none md:w-[520px] md:rounded-none md:rounded-l-[26px] md:[--sx:100%] md:[--sy:0%]">
        <header className="flex shrink-0 items-center justify-between border-b hairline px-6 py-4">
          <p className="eyebrow">{title}</p>
          <button type="button" onClick={onClose} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-foam/80 hover:text-aqua" aria-label="Close">
            <Icon.close className="h-5 w-5" />
          </button>
        </header>
        <div className="grow overflow-y-auto overscroll-contain">{children}</div>
      </aside>
    </div>
  );
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b hairline py-3 text-sm">
      <dt className="shrink-0 text-foam/55">{k}</dt>
      <dd className="text-right text-foam/90">{v}</dd>
    </div>
  );
}

export function ProductSheet({ id, portraits, onClose, onOpenBasket }: { id: string; portraits: Portraits; onClose: () => void; onOpenBasket: () => void }) {
  const p = getProduct(id);
  const { add } = useEnquiry();
  const [qty, setQty] = useState(1);
  if (!p) return null;
  const st = stockLabel(p);
  const pending = <span className="italic text-foam/50">Confirmed on enquiry</span>;
  return (
    <Sheet title="Fish details" onClose={onClose}>
      <div className="group">
        <Picture product={p} portraits={portraits} className="aspect-[4/3]" />
        {p.photos.length === 0 && <p className="px-6 pt-2 text-[0.68rem] text-foam/45">Illustrative render. Ask for photographs of the actual fish on WhatsApp.</p>}
      </div>
      <div className="px-6 pb-8 pt-5">
        <p className="text-[0.68rem] uppercase tracking-[0.22em] text-foam/55">{categoryName(p.category)}{p.scientificName ? <> · <i className="normal-case tracking-normal">{p.scientificName}</i></> : null}</p>
        <h3 className="display mt-2 text-[2.3rem]">{p.name}</h3>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
          <p className="text-lg">{formatPrice(p)}</p>
          <p className="flex items-center gap-2 text-sm text-foam/65"><span className={`inline-block h-1.5 w-1.5 rounded-full ${toneClass[st.tone]}`} aria-hidden="true" />{st.text}</p>
        </div>
        <p className="lede mt-5 text-[0.98rem]">{p.description}</p>

        <dl className="mt-6">
          <Row k="Size on sale" v={p.sizeOnSale ?? pending} />
          <Row k="Available quantity" v={p.stock.quantity != null ? p.stock.quantity : pending} />
          <Row k="Adult size" v={p.adultSize} />
        </dl>

        <h4 className="eyebrow mt-8">Care</h4>
        <dl className="mt-2">
          <Row k="Care level" v={p.care.level} />
          <Row k="Temperament" v={p.care.temperament} />
          <Row k="Diet" v={p.care.diet} />
          <Row k="Tank size" v={p.care.minTank} />
          <Row k="Lifespan" v={p.care.lifespan} />
        </dl>

        <h4 className="eyebrow mt-8">Water</h4>
        <dl className="mt-2">
          <Row k="Temperature" v={p.water.temperature} />
          <Row k="pH" v={p.water.ph} />
        </dl>
        {p.water.notes && <p className="mt-3 text-sm text-foam/65">{p.water.notes}</p>}
        <p className="mt-3 text-xs text-foam/40">General care guidance for the species. Ask us about the conditions our fish are kept in.</p>
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t hairline bg-[#04202e]/95 px-6 py-4">
        <Stepper value={qty} onChange={(n) => setQty(Math.max(1, Math.min(99, n)))} label="Quantity" />
        <button type="button" className="btn btn-ghost btn-sm grow" onClick={() => { add(p.id, qty); onClose(); onOpenBasket(); }}>Add to enquiry</button>
        <a className="btn btn-solid btn-sm grow" href={whatsappLink(productMessage(p.id))} target="_blank" rel="noopener noreferrer">
          <Icon.chat className="h-4 w-4" />WhatsApp
        </a>
      </div>
    </Sheet>
  );
}

export function EnquirySheet({ portraits, onClose }: { portraits: Portraits; onClose: () => void }) {
  const { items, setQty, remove, clear } = useEnquiry();
  const [note, setNote] = useState('');
  return (
    <Sheet title="Your enquiry" onClose={onClose}>
      {items.length === 0 ? (
        <div className="px-6 py-14">
          <p className="display text-4xl">Nothing here yet.</p>
          <p className="lede mt-4 text-sm">Add the fish you like, then send the whole list to us on WhatsApp. We’ll reply with prices and what’s available today.</p>
          <button type="button" className="btn btn-ghost btn-sm mt-8" onClick={onClose}>Browse the collection</button>
        </div>
      ) : (
        <>
          <ul className="px-6">
            {items.map((it) => {
              const p = getProduct(it.id);
              if (!p) return null;
              return (
                <li key={it.id} className="flex gap-4 border-b hairline py-5">
                  <Picture product={p} portraits={portraits} className="h-20 w-24 shrink-0 rounded-xl" />
                  <div className="min-w-0 grow">
                    <p className="font-display text-xl leading-tight">{p.name}</p>
                    <p className="mt-1 text-xs text-foam/60">{formatPrice(p)}</p>
                    <div className="mt-3 flex items-center justify-between">
                      <Stepper value={it.qty} onChange={(n) => setQty(it.id, n)} label={`Quantity of ${p.name}`} />
                      <button type="button" className="min-h-11 px-2 text-xs uppercase tracking-[0.16em] text-foam/55 hover:text-aqua" onClick={() => remove(it.id)}>Remove</button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="px-6 py-6">
            <label className="block text-sm text-foam/70" htmlFor="enq-note">Anything we should know? <span className="text-foam/40">(tank size, your location…)</span></label>
            <textarea id="enq-note" className="field mt-2 min-h-[96px] resize-y" value={note} onChange={(e) => setNote(e.target.value)} />
            <button type="button" className="mt-3 min-h-11 text-xs uppercase tracking-[0.16em] text-foam/50 hover:text-aqua" onClick={clear}>Clear list</button>
          </div>
          <div className="sticky bottom-0 border-t hairline bg-[#04202e]/95 px-6 py-4">
            <a className="btn btn-solid w-full" href={whatsappLink(enquiryMessage(items, note))} target="_blank" rel="noopener noreferrer">
              <Icon.chat className="h-4 w-4" />Send enquiry on WhatsApp
            </a>
            <p className="mt-3 text-center text-xs text-foam/50">
              {business.whatsappNumber ? 'Opens WhatsApp with your list ready to send. Nothing is charged here.' : 'Opens WhatsApp with your list ready — choose Midhula Farm Hut as the contact.'}
            </p>
          </div>
        </>
      )}
    </Sheet>
  );
}
