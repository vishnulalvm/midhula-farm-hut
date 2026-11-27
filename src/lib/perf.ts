/* Small shared helpers that keep the WebGL layers light on phones. */

/** Phones and tablets: touch-first, or a narrow viewport. Desktop rendering is never changed by this. */
export const isMobile = () =>
  typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 820);

/**
 * A frame counter shared by every render loop on the page. All requestAnimationFrame
 * callbacks of one frame receive the same timestamp, so loops that call this agree on
 * the frame number and can take turns (tank on even frames, shop cards on odd ones)
 * instead of both drawing in the same 16 ms.
 */
let stamp = -1, index = 0;
export const frameIndex = (now: number) => {
  if (now !== stamp) { stamp = now; index++; }
  return index;
};
