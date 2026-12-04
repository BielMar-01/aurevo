/** Quanto o dedo precisa andar para valer como deslize, e o quanto ele pode subir ou descer. */
export const SWIPE_MIN = 72;
export const SWIPE_MAX_DRIFT = 40;

/** "right", "left" ou nada: o que um gesto de (dx, dy) pixels significa. */
export function swipeOf(dx: number, dy: number): "right" | "left" | null {
  if (Math.abs(dy) > SWIPE_MAX_DRIFT || Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 2) return null;
  return dx > 0 ? "right" : "left";
}
