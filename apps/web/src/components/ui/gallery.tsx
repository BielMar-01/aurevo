import type { ComponentProps, ElementType, ReactNode } from "react";
import { Art } from "../art";
import type { ArtKey } from "@aurevo/core";

/** Grade de ilustrações: 3 por linha no celular, e quantas couberem de 115px em telas maiores. */
export function Gallery({ className = "", ...props }: ComponentProps<"div">) {
  return (
    <div
      className={`grid grid-cols-3 gap-2 sheet:grid-cols-[repeat(auto-fill,minmax(115px,1fr))] sheet:gap-3${className ? ` ${className}` : ""}`}
      {...props}
    />
  );
}

type TileProps<T extends ElementType> = { as?: T; art: ArtKey | null; label: ReactNode } & Omit<
  ComponentProps<T>,
  "as" | "art" | "label"
>;

/** Um item da galeria: ilustração grande e nome. Vira botão ou link com `as`. */
export function Tile<T extends ElementType = "div">({ as, art, label, className = "", ...props }: TileProps<T>) {
  const Tag: ElementType = as ?? "div";
  return (
    <Tag
      className={`card grid min-h-11 content-start justify-items-center gap-1 !p-2 text-center text-[0.8125rem] sheet:!p-3${className ? ` ${className}` : ""}`}
      {...props}
    >
      <Art name={art} className="size-16 sheet:size-20" />
      <span>{label}</span>
    </Tag>
  );
}
