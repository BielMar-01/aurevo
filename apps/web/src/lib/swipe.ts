import { SWIPE_MAX_DRIFT, SWIPE_MIN, swipeOf } from "@aurevo/core";
import { useRef, useState } from "react";

type Direction = "right" | "left";

/**
 * Deslizar a linha com o dedo (só toque). A rolagem vertical segue normal (`touch-action: pan-y`) e o
 * botão da linha continua sendo o jeito principal de marcar. `allowed` diz para que lado o gesto vale:
 * o outro lado resiste (move pouco) e não mostra nada. `progress` vai de 0 a 1 e chega a 1 no ponto em
 * que soltar vale; nesse ponto o aparelho dá uma vibração curta, uma vez por gesto.
 */
export function useSwipe(
  onSwipe: (direction: Direction) => void,
  allowed: { right: boolean; left: boolean } = { right: true, left: true },
) {
  const start = useRef<{ x: number; y: number; id: number; armed: boolean } | null>(null);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);

  const direction: Direction | null = dx > 0 ? "right" : dx < 0 ? "left" : null;
  const valid = direction !== null && allowed[direction];
  const progress = valid ? Math.min(1, Math.abs(dx) / SWIPE_MIN) : 0;
  const offset = valid ? Math.max(-132, Math.min(132, dx * 0.7)) : Math.max(-14, Math.min(14, dx * 0.1));

  function reset() {
    start.current = null;
    setDx(0);
    setDragging(false);
  }

  return {
    offset,
    progress,
    direction: valid ? direction : null,
    dragging,
    props: {
      style: {
        touchAction: "pan-y" as const,
        transform: offset ? `translateX(${offset}px)` : undefined,
        // Solto, volta com uma leve mola; com o dedo, acompanha sem atraso.
        transition: dragging ? "none" : "transform 260ms cubic-bezier(0.2, 1.2, 0.4, 1)",
      },
      onPointerDown(event: React.PointerEvent) {
        if (event.pointerType !== "touch") return;
        start.current = { x: event.clientX, y: event.clientY, id: event.pointerId, armed: false };
      },
      onPointerMove(event: React.PointerEvent) {
        const s = start.current;
        if (!s || s.id !== event.pointerId) return;
        const x = event.clientX - s.x;
        const y = event.clientY - s.y;
        if (Math.abs(y) > SWIPE_MAX_DRIFT) return reset();
        if (Math.abs(x) > 6) setDragging(true);
        const ok = x !== 0 && allowed[x > 0 ? "right" : "left"];
        const armed = ok && Math.abs(x) >= SWIPE_MIN;
        if (armed && !s.armed) navigator.vibrate?.(12);
        s.armed = armed;
        setDx(x);
      },
      onPointerUp(event: React.PointerEvent) {
        const s = start.current;
        reset();
        if (!s || s.id !== event.pointerId) return;
        const dir = swipeOf(event.clientX - s.x, event.clientY - s.y);
        if (dir && allowed[dir]) onSwipe(dir);
      },
      onPointerCancel: reset,
    },
  };
}
