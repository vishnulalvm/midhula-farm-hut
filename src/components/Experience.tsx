'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AquariumHandle } from '@/aquarium/engine';
import { business } from '@/lib/business';
import { getProduct } from '@/lib/catalogue';
import { EnquiryProvider, greetingMessage, useEnquiry, whatsappLink } from '@/lib/enquiry';
import AquariumCanvas from './AquariumCanvas';
import { About, Contact } from './AboutContact';
import { Discover, Hero, Journey } from './Scenes';
import { EnquirySheet, ProductSheet, Shop } from './Shop';
import { Icon, scrollToId } from './ui';
import WaterPanel from './WaterPanel';

const CHAPTERS = [
  { id: 'enter', label: 'Enter' },
  { id: 'explore', label: 'Explore' },
  { id: 'discover', label: 'Discover' },
  { id: 'collection', label: 'Collection' },
  { id: 'about', label: 'About' },
  { id: 'contact', label: 'Contact' },
];

export default function Experience() {
  return (
    <EnquiryProvider>
      <Site />
    </EnquiryProvider>
  );
}

function Site() {
  const handle = useRef<AquariumHandle | null>(null);
  const immersive = useRef<HTMLDivElement | null>(null);
  const tag = useRef<HTMLDivElement | null>(null);
  const depth = useRef<HTMLSpanElement | null>(null);
  const [portraits, setPortraits] = useState<Record<string, string>>({});
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [basket, setBasket] = useState(false);
  const [chapter, setChapter] = useState(0);
  const { count, add } = useEnquiry();

  /* scroll → camera path, chapter, depth readout */
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const im = immersive.current;
      if (!im) return;
      const vh = window.innerHeight, y = window.scrollY;
      const h = Math.max(1, im.offsetHeight - vh);
      const doc = Math.max(h + 1, document.documentElement.scrollHeight - vh);
      const t = y <= h ? y / h : 1 + Math.min(1, (y - h) / (doc - h)) * 0.35;
      handle.current?.setPath(t);
      // fish can be picked only once the visitor has scrolled into the tank, never on the opening screen
      handle.current?.setInteractive(y > vh * 0.4 && y < h + vh * 0.3);
      let c = 0;
      CHAPTERS.forEach((ch, i) => {
        const el = document.getElementById(ch.id);
        if (el && el.getBoundingClientRect().top <= vh * 0.5) c = i;
      });
      setChapter(c);
      if (depth.current) depth.current.textContent = (0.3 + Math.min(t, 1) * 1.5).toFixed(1);
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    update();
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); if (raf) cancelAnimationFrame(raf); };
  }, [ready]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handle.current?.select(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  /* The info panel is anchored to the selected fish. It holds still while the fish
     idles and glides to a new spot only once the fish has drifted away, so the
     buttons stay easy to hit. No React re-render is involved. */
  const anchor = useRef({ x: 0, y: 0, shown: false });
  const onAnchor = useCallback((x: number, y: number, r: number, visible: boolean) => {
    const el = tag.current;
    if (!el) return;
    const a = anchor.current;
    if (!visible) { el.style.opacity = '0'; a.shown = false; return; }
    if (a.shown && Math.hypot(x - a.x, y - a.y) < 56) return;
    const w = el.offsetWidth, h = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    const gap = Math.min(r, 150) + 18;
    let px: number, py: number;
    if (x + gap + w <= vw - 12) { px = x + gap; py = y - h * 0.4; }          // beside the fish, right
    else if (x - gap - w >= 12) { px = x - gap - w; py = y - h * 0.4; }      // beside the fish, left
    else { px = x - w / 2; py = y + gap + h <= vh - 140 ? y + gap : y - gap - h; } // narrow screens: below or above
    px = Math.min(Math.max(12, px), Math.max(12, vw - w - 12));
    py = Math.min(Math.max(76, py), Math.max(76, vh - h - (vw < 768 ? 136 : 24)));
    el.style.transition = a.shown ? 'transform 0.7s cubic-bezier(0.2, 0.7, 0.2, 1), opacity 0.3s ease' : 'opacity 0.3s ease';
    el.style.transform = `translate3d(${px.toFixed(0)}px, ${py.toFixed(0)}px, 0)`;
    el.style.opacity = '1';
    a.x = x; a.y = y; a.shown = true;
  }, []);
  const onSelect = useCallback((id: string | null) => { anchor.current.shown = false; setSelected(id); }, []);

  const sel = getProduct(selected);
  const immersiveActive = chapter <= 2;

  return (
    <>
      <AquariumCanvas
        handle={handle}
        onReady={(p) => { setPortraits(p); setReady(true); }}
        onFail={() => setReady(true)}
        onSelect={onSelect}
        onAnchor={onAnchor}
      />

      {/* loader */}
      <div className={`fixed inset-0 z-[60] flex flex-col items-center justify-center bg-abyss transition-opacity duration-[1100ms] ${ready ? 'pointer-events-none opacity-0' : 'opacity-100'}`} aria-hidden={ready}>
        <p className="font-display text-2xl uppercase tracking-[0.2em] text-foam/90">{business.name}</p>
        <p className="eyebrow mt-4 text-[0.62rem]">Filling the tank…</p>
      </div>

      {/* top bar */}
      <header className={`fixed inset-x-0 top-0 z-40 flex items-center justify-between px-5 py-4 transition-colors duration-500 md:px-[3vw] ${immersiveActive ? '' : 'bg-abyss/80 backdrop-blur-md'}`} data-ui>
        <button type="button" onClick={() => scrollToId('enter')} className="font-display text-[1.25rem] uppercase tracking-[0.14em] text-foam on-water">{business.name}</button>
        <nav className="flex items-center gap-1 md:gap-2" aria-label="Main">
          {[['collection', 'Collection'], ['about', 'About'], ['contact', 'Contact']].map(([id, label]) => (
            <button key={id} type="button" onClick={() => scrollToId(id)} className="hidden min-h-11 px-3 text-[0.74rem] uppercase tracking-[0.2em] text-foam/85 transition-colors hover:text-aqua md:block on-water">{label}</button>
          ))}
          <button type="button" onClick={() => setBasket(true)} className="relative ml-2 flex h-11 items-center gap-2 rounded-full border border-foam/30 bg-abyss/30 px-4 text-[0.72rem] uppercase tracking-[0.16em] text-foam transition-colors hover:border-aqua hover:text-aqua" aria-label={`Open enquiry list, ${count} items`}>
            <Icon.basket className="h-[18px] w-[18px]" />
            <span className="hidden sm:inline">Enquiry</span>
            {count > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-aqua px-1 text-[0.68rem] font-semibold tracking-normal text-abyss">{count}</span>}
          </button>
        </nav>
      </header>

      {/* chapter rail */}
      <nav className="fixed right-[2.2vw] top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-1 lg:flex" aria-label="Chapters" data-ui>
        {CHAPTERS.map((c, i) => (
          <button key={c.id} type="button" onClick={() => scrollToId(c.id)} className="group flex h-8 items-center gap-3" aria-current={chapter === i ? 'true' : undefined}>
            <span className={`text-[0.64rem] uppercase tracking-[0.24em] transition-all duration-500 on-water ${chapter === i ? 'text-foam opacity-100' : 'text-foam/70 opacity-0 group-hover:opacity-100'}`}>0{i + 1} {c.label}</span>
            <span className={`block h-px transition-all duration-500 ${chapter === i ? 'w-9 bg-aqua' : 'w-4 bg-foam/45 group-hover:bg-foam'}`} />
          </button>
        ))}
        <p className={`mt-5 flex items-baseline gap-2 transition-opacity duration-700 ${immersiveActive ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
          <span className="eyebrow text-[0.58rem]">Depth</span>
          <span className="font-display text-lg tabular-nums on-water"><span ref={depth}>0.3</span> m</span>
        </p>
      </nav>

      <main className="pointer-events-none relative z-10">
        <div ref={immersive}>
          <Hero />
          <Journey />
          <Discover selected={selected} onPick={(id) => handle.current?.select(id)} />
        </div>
        <div className="pointer-events-auto relative">
          <div className="pointer-events-none absolute inset-x-0 -top-[40vh] h-[40vh] bg-gradient-to-b from-transparent to-abyss/[0.9]" aria-hidden="true" />
          <div className="bg-abyss/[0.9]">
            <Shop portraits={portraits} onOpen={setDetail} />
            <About />
          </div>
          <div className="bg-gradient-to-b from-abyss/[0.9] via-abyss/60 to-abyss/[0.82]">
            <Contact />
          </div>
        </div>
      </main>

      {/* fish info panel (Scene 03) */}
      <div ref={tag} className={`fixed left-0 top-0 z-30 w-[min(14rem,calc(100vw-24px))] ${sel ? '' : 'pointer-events-none !opacity-0'}`} style={{ opacity: 0 }} data-ui data-fish-panel="">
        <WaterPanel open={!!sel}>
        {sel && (
          <div className="panel rounded-[16px] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-[1.15rem] leading-[1.1]">{sel.name}</p>
              <button type="button" className="-mr-1.5 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-foam/60 hover:text-aqua" onClick={() => handle.current?.select(null)} aria-label="Close">
                <Icon.close className="h-3.5 w-3.5" />
              </button>
            </div>
            <button type="button" className="btn btn-solid btn-sm mt-3 w-full" onClick={() => { add(sel.id); setBasket(true); }} aria-label={`Order ${sel.name}`}>Order<Icon.arrow className="h-4 w-4" /></button>
          </div>
        )}
        </WaterPanel>
      </div>

      {/* always-on WhatsApp */}
      {count > 0 ? (
        <button type="button" onClick={() => setBasket(true)} className="fixed bottom-5 right-5 z-40 flex h-14 items-center gap-2 rounded-full bg-aqua px-5 text-sm font-semibold text-abyss shadow-[0_12px_40px_-8px_rgba(0,0,0,0.7)] transition-transform hover:scale-[1.04]" data-ui>
          <Icon.chat className="h-5 w-5" />Send enquiry ({count})
        </button>
      ) : (
        <a href={whatsappLink(greetingMessage)} target="_blank" rel="noopener noreferrer" className="fixed bottom-5 right-5 z-40 flex h-14 items-center gap-2 rounded-full bg-foam px-5 text-sm font-semibold text-abyss shadow-[0_12px_40px_-8px_rgba(0,0,0,0.7)] transition-transform hover:scale-[1.04]" aria-label="Chat on WhatsApp" data-ui>
          <Icon.chat className="h-5 w-5" /><span className="hidden sm:inline">WhatsApp</span>
        </a>
      )}

      {detail && <ProductSheet key={detail} id={detail} portraits={portraits} onClose={() => setDetail(null)} onOpenBasket={() => setBasket(true)} />}
      {basket && <EnquirySheet portraits={portraits} onClose={() => setBasket(false)} />}
    </>
  );
}
