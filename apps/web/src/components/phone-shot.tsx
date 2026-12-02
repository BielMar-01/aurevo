import Image from "next/image";
import type { Shot } from "@/lib/marketing";

/** Uma captura de tela dentro de uma moldura de celular simples. */
export function PhoneShot({ shot, priority = false }: { shot: Shot; priority?: boolean }) {
  return (
    <figure className="mx-auto w-full max-w-[17.5rem] overflow-hidden rounded-[1.75rem] border-[6px] border-brand-deep bg-surface-200 shadow-md">
      <Image
        src={shot.src}
        alt={shot.alt}
        width={shot.width}
        height={shot.height}
        sizes="(min-width: 640px) 280px, 70vw"
        priority={priority}
        className="block h-auto w-full"
      />
    </figure>
  );
}
