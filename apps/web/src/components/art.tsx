import type { ArtKey } from "@aurevo/core";

/*
 * As ilustrações da galeria, desenhadas para o visual Caderno. São como figurinhas: têm o
 * próprio fundo e as mesmas cores nos dois temas.
 */
const INK = "#1b2430";
const BLUE = "#2747a8";
const YELLOW = "#f2d45c";
const PAPER = "#fffdf7";
const CLAY = "#c8603f";
const GREEN = "#3f6b35";
const TEAL = "#1f6a6e";

/** Fundos claros, um por família de assunto. */
const SKY = "#e4e9f6";
const SAND = "#f6ecd0";
const MINT = "#ddece9";
const LEAF = "#e7eedc";
const ROSE = "#f7e1ea";

const line = { fill: "none", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const shape = { stroke: INK, strokeWidth: 2, strokeLinejoin: "round" } as const;

const DRAWINGS: Record<ArtKey, { ground: string; draw: React.ReactNode }> = {
  book: {
    ground: SKY,
    draw: (
      <>
        <path d="M10 19c9-4 17-3 22 2v29c-5-5-13-6-22-2z" fill={PAPER} {...shape} />
        <path d="M54 19c-9-4-17-3-22 2v29c5-5 13-6 22-2z" fill={PAPER} {...shape} />
        <path d="M16 27h10M16 33h10M38 33h10" stroke={BLUE} {...line} strokeWidth={2} />
        <path d="M43 15v17l4-4 4 4V16" fill={YELLOW} {...shape} />
      </>
    ),
  },
  water: {
    ground: MINT,
    draw: (
      <>
        <path d="M32 9c9 13 16 21 16 30a16 16 0 0 1-32 0c0-9 7-17 16-30z" fill={PAPER} {...shape} />
        <path d="M18 40c4-4 9 2 14-1s10-3 14-1a14 14 0 0 1-28 2z" fill={TEAL} />
        <path d="M24 34c0-4 2-7 4-10" stroke={TEAL} {...line} />
      </>
    ),
  },
  walk: {
    ground: LEAF,
    draw: (
      <>
        <circle cx="39" cy="14" r="6" fill={YELLOW} {...shape} />
        <path d="M36 23l-7 14 10 8v13M29 37l-11 4M37 25l12 9M31 38l-5 20" stroke={GREEN} {...line} strokeWidth={4} />
      </>
    ),
  },
  gym: {
    ground: SAND,
    draw: (
      <>
        <path d="M20 32h24" stroke={INK} {...line} strokeWidth={5} />
        <rect x="8" y="20" width="8" height="24" rx="3" fill={BLUE} {...shape} />
        <rect x="16" y="15" width="9" height="34" rx="3" fill={YELLOW} {...shape} />
        <rect x="39" y="15" width="9" height="34" rx="3" fill={YELLOW} {...shape} />
        <rect x="48" y="20" width="8" height="24" rx="3" fill={BLUE} {...shape} />
      </>
    ),
  },
  bike: {
    ground: SKY,
    draw: (
      <>
        <circle cx="17" cy="43" r="11" fill={PAPER} {...shape} />
        <circle cx="47" cy="43" r="11" fill={PAPER} {...shape} />
        <path d="M17 43l10-17h15l5 17M27 26l7 17h-17M34 43l8-17M23 21h9M39 20h6l-3 6" stroke={BLUE} {...line} />
        <circle cx="34" cy="43" r="3" fill={YELLOW} {...shape} />
      </>
    ),
  },
  meditate: {
    ground: ROSE,
    draw: (
      <>
        <circle cx="32" cy="17" r="7" fill={YELLOW} {...shape} />
        <path d="M32 27c-9 0-9 10-9 16h18c0-6 0-16-9-16z" fill={BLUE} {...shape} />
        <path d="M10 50c8-8 16-7 22-2 6-5 14-6 22 2-8 6-36 6-44 0z" fill={PAPER} {...shape} />
        <path d="M23 32l-9 10M41 32l9 10" stroke={INK} {...line} />
      </>
    ),
  },
  sleep: {
    ground: "#26325a",
    draw: (
      <>
        <path d="M38 11a22 22 0 1 0 17 33A18 18 0 0 1 38 11z" fill={YELLOW} {...shape} />
        <path d="M42 16h9l-9 9h9M50 31h6l-6 6h6" stroke={PAPER} {...line} strokeWidth={2.5} />
        <circle cx="14" cy="16" r="2" fill={PAPER} />
        <circle cx="12" cy="49" r="1.5" fill={PAPER} />
      </>
    ),
  },
  food: {
    ground: LEAF,
    draw: (
      <>
        <path d="M32 21c-6-6-20-4-20 12 0 13 9 24 15 22 3-1 7-1 10 0 6 2 15-9 15-22 0-16-14-18-20-12z" fill={CLAY} {...shape} />
        <path d="M32 21c0-6 2-9 5-12" stroke={INK} {...line} />
        <path d="M37 13c5-5 11-3 12-2-2 5-7 7-12 2z" fill={GREEN} {...shape} />
        <path d="M20 32c0-4 2-6 5-6" stroke={PAPER} {...line} />
      </>
    ),
  },
  study: {
    ground: SAND,
    draw: (
      <>
        <path d="M6 24l26-12 26 12-26 12z" fill={INK} {...shape} />
        <path d="M17 31v13c8 7 22 7 30 0V31L32 38z" fill={BLUE} {...shape} />
        <path d="M54 26v17" stroke={INK} {...line} strokeWidth={2} />
        <path d="M54 41l-4 11h8z" fill={YELLOW} {...shape} />
      </>
    ),
  },
  language: {
    ground: SKY,
    draw: (
      <>
        <path d="M8 13h31v22H21l-8 8v-8H8z" fill={PAPER} {...shape} />
        <path d="M28 29h28v21h-5v8l-8-8H28z" fill={YELLOW} {...shape} />
        <path d="M16 29l7-11 7 11M19 25h8" stroke={BLUE} {...line} strokeWidth={2.5} />
        <path d="M36 37h13M42 34v3M46 37c-2 6-6 8-10 9M39 40c2 3 5 5 9 6" stroke={INK} {...line} strokeWidth={2} />
      </>
    ),
  },
  music: {
    ground: ROSE,
    draw: (
      <>
        <path d="M24 46V17l27-6v29" stroke={INK} {...line} />
        <path d="M24 24l27-6" stroke={INK} {...line} strokeWidth={5} />
        <ellipse cx="17" cy="47" rx="8" ry="6" fill={BLUE} {...shape} />
        <ellipse cx="44" cy="41" rx="8" ry="6" fill={YELLOW} {...shape} />
      </>
    ),
  },
  write: {
    ground: SAND,
    draw: (
      <>
        <rect x="12" y="10" width="34" height="44" rx="2" fill={PAPER} {...shape} />
        <path d="M18 21h22M18 29h22M18 37h14" stroke={BLUE} {...line} strokeWidth={2} />
        <path d="M52 20l6 6-21 21-9 3 3-9z" fill={YELLOW} {...shape} />
        <path d="M31 41l6 6" stroke={INK} {...line} strokeWidth={2} />
      </>
    ),
  },
  health: {
    ground: MINT,
    draw: (
      <>
        <g transform="rotate(-38 32 32)">
          <rect x="9" y="22" width="46" height="20" rx="10" fill={PAPER} {...shape} />
          <path d="M32 22h13a10 10 0 0 1 0 20H32z" fill={CLAY} {...shape} />
          <path d="M16 28h9" stroke={TEAL} {...line} />
        </g>
        <path d="M47 11v12M41 17h12" stroke={TEAL} {...line} strokeWidth={4} />
      </>
    ),
  },
  home: {
    ground: SKY,
    draw: (
      <>
        <path d="M10 31L32 12l22 19v23H10z" fill={PAPER} {...shape} />
        <path d="M6 32L32 9l26 23" stroke={CLAY} {...line} strokeWidth={5} />
        <rect x="26" y="37" width="12" height="17" fill={YELLOW} {...shape} />
        <rect x="15" y="34" width="8" height="8" fill={BLUE} {...shape} />
        <rect x="41" y="34" width="8" height="8" fill={BLUE} {...shape} />
      </>
    ),
  },
  plant: {
    ground: SAND,
    draw: (
      <>
        <path d="M32 40V22" stroke={GREEN} {...line} />
        <path d="M32 30c-2-11-12-14-19-12 1 10 10 15 19 12z" fill={GREEN} {...shape} />
        <path d="M32 24c1-11 11-16 19-14 0 11-9 17-19 14z" fill="#6a9a4f" {...shape} />
        <path d="M17 40h30l-5 17H22z" fill={CLAY} {...shape} />
        <rect x="15" y="37" width="34" height="7" rx="2" fill={CLAY} {...shape} />
      </>
    ),
  },
  pet: {
    ground: ROSE,
    draw: (
      <>
        <path d="M32 33c-10 0-18 12-14 19 3 5 9 1 14 1s11 4 14-1c4-7-4-19-14-19z" fill={BLUE} {...shape} />
        <ellipse cx="14" cy="29" rx="5" ry="7" fill={YELLOW} {...shape} />
        <ellipse cx="25" cy="17" rx="5" ry="7" fill={YELLOW} {...shape} />
        <ellipse cx="39" cy="17" rx="5" ry="7" fill={YELLOW} {...shape} />
        <ellipse cx="50" cy="29" rx="5" ry="7" fill={YELLOW} {...shape} />
      </>
    ),
  },
  money: {
    ground: LEAF,
    draw: (
      <>
        <path d="M14 26h36c3 8 4 28-7 30H21c-11-2-10-22-7-30z" fill={PAPER} {...shape} />
        <rect x="17" y="19" width="30" height="8" rx="3" fill={BLUE} {...shape} />
        <circle cx="32" cy="11" r="6" fill={YELLOW} {...shape} />
        <circle cx="26" cy="46" r="7" fill={YELLOW} {...shape} />
        <circle cx="39" cy="40" r="7" fill={YELLOW} {...shape} />
      </>
    ),
  },
  market: {
    ground: SAND,
    draw: (
      <>
        <path d="M22 27c0-20 20-20 20 0" stroke={INK} {...line} />
        <circle cx="24" cy="24" r="8" fill={GREEN} {...shape} />
        <path d="M34 28l8-18c5 2 8 5 7 8l-7 12z" fill={YELLOW} {...shape} />
        <path d="M8 27h48l-6 29H14z" fill={CLAY} {...shape} />
        <path d="M23 36v11M32 36v11M41 36v11" stroke={PAPER} {...line} />
      </>
    ),
  },
  heart: {
    ground: ROSE,
    draw: (
      <>
        <path d="M32 54C17 44 9 35 9 25c0-7 5-13 12-13 5 0 9 3 11 7 2-4 6-7 11-7 7 0 12 6 12 13 0 10-8 19-23 29z" fill={CLAY} {...shape} />
        <path d="M17 24c0-4 3-6 6-6" stroke={PAPER} {...line} />
      </>
    ),
  },
  faith: {
    ground: "#26325a",
    draw: (
      <>
        <rect x="24" y="31" width="16" height="25" rx="2" fill={PAPER} {...shape} />
        <path d="M32 31v-5" stroke={PAPER} {...line} strokeWidth={2} />
        <path d="M32 7c6 7 8 11 5 16-3 4-8 4-10 0-3-5-1-9 5-16z" fill={YELLOW} {...shape} />
        <path d="M16 56h32" stroke={YELLOW} {...line} />
        <circle cx="13" cy="20" r="1.5" fill={PAPER} />
        <circle cx="51" cy="15" r="2" fill={PAPER} />
      </>
    ),
  },
};

/** Sem assunto conhecido: uma folha marcada com marca-texto. */
const PLAIN = {
  ground: SAND,
  draw: (
    <>
      <rect x="15" y="12" width="34" height="42" rx="2" fill={PAPER} {...shape} />
      <path d="M21 24h22M21 42h14" stroke={BLUE} {...line} strokeWidth={2} />
      <path d="M21 33h22" stroke={YELLOW} {...line} strokeWidth={7} />
    </>
  ),
};

export function Art({ name, className = "size-16" }: { name: ArtKey | null; className?: string }) {
  const { ground, draw } = (name && DRAWINGS[name]) || PLAIN;
  return (
    <svg
      aria-hidden
      viewBox="0 0 64 64"
      data-art={name ?? "plain"}
      className={`shrink-0 rounded-md ${className}`}
    >
      <rect width="64" height="64" fill={ground} />
      {draw}
    </svg>
  );
}
