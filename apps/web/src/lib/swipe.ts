import { SWIPE_MAX_DRIFT, swipeOf } from "@aurevo/core";
import { useRef, useState } from "react";

/**
 * Deslizar a linha com o dedo (só toque): para a direita, e para a esquerda. A rolagem vertical segue
 * normal (`touch-action: pan-y`) e o botão da linha continua sendo o jeito principal de marcar.
 */
export function useSwipe(onSwipe: (direction: "right" | "left") => void) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const [offset, setOffset] = useState(0);
  return {
    offset,
    props: {
      style: { touchAction: "pan-y" as const, transform: offset ? `translateX(${offset}px)` : undefined, transition: offset ? undefined : "transform 150ms" },
      onPointerDown(event: React.PointerEvent) {
        if (event.pointerType !== "touch") return;
        start.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
      },
      onPointerMove(event: React.PointerEvent) {
        const s = start.current;
        if (!s || s.id !== event.pointerId) return;
        const dx = event.clientX - s.x;
        const dy = event.clientY - s.y;
        setOffset(Math.abs(dy) > SWIPE_MAX_DRIFT ? 0 : Math.max(-96, Math.min(96, dx / 2)));
      },
      onPointerUp(event: React.PointerEvent) {
        const s = start.current;
        start.current = null;
        setOffset(0);
        if (!s || s.id !== event.pointerId) return;
        const direction = swipeOf(event.clientX - s.x, event.clientY - s.y);
        if (direction) onSwipe(direction);
      },
      onPointerCancel() {
        start.current = null;
        setOffset(0);
      },
    },
  };
}
