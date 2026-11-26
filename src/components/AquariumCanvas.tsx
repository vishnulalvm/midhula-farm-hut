'use client';

import { useEffect, useRef, type MutableRefObject } from 'react';
import type { AquariumHandle, AquariumOptions } from '@/aquarium/engine';

interface Props extends AquariumOptions {
  handle: MutableRefObject<AquariumHandle | null>;
  onFail?: () => void;
}

/** Mounts the WebGL aquarium behind the page. The engine is loaded lazily so it never blocks first paint. */
export default function AquariumCanvas({ handle, onReady, onSelect, onAnchor, onFail }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const cb = useRef({ onReady, onSelect, onAnchor, onFail });
  cb.current = { onReady, onSelect, onAnchor, onFail };

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let dead = false;
    let h: AquariumHandle | null = null;
    import('@/aquarium/engine')
      .then((m) => {
        if (dead) return;
        h = m.createAquarium(canvas, {
          onReady: (p) => cb.current.onReady?.(p),
          onSelect: (id) => cb.current.onSelect?.(id),
          onAnchor: (x, y, r, v) => cb.current.onAnchor?.(x, y, r, v),
        });
        handle.current = h;
        // any heading marked data-liquid-title is re-drawn inside the water
        h.attachTitle(document.querySelector<HTMLElement>('[data-liquid-title]'));
      })
      .catch((err) => {
        console.warn('[aquarium] WebGL unavailable, using the static backdrop.', err);
        cb.current.onFail?.();
      });
    return () => { dead = true; h?.dispose(); handle.current = null; };
  }, [handle]);

  return (
    <>
      <canvas ref={ref} className="tank" aria-hidden="true" />
      <div className="glass-sheen" aria-hidden="true" />
    </>
  );
}
