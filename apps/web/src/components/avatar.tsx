"use client";

import { UserRound } from "lucide-react";
import { useState, useSyncExternalStore } from "react";

let version = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Depois de trocar ou remover a foto, todos os lugares que a mostram pedem de novo. */
export function photoChanged() {
  version = Date.now();
  for (const listener of listeners) listener();
}

/**
 * A foto da própria pessoa. A página não leva dados: a imagem é pedida à parte, com a sessão.
 * Sem foto (ou sem rede), fica o ícone.
 */
export function Avatar({ className = "size-11", userId }: { className?: string; userId?: string }) {
  const current = useSyncExternalStore(subscribe, () => version, () => 0);
  const query = [userId ? `user=${userId}` : "", current ? `v=${current}` : ""].filter(Boolean).join("&");
  const src = `/api/profile/photo${query ? `?${query}` : ""}`;
  const [failed, setFailed] = useState<string>();
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ink bg-aura text-on-aura ${className}`}
    >
      <UserRound aria-hidden className="size-1/2" strokeWidth={1.75} />
      {failed !== src && (
        // eslint-disable-next-line @next/next/no-img-element -- a foto é privada e não passa pelo otimizador
        <img
          key={src}
          src={src}
          alt=""
          data-photo
          className="absolute inset-0 size-full object-cover"
          onError={() => setFailed(src)}
          // O erro pode acontecer antes de o React assumir a página.
          ref={(img) => {
            if (img?.complete && img.naturalWidth === 0) setFailed(src);
          }}
        />
      )}
    </span>
  );
}
