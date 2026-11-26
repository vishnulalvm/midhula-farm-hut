'use client';

import { useState, type ReactNode } from 'react';
import { business } from '@/lib/business';
import { greetingMessage, whatsappLink } from '@/lib/enquiry';
import { Icon, Reveal } from './ui';

/* Scene 05 — About */
const pillars = [
  { k: 'Who we are', p: 'Midhula Farm Hut is an ornamental fish business built around one idea: a fish should arrive healthy, settle in quickly and live well.' },
  { k: 'Our passion', p: 'Colour, movement and the quiet of a well-kept tank. We care about the small things — clean water, good food, patient acclimatisation — because fish show it.' },
  { k: 'Our collection', p: 'From bettas and guppies to goldfish, angelfish, mollies, tetras and gouramis. If you are looking for something particular, ask. We will tell you honestly whether we can get it.' },
  { k: 'Our promise', p: 'Healthy fish, straight answers and honest advice. We would rather you buy one fish that thrives than five that struggle.' },
];

function PhotoSlot({ label, className = '' }: { label: string; className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-[20px] border border-dashed border-foam/25 bg-abyss/30 ${className}`}>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
        <Icon.camera className="h-6 w-6 text-foam/45" />
        <p className="text-[0.68rem] uppercase tracking-[0.2em] text-foam/55">{label}</p>
        <p className="text-[0.68rem] text-foam/35">Your photograph goes here</p>
      </div>
    </div>
  );
}

export function About() {
  return (
    <section id="about" className="relative px-6 py-28 md:px-[6vw] md:py-36" aria-label="About Midhula Farm Hut">
      <div className="mx-auto grid max-w-[1320px] gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
        <div>
          <Reveal><p className="eyebrow">05 — About</p></Reveal>
          <Reveal delay={100}><h2 className="display mt-4 text-[clamp(2.5rem,5vw,4.4rem)]">Kept with patience.<br /><i>Chosen with care.</i></h2></Reveal>
          <dl className="mt-12 grid gap-x-10 gap-y-9 sm:grid-cols-2">
            {pillars.map((x, i) => (
              <Reveal key={x.k} delay={i * 90}>
                <dt className="eyebrow text-aqua">{x.k}</dt>
                <dd className="lede mt-3 text-[0.98rem]">{x.p}</dd>
              </Reveal>
            ))}
          </dl>
        </div>
        <Reveal delay={150} className="grid grid-cols-5 grid-rows-[auto_auto] gap-4 self-center">
          <PhotoSlot label="The farm" className="col-span-5 aspect-[16/10]" />
          <PhotoSlot label="Our tanks" className="col-span-3 aspect-[4/3]" />
          <PhotoSlot label="Packing & care" className="col-span-2 aspect-auto" />
        </Reveal>
      </div>
    </section>
  );
}

/* Scene 06 — Contact and ordering */
function Info({ icon, k, children }: { icon: ReactNode; k: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-4 border-b hairline py-5">
      <span className="mt-0.5 text-aqua">{icon}</span>
      <div>
        <p className="text-[0.68rem] uppercase tracking-[0.22em] text-foam/55">{k}</p>
        <div className="mt-1.5 text-[1.02rem]">{children}</div>
      </div>
    </div>
  );
}
const Pending = () => <span className="italic text-foam/45">To be confirmed</span>;

export function Contact() {
  const [name, setName] = useState('');
  const [kind, setKind] = useState('Fish for my home aquarium');
  const [msg, setMsg] = useState('');
  const composed = `Hello ${business.name}!${name.trim() ? ` This is ${name.trim()}.` : ''}\nEnquiry: ${kind}${msg.trim() ? `\n${msg.trim()}` : ''}`;

  return (
    <section id="contact" className="relative px-6 pb-16 pt-28 md:px-[6vw] md:pt-40" aria-label="Contact and ordering">
      <div className="mx-auto max-w-[1320px]">
        <div className="max-w-3xl">
          <Reveal><p className="eyebrow">06 — Contact &amp; ordering</p></Reveal>
          <Reveal delay={100}><h2 className="display on-water mt-4 text-[clamp(2.8rem,6.4vw,5.8rem)]">Tell us about your tank. We’ll help you choose.</h2></Reveal>
          <Reveal delay={220}>
            <p className="lede mt-6 max-w-xl text-lg">Ordering is a conversation. Message us on WhatsApp with what you have in mind, and we’ll confirm what is available today and the price.</p>
          </Reveal>
          <Reveal delay={320} className="mt-9 flex flex-wrap gap-3">
            <a className="btn btn-solid" href={whatsappLink(greetingMessage)} target="_blank" rel="noopener noreferrer"><Icon.chat className="h-[18px] w-[18px]" />Find Your Perfect Fish</a>
            <a className="btn btn-ghost" href={business.instagramUrl} target="_blank" rel="noopener noreferrer"><Icon.camera className="h-[18px] w-[18px]" />Instagram</a>
          </Reveal>
        </div>

        <div className="mt-20 grid gap-14 lg:grid-cols-2 lg:gap-24">
          <Reveal>
            <Info icon={<Icon.chat className="h-5 w-5" />} k="WhatsApp">
              {business.phoneDisplay ? <a className="hover:text-aqua" href={whatsappLink(greetingMessage)} target="_blank" rel="noopener noreferrer">{business.phoneDisplay}</a> : <Pending />}
            </Info>
            <Info icon={<Icon.camera className="h-5 w-5" />} k="Instagram">
              <a className="underline decoration-foam/30 underline-offset-4 hover:text-aqua hover:decoration-aqua" href={business.instagramUrl} target="_blank" rel="noopener noreferrer">@{business.instagramHandle}</a>
            </Info>
            <Info icon={<Icon.pin className="h-5 w-5" />} k="Location">
              {business.location ? (business.mapsUrl ? <a className="hover:text-aqua" href={business.mapsUrl} target="_blank" rel="noopener noreferrer">{business.location}</a> : business.location) : <Pending />}
            </Info>
            {business.hours && <Info icon={<span className="block h-5 w-5 text-center leading-5">◷</span>} k="Hours">{business.hours}</Info>}
            {business.email && <Info icon={<span className="block h-5 w-5 text-center leading-5">@</span>} k="Email">{business.email}</Info>}
          </Reveal>

          <Reveal delay={120}>
            <form className="panel rounded-[24px] p-6 md:p-8" onSubmit={(e) => e.preventDefault()}>
              <p className="eyebrow">Business enquiry</p>
              <p className="mt-3 text-sm text-foam/65">Bulk orders, aquarium set-ups or something specific — tell us and we’ll get back to you.</p>
              <div className="mt-6 grid gap-4">
                <label className="block text-sm text-foam/75">Your name
                  <input className="field mt-2" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
                </label>
                <label className="block text-sm text-foam/75">What do you need?
                  <select className="field mt-2" value={kind} onChange={(e) => setKind(e.target.value)}>
                    <option>Fish for my home aquarium</option>
                    <option>Bulk or wholesale order</option>
                    <option>Help setting up an aquarium</option>
                    <option>Something else</option>
                  </select>
                </label>
                <label className="block text-sm text-foam/75">Message
                  <textarea className="field mt-2 min-h-[110px] resize-y" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Which fish, how many, and where you are" />
                </label>
              </div>
              <a className="btn btn-solid mt-6 w-full" href={whatsappLink(composed)} target="_blank" rel="noopener noreferrer"><Icon.chat className="h-4 w-4" />Send on WhatsApp</a>
            </form>
          </Reveal>
        </div>

        <footer className="mt-24 flex flex-col gap-4 border-t hairline pt-8 text-xs text-foam/50 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-display text-xl text-foam/80">{business.name}</p>
          <p>© {new Date().getFullYear()} {business.name}. Live fish — availability changes daily.</p>
        </footer>
      </div>
    </section>
  );
}
