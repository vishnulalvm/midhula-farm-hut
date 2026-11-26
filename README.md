# Midhula Farm Hut — immersive aquarium & fish store

A scroll-driven 3D aquarium that doubles as an ornamental fish catalogue with WhatsApp ordering.

**Stack:** Next.js (App Router) · React · TypeScript · Tailwind CSS v4 · Three.js with custom GLSL shaders.
No animation library, no React Three Fiber, no UI kit: one scroll-to-camera mapping and a handful of CSS transitions cover everything.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm run build          # production build
npm run preview:static # framework-free copy in ./preview (index.html + app.js + app.css)
```

## Before going live — fill in the real details

Nothing about the business is invented. Until you fill these in, the site shows "To be confirmed" / "Price on request".

| What | Where |
| --- | --- |
| WhatsApp number, phone, location, hours, email | `src/lib/business.ts` |
| Fish, prices, stock, sizes, photos | `src/lib/catalogue.ts` |
| About copy (draft — please check it is true for you) | `src/components/AboutContact.tsx` |

- `whatsappNumber` must be digits only in international format, e.g. `919876543210`. Until it is set, WhatsApp buttons open WhatsApp's own contact picker with the message pre-filled.
- The ten catalogue entries are **sample listings** (`sample: true`) built from the example categories. Replace them with what you actually sell.
- `price: null` shows "Price on request". `stock.status: 'unknown'` shows "Ask for availability".
- Put real photographs in `public/` and list them in a product's `photos: ['/fish/betta-1.jpg']`. The first photo replaces the rendered portrait everywhere. The three dashed frames in About are waiting for your farm photos.
- Care and water figures are general species guidance.

## How it is organised

```
src/
  app/                  Next.js shell (layout, page, global styles + design tokens)
  aquarium/             The 3D tank — framework-agnostic TypeScript
    engine.ts           renderer, scroll camera path, fish behaviour, picking
    fish.ts             species body plans, fin shapes, colour variants, fish shaders
    world.ts            water, light shafts, caustics, sand, stone, driftwood, plants, bubbles
    liquidTitle.ts      the hero title re-drawn inside the water (pointer/scroll-driven distortion)
    glsl.ts             shared shader chunks (noise, caustics, fog)
  effects/
    fluidCards.ts       shared renderer for the underwater fish cards (one canvas for every card)
    waterPanel.ts       water body for the floating fish info panel (small canvas under its text)
  components/           Experience (page), Scenes 01–03, Shop + sheets, About/Contact,
                        UnderwaterFishCard (+ UnderwaterGrid), FishPicture, LiquidTitle, WaterPanel
  lib/
    business.ts         contact details (single source of truth)
    catalogue.ts        Product type + data + helpers  ← backend/admin seam
    enquiry.tsx         enquiry basket (context + localStorage) and WhatsApp message builders
```

### Adding a backend or admin later

Every component reads fish through `getProducts()` / `getProduct()` and the `Product` type in `src/lib/catalogue.ts`. Swap the static array for a database or CMS call there and nothing else changes. The enquiry basket already produces a structured list (`{ id, qty }[]`) that can be posted to an API route instead of, or as well as, WhatsApp.

### Adding a new kind of fish to the tank

1. Add a colour variant to `VARIANTS` in `src/aquarium/fish.ts` (pick an existing species body, set colours).
2. Add a product in `catalogue.ts` whose `visual` is that variant key.
3. `spawn('your-variant', arena, 1)` in `engine.ts` to put it in the tank. Its shop portrait is rendered automatically.

## Performance notes

- Phones and low-core devices get a lighter scene (fewer plants, fish and particles, no MSAA).
- Resolution steps down automatically if frames run long.
- Behind the shop the tank renders at half rate; it pauses when the tab is hidden.
- `prefers-reduced-motion` removes camera sway, reveal animations, the fluid card effect and the liquid title (the plain heading shows instead).
- The liquid title is drawn by the tank's own renderer (no extra canvas or loop). Wrap any heading in `<LiquidTitle>` to use it; the real text stays in the DOM. Depth, strength and timing are the constants and shader at the top of `src/aquarium/liquidTitle.ts`.
- The fish cards share one small WebGL canvas (`<UnderwaterGrid>`), drawn only while the shop is on screen; cards never create their own context. Use `<UnderwaterFishCard>` inside it. Strength of the refraction, caustics, tilt and waterline is set in the shader at the top of `src/effects/fluidCards.ts`. Product text is ordinary DOM above the canvas.
- If WebGL is unavailable the page falls back to a static water gradient and the shop still works.

## Going further toward photorealism

The tank is fully procedural, which keeps it light and original but stylised. Two upgrades once you have assets:

- **Real footage:** a short looping video of your own tanks behind the hero, with the 3D fish swimming over it.
- **Real fish:** photographs in the catalogue (supported today via `photos`), or textured 3D models loaded into `fish.ts`.
