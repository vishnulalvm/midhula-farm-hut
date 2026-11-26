import type { ReactNode } from 'react';

/**
 * A heading that the aquarium re-draws inside the water.
 *
 * It renders an ordinary, fully accessible heading. When the WebGL tank is
 * running it picks this element up (via `data-liquid-title`), draws the same
 * text in the same font at a real depth in the scene, and hides the DOM paint.
 * Without WebGL, or with reduced motion, this plain heading is what you see.
 * One liquid title is supported per page.
 */
export default function LiquidTitle({ children, className = '', as: Tag = 'h1' }: { children: ReactNode; className?: string; as?: 'h1' | 'h2' }) {
  return (
    <Tag className={className} data-liquid-title="">
      {children}
    </Tag>
  );
}
