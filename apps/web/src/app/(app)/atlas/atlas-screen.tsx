"use client";

import { ARTS, HABIT_ARTS, SHOPPING_ARTS, type ArtKey } from "@aurevo/core";
import { Star } from "lucide-react";
import { useRef, useState } from "react";
import { useBrowser } from "@/components/journal-editor";
import { Art } from "@/components/art";
import { Modal } from "@/components/modal";
import { Gallery, Tabs, Tile } from "@/components/ui";

type Group = "all" | "market" | "habits" | "favorites";
const KEY = "aurevo-atlas-favorites";
const norm = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ALL = Object.keys(ARTS) as ArtKey[];

function readFavorites(): ArtKey[] {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(stored) ? stored.filter((key): key is ArtKey => typeof key === "string" && key in ARTS) : [];
  } catch {
    return [];
  }
}

/** Baixa o desenho como arquivo SVG, a partir do que está na tela. */
function download(svg: SVGElement | null, name: string) {
  if (!svg) return;
  const clone = svg.cloneNode(true) as SVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", "512");
  clone.setAttribute("height", "512");
  const url = URL.createObjectURL(new Blob([clone.outerHTML], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.svg`;
  link.click();
  URL.revokeObjectURL(url);
}

function Detail({ art, favorite, onToggle }: { art: ArtKey; favorite: boolean; onToggle: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div className="flex flex-col items-center gap-3">
      <div ref={box} className="w-full max-w-64">
        <Art name={art} className="size-full" />
      </div>
      <p className="font-display text-xl">{ARTS[art]}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" aria-pressed={favorite} onClick={onToggle} className="button-ghost">
          <Star aria-hidden className={`size-5 ${favorite ? "fill-current" : ""}`} />
          {favorite ? "Nos favoritos" : "Guardar nos favoritos"}
        </button>
        <button type="button" onClick={() => download(box.current?.querySelector("svg") ?? null, art)} className="button-primary">
          Baixar SVG
        </button>
      </div>
    </div>
  );
}

function ArtTile({ art, favorite, onToggle }: { art: ArtKey; favorite: boolean; onToggle: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tile as="button" type="button" art={art} label={ARTS[art]} aria-haspopup="dialog" onClick={() => setOpen(true)} />
      {open && (
        <Modal title={ARTS[art]} onClose={() => setOpen(false)}>
          <Detail art={art} favorite={favorite} onToggle={onToggle} />
        </Modal>
      )}
    </>
  );
}

/** A galeria de todas as ilustrações do app, com busca, grupos e favoritos (guardados neste aparelho). */
export function AtlasScreen() {
  const browser = useBrowser();
  return <Atlas key={String(browser)} saved={browser ? readFavorites() : []} />;
}

function Atlas({ saved }: { saved: ArtKey[] }) {
  const [group, setGroup] = useState<Group>("all");
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<ArtKey[]>(saved);

  const toggle = (art: ArtKey) =>
    setFavorites((current) => {
      const next = current.includes(art) ? current.filter((key) => key !== art) : [...current, art];
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // Sem armazenamento, o favorito vale só até sair da tela.
      }
      return next;
    });

  const pool = group === "market" ? SHOPPING_ARTS : group === "habits" ? HABIT_ARTS : group === "favorites" ? favorites : ALL;
  const needle = norm(query.trim());
  const shown = pool.filter((art) => !needle || norm(ARTS[art]).includes(needle) || art.includes(needle));

  return (
    <div className="flex flex-col gap-4">
      <Tabs
        label="Grupo de ilustrações"
        value={group}
        onChange={setGroup}
        options={[
          { value: "all", label: "Todos" },
          { value: "market", label: "Mercado" },
          { value: "habits", label: "Hábitos e tarefas" },
          { value: "favorites", label: "Favoritos" },
        ]}
      />
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          aria-label="Pesquisar ilustração"
          placeholder="Pesquisar maçã, jiu-jítsu, água…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="field min-w-0 flex-1 basis-60"
        />
        <p role="status" className="text-[0.8125rem] text-ink-muted">
          {shown.length} {shown.length === 1 ? "desenho" : "desenhos"}
        </p>
      </div>
      {shown.length === 0 ? (
        <p className="text-ink-muted">
          {group === "favorites" && !needle ? "Nenhum favorito ainda. Abra um desenho e guarde." : "Nenhum desenho com esse nome."}
        </p>
      ) : (
        <Gallery>
          {shown.map((art) => (
            <ArtTile key={art} art={art} favorite={favorites.includes(art)} onToggle={() => toggle(art)} />
          ))}
        </Gallery>
      )}
    </div>
  );
}
