'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import type { WaterPanelHandle } from '@/effects/waterPanel';

/**
 * A floating panel whose body is water.
 *
 * Put the panel's content (an element with the `.panel` class) inside as
 * `children`, and pass `open` while it is showing. The water is drawn on a
 * small canvas under the content (src/effects/waterPanel.ts); the content
 * itself stays ordinary, crisp DOM.
 *
 * The effect is created the first time the panel opens and only runs while it
 * is open. Without WebGL, or with reduced motion, nothing is mounted and the
 * content keeps its normal CSS `.panel` look.
 */
export default function WaterPanel({ open, children }: { open: boolean; children: ReactNode }) {
  const host = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const fx = useRef<WaterPanelHandle | null>(null);
  const wanted = useRef(open);
  const loading = useRef(false);
  const alive = useRef(true);
  wanted.current = open;

  useEffect(() => {
    if (fx.current) { fx.current.setOpen(open); return; }
    if (!open || loading.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    loading.current = true;
    import('@/effects/waterPanel')
      .then((m) => {
        if (!alive.current || !host.current || !canvas.current) return;
        fx.current = m.createWaterPanel(host.current, canvas.current);
        fx.current.setOpen(wanted.current);
      })
      .catch((err) => console.warn('[water panel] unavailable, using the plain panel.', err));
  }, [open]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; loading.current = false; fx.current?.dispose(); fx.current = null; };
  }, []);

  return (
    <div ref={host} className="water-panel">
      <div className="water-back" aria-hidden="true" />
      <canvas ref={canvas} className="water-canvas" aria-hidden="true" />
      {children}
    </div>
  );
}
