'use client';

import { business } from '@/lib/business';
import { categories, getProducts, type CategoryId } from '@/lib/catalogue';
import { Reveal, scrollToId } from './ui';
import LiquidTitle from './LiquidTitle';

/* Scene 01 — Enter the aquarium */
export function Hero() {
  return (
    <section id="enter" className="relative flex h-screen min-h-[620px] flex-col items-center justify-center px-6 text-center">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(46%_26%_at_50%_64%,rgba(2,16,25,0.34),transparent_75%)]" aria-hidden="true" />
      <Reveal delay={500}><p className="eyebrow on-water">Ornamental fish</p></Reveal>
      <Reveal delay={650}>
        <LiquidTitle className="display on-water mt-6 text-[15.5vw] uppercase tracking-[0.04em] sm:text-[min(7.6vw,8.5rem)]">
          Midhula <br className="sm:hidden" />Farm Hut
        </LiquidTitle>
      </Reveal>
      <Reveal delay={850}>
        <p className="on-water mt-5 font-display text-[clamp(1.3rem,2.4vw,2rem)] italic text-foam/90">{business.tagline}</p>
      </Reveal>
      <Reveal delay={1050}>
        <button type="button" className="btn btn-solid pointer-events-auto mt-10" onClick={() => scrollToId('discover')}>Explore Our Fish</button>
      </Reveal>
      <div className="absolute bottom-7 flex flex-col items-center gap-3" aria-hidden="true">
        <span className="eyebrow text-[0.62rem]">Scroll</span>
        <span className="cue-line" />
      </div>
    </section>
  );
}

/* Scene 02 — Explore the aquarium */
const beats = [
  { k: 'Step closer', h: 'Past the first leaves, the tank opens up.', p: 'Light falls through the surface in ribbons. A few seconds in, the fish stop noticing you and go back to their day.' },
  { k: 'A planted world', h: 'Healthy fish begin with healthy water.', p: 'Stone, driftwood and living plants are more than decoration. They are shelter, shade and a place to graze — the things that keep colour bright and fins whole.' },
  { k: 'Every depth has a character', h: 'Some hold their ground. Some move as one.', p: 'A betta patrols its corner. Tetras turn together like a single thought. Angelfish drift past, slow as kites. Keep going — they are just ahead.' },
];

export function Journey() {
  return (
    <section id="explore" aria-label="Explore the aquarium">
      {beats.map((b, i) => (
        <div key={b.k} className={`flex min-h-[130vh] items-center px-6 md:px-[8vw] lg:px-[12vw] ${i % 2 ? 'justify-end' : 'justify-start'}`}>
          <div className={`relative max-w-[30rem] ${i % 2 ? 'md:text-right' : ''}`}>
            <div className="absolute -inset-x-16 -inset-y-14 -z-10 bg-[radial-gradient(closest-side,rgba(2,16,25,0.5),transparent)]" aria-hidden="true" />
            <Reveal><p className="eyebrow on-water">02 — Explore · {b.k}</p></Reveal>
            <Reveal delay={120}><h2 className="display on-water mt-5 text-[clamp(2.5rem,5.2vw,4.6rem)]">{b.h}</h2></Reveal>
            <Reveal delay={260}><p className="lede on-water mt-6 text-[1.06rem]">{b.p}</p></Reveal>
          </div>
        </div>
      ))}
    </section>
  );
}

/* Scene 03 — Discover our fish */
export function Discover({ onPick, selected }: { onPick: (productId: string) => void; selected: string | null }) {
  const products = getProducts();
  const firstOf = (c: CategoryId) => products.find((p) => p.category === c);
  const selectedCat = products.find((p) => p.id === selected)?.category;
  return (
    <section id="discover" className="relative h-[220vh]" aria-label="Discover our fish">
      <div className="sticky top-0 flex h-screen min-h-[560px] flex-col justify-between px-6 pb-24 pt-24 md:px-[6vw] md:pb-7 md:pt-28">
        <div className="relative max-w-[26rem]">
          <div className="absolute -inset-x-14 -inset-y-10 -z-10 bg-[radial-gradient(closest-side,rgba(2,16,25,0.45),transparent)]" aria-hidden="true" />
          <Reveal><p className="eyebrow on-water">03 — Discover our fish</p></Reveal>
          <Reveal delay={120}><h2 className="display on-water mt-4 text-[clamp(2.3rem,4.6vw,4rem)]">Meet the residents.</h2></Reveal>
          <Reveal delay={260}>
            <p className="on-water mt-5 flex items-center gap-3 text-[0.98rem] text-foam/85">
              <span className="pulse-dot inline-block h-2 w-2 shrink-0 rounded-full bg-aqua" aria-hidden="true" />
              <span><span className="hidden md:inline">Hover over</span><span className="md:hidden">Tap</span> any fish to see what it is.</span>
            </p>
          </Reveal>
        </div>
        <div className="pointer-events-auto -mx-6 md:mx-0" data-ui>
          <p className="eyebrow mb-3 px-6 text-[0.62rem] md:px-0">Or find one by name</p>
          <div className="no-bar flex gap-2 overflow-x-auto px-6 pb-1 md:flex-wrap md:px-0">
            {categories.map((c) => {
              const p = firstOf(c.id);
              if (!p) return null;
              return (
                <button key={c.id} type="button" className="chip" aria-pressed={selectedCat === c.id} onClick={() => onPick(p.visual)}>
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
