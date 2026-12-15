import type { ArtKey } from "@aurevo/core";
import { JOURNAL_DRAWINGS } from "./art-journal";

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

/** As ilustrações originais, em viewBox 64. As do Journal 2.0 ficam em art-journal.ts (viewBox 100). */
const DRAWINGS: Partial<Record<ArtKey, { ground: string; draw: React.ReactNode }>> = {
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
  fruit: {
    ground: LEAF,
    draw: (
      <>
        <path d="M32 23c-8-6-21-1-20 13 1 12 9 21 15 19 3-1 7-1 10 0 6 2 14-7 15-19 1-14-12-19-20-13z" fill={CLAY} {...shape} />
        <path d="M32 23c-1-6 0-10 3-13" stroke={INK} {...line} />
        <path d="M35 15c5-7 13-7 15-5-3 7-10 9-15 5z" fill={GREEN} {...shape} />
        <path d="M19 33c0-4 3-7 6-7" stroke={PAPER} {...line} />
      </>
    ),
  },
  vegetable: {
    ground: SAND,
    draw: (
      <>
        <path d="M37 23c7 3 9 9 6 13L14 56c-3 1-5-1-4-4l17-30c3-4 8-3 10 1z" fill="#e0782f" {...shape} />
        <path d="M27 33l5 4M21 43l5 3" stroke={INK} {...line} strokeWidth={2} />
        <path d="M39 23c-3-8 0-14 4-16 3 5 2 11-1 15 4-7 10-9 14-7-1 6-8 10-14 10z" fill={GREEN} {...shape} />
      </>
    ),
  },
  bread: {
    ground: SAND,
    draw: (
      <>
        <path d="M13 29c-8-2-8-16 5-17h28c13 1 13 15 5 17v23a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3z" fill="#d99a4e" {...shape} />
        <path d="M19 29v20h26V29" fill={PAPER} stroke="none" />
        <path d="M25 36l6-6M31 43l10-10" stroke={YELLOW} {...line} />
      </>
    ),
  },
  dairy: {
    ground: SKY,
    draw: (
      <>
        <path d="M20 23l7-12h10l7 12v33H20z" fill={PAPER} {...shape} />
        <path d="M20 23h24M27 11v-3h10v3" stroke={INK} {...line} strokeWidth={2} />
        <rect x="20" y="32" width="24" height="15" fill={BLUE} {...shape} />
        <path d="M32 35c3 4 4 5 4 7a4 4 0 0 1-8 0c0-2 1-3 4-7z" fill={PAPER} />
      </>
    ),
  },
  meat: {
    ground: ROSE,
    draw: (
      <>
        <path d="M11 33c0-13 14-22 28-18s17 17 10 27-19 13-28 8S11 42 11 33z" fill={CLAY} {...shape} />
        <path d="M18 33c0-8 10-13 19-11s12 11 7 17-12 8-19 5-7-6-7-11z" fill="#e79a83" />
        <circle cx="37" cy="31" r="6" fill={PAPER} {...shape} />
      </>
    ),
  },
  egg: {
    ground: SKY,
    draw: (
      <>
        <path d="M26 12c8 0 15 14 15 23a15 15 0 0 1-30 0c0-9 7-23 15-23z" fill={PAPER} {...shape} />
        <path d="M43 25c6 0 12 11 12 18a12 12 0 0 1-17 11c5-4 7-10 7-16 0-4-1-9-2-13z" fill={YELLOW} {...shape} />
        <path d="M18 34c0-5 2-9 5-12" stroke={SAND} {...line} />
      </>
    ),
  },
  grain: {
    ground: SAND,
    draw: (
      <>
        <path d="M22 18h20l-3 7c9 6 13 15 11 24-1 5-5 7-10 7H24c-5 0-9-2-10-7-2-9 2-18 11-24z" fill={PAPER} {...shape} />
        <path d="M25 25h14" stroke={CLAY} {...line} />
        <ellipse cx="27" cy="40" rx="3" ry="6" transform="rotate(-25 27 40)" fill={YELLOW} {...shape} />
        <ellipse cx="37" cy="40" rx="3" ry="6" transform="rotate(25 37 40)" fill={YELLOW} {...shape} />
        <path d="M32 34v16" stroke={GREEN} {...line} strokeWidth={2} />
      </>
    ),
  },
  drink: {
    ground: MINT,
    draw: (
      <>
        <path d="M17 20h30l-4 36H21z" fill={PAPER} {...shape} />
        <path d="M19 33h26l-3 22H22z" fill="#e8973a" />
        <path d="M34 33l9-24h9" stroke={TEAL} {...line} />
        <circle cx="19" cy="19" r="9" fill={YELLOW} {...shape} />
        <path d="M19 12v14M12 19h14" stroke={PAPER} {...line} strokeWidth={2} />
      </>
    ),
  },
  coffee: {
    ground: SAND,
    draw: (
      <>
        <path d="M12 28h32v14a14 14 0 0 1-14 14h-4a14 14 0 0 1-14-14z" fill={PAPER} {...shape} />
        <path d="M44 31h3a8 8 0 0 1 0 16h-4" stroke={INK} {...line} />
        <path d="M15 34h26" stroke={CLAY} {...line} strokeWidth={6} />
        <path d="M21 20c-4-4 4-6 0-11M32 20c-4-4 4-6 0-11" stroke={BLUE} {...line} />
      </>
    ),
  },
  sweet: {
    ground: ROSE,
    draw: (
      <>
        <path d="M21 32L8 22v20zM43 32l13-10v20z" fill={YELLOW} {...shape} />
        <circle cx="32" cy="32" r="14" fill={CLAY} {...shape} />
        <path d="M23 28c6-2 12 2 18-4M23 40c6 1 12-3 18-1" stroke={PAPER} {...line} />
      </>
    ),
  },
  cleaning: {
    ground: MINT,
    draw: (
      <>
        <path d="M22 30h20l3 26H19z" fill={TEAL} {...shape} />
        <path d="M27 30v-9h11v9M24 21h17l-2-9H27l-3 4h-7" fill={PAPER} {...shape} />
        <rect x="24" y="37" width="16" height="11" rx="2" fill={PAPER} {...shape} />
        <circle cx="12" cy="24" r="3" fill={PAPER} {...shape} />
        <circle cx="9" cy="35" r="2" fill={PAPER} {...shape} />
      </>
    ),
  },
  hygiene: {
    ground: SKY,
    draw: (
      <>
        <rect x="9" y="35" width="46" height="21" rx="10" fill={PAPER} {...shape} />
        <path d="M20 45h24" stroke={BLUE} {...line} />
        <circle cx="24" cy="24" r="9" fill={PAPER} {...shape} />
        <circle cx="39" cy="18" r="7" fill={PAPER} {...shape} />
        <circle cx="45" cy="29" r="4" fill={PAPER} {...shape} />
        <path d="M20 22c1-2 3-3 5-3" stroke={BLUE} {...line} strokeWidth={2} />
      </>
    ),
  },
  tool: {
    ground: "#26325a",
    draw: (
      <>
        <path d="M32 9a17 17 0 0 1 9 31c-2 2-2 4-2 6H25c0-2 0-4-2-6A17 17 0 0 1 32 9z" fill={YELLOW} {...shape} />
        <rect x="25" y="46" width="14" height="10" rx="3" fill={PAPER} {...shape} />
        <path d="M25 51h14" stroke={INK} {...line} strokeWidth={2} />
        <path d="M27 26l5 7 5-7" stroke={CLAY} {...line} />
      </>
    ),
  },
  gift: {
    ground: ROSE,
    draw: (
      <>
        <rect x="14" y="31" width="36" height="25" rx="2" fill={BLUE} {...shape} />
        <rect x="10" y="22" width="44" height="11" rx="2" fill={BLUE} {...shape} />
        <path d="M32 22v34" stroke={YELLOW} {...line} strokeWidth={7} />
        <path d="M32 22c-3-10-15-12-15-5 0 4 7 5 15 5zM32 22c3-10 15-12 15-5 0 4-7 5-15 5z" fill={YELLOW} {...shape} />
      </>
    ),
  },
  fish: {
    ground: MINT,
    draw: (
      <>
        <path d="M10 32c8-12 24-14 34-4l10-8v24l-10-8c-10 10-26 8-34-4z" fill={TEAL} {...shape} />
        <circle cx="21" cy="29" r="2.5" fill={PAPER} />
        <path d="M32 24c3 5 3 11 0 16" stroke={PAPER} {...line} strokeWidth={2} />
      </>
    ),
  },
  frozen: {
    ground: SKY,
    draw: (
      <>
        <path d="M32 9v46M12 20l40 24M12 44l40-24" stroke={BLUE} {...line} strokeWidth={4} />
        <path d="M26 12l6 5 6-5M26 52l6-5 6 5" stroke={BLUE} {...line} strokeWidth={3} />
        <circle cx="32" cy="32" r="5" fill={PAPER} {...shape} />
      </>
    ),
  },
  snack: {
    ground: SAND,
    draw: (
      <>
        <path d="M14 12h36l-4 42H18z" fill={CLAY} {...shape} />
        <path d="M14 12l4 4 4-4 4 4 4-4 4 4 4-4 4 4 4-4 4 4" stroke={INK} {...line} strokeWidth={2} />
        <circle cx="32" cy="32" r="9" fill={YELLOW} {...shape} />
        <path d="M28 32h8" stroke={INK} {...line} strokeWidth={2} />
      </>
    ),
  },
  baby: {
    ground: ROSE,
    draw: (
      <>
        <path d="M27 8h10l2 8H25z" fill={YELLOW} {...shape} />
        <rect x="22" y="16" width="20" height="40" rx="7" fill={PAPER} {...shape} />
        <path d="M22 32h20M22 40h20" stroke={BLUE} {...line} strokeWidth={2} />
        <path d="M30 24h4" stroke={BLUE} {...line} strokeWidth={2} />
      </>
    ),
  },
  clothes: {
    ground: SKY,
    draw: (
      <>
        <path d="M22 10l-14 8 6 12 8-3v27h24V27l8 3 6-12-14-8c-2 5-6 7-10 7s-8-2-10-7z" fill={BLUE} {...shape} />
        <path d="M26 17c2 3 4 4 6 4s4-1 6-4" stroke={PAPER} {...line} strokeWidth={2} />
      </>
    ),
  },
  electronics: {
    ground: "#26325a",
    draw: (
      <>
        <rect x="19" y="8" width="26" height="48" rx="5" fill={PAPER} {...shape} />
        <rect x="23" y="14" width="18" height="30" rx="2" fill={TEAL} />
        <circle cx="32" cy="50" r="2.5" fill={INK} />
        <path d="M27 22h10M27 29h6" stroke={PAPER} {...line} strokeWidth={2} />
      </>
    ),
  },
  office: {
    ground: SAND,
    draw: (
      <>
        <path d="M12 46L44 14l8 8-32 32-11 3z" fill={YELLOW} {...shape} />
        <path d="M44 14l8 8 4-4a4 4 0 0 0-8-8z" fill={CLAY} {...shape} />
        <path d="M9 57l3-11 8 8z" fill={PAPER} {...shape} />
        <path d="M19 38l8 8" stroke={INK} {...line} strokeWidth={2} />
      </>
    ),
  },
  car: {
    ground: LEAF,
    draw: (
      <>
        <path d="M8 40v-8l7-3 6-10h22l8 10 5 2v9z" fill={CLAY} {...shape} />
        <path d="M23 21l-4 8h26l-6-8z" fill={PAPER} {...shape} />
        <circle cx="21" cy="42" r="6" fill={INK} />
        <circle cx="45" cy="42" r="6" fill={INK} />
        <circle cx="21" cy="42" r="2" fill={PAPER} />
        <circle cx="45" cy="42" r="2" fill={PAPER} />
      </>
    ),
  },
  party: {
    ground: ROSE,
    draw: (
      <>
        <path d="M32 50v8" stroke={INK} {...line} strokeWidth={2} />
        <ellipse cx="32" cy="27" rx="15" ry="19" fill={CLAY} {...shape} />
        <path d="M32 46l-3 4h6z" fill={CLAY} {...shape} />
        <path d="M24 17c-3 3-4 6-4 10" stroke={PAPER} {...line} strokeWidth={3} />
        <circle cx="12" cy="14" r="2" fill={YELLOW} />
        <circle cx="53" cy="20" r="2.5" fill={BLUE} />
        <circle cx="50" cy="48" r="2" fill={YELLOW} />
      </>
    ),
  },
  travel: {
    ground: SKY,
    draw: (
      <>
        <path d="M24 18v-5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v5" stroke={INK} {...line} strokeWidth={3} />
        <rect x="10" y="18" width="44" height="34" rx="4" fill={TEAL} {...shape} />
        <path d="M10 32h44" stroke={INK} {...line} strokeWidth={2} />
        <rect x="28" y="29" width="8" height="7" rx="1" fill={YELLOW} {...shape} />
      </>
    ),
  },
  kitchen: {
    ground: SAND,
    draw: (
      <>
        <path d="M12 26h40v18a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10z" fill={BLUE} {...shape} />
        <path d="M12 32H6M52 32h6" stroke={INK} {...line} strokeWidth={4} />
        <rect x="10" y="22" width="44" height="6" rx="3" fill={PAPER} {...shape} />
        <path d="M24 14c-3-3 3-5 0-9M36 14c-3-3 3-5 0-9" stroke={BLUE} {...line} strokeWidth={2} />
      </>
    ),
  },
  beauty: {
    ground: ROSE,
    draw: (
      <>
        <rect x="24" y="30" width="16" height="26" rx="2" fill={INK} {...shape} />
        <rect x="26" y="22" width="12" height="9" fill={YELLOW} {...shape} />
        <path d="M27 22c0-8 3-13 6-14 3 2 4 7 4 14z" fill={CLAY} {...shape} />
        <path d="M24 42h16" stroke={YELLOW} {...line} strokeWidth={2} />
      </>
    ),
  },
  run: {
    ground: LEAF,
    draw: (
      <>
        <circle cx="40" cy="13" r="6" fill={YELLOW} {...shape} />
        <path d="M37 22l-8 10 9 5-2 15M29 32l-12 2M38 24l11 5 5 9M37 37l10 6 7 12" stroke={GREEN} {...line} strokeWidth={4} />
        <path d="M6 24h10M4 31h8" stroke={BLUE} {...line} strokeWidth={2} />
      </>
    ),
  },
  swim: {
    ground: MINT,
    draw: (
      <>
        <circle cx="42" cy="22" r="6" fill={YELLOW} {...shape} />
        <path d="M14 34c6-8 14-8 22-4l8-4" stroke={TEAL} {...line} strokeWidth={4} />
        <path d="M6 44c5-4 9-4 13 0s9 4 13 0 9-4 13 0 9 4 13 0M6 54c5-4 9-4 13 0s9 4 13 0 9-4 13 0 9 4 13 0" stroke={BLUE} {...line} strokeWidth={3} />
      </>
    ),
  },
  stretch: {
    ground: SAND,
    draw: (
      <>
        <circle cx="32" cy="14" r="6" fill={YELLOW} {...shape} />
        <path d="M32 21v18M32 26L14 14M32 26l18-12M32 39L20 56M32 39l12 17" stroke={CLAY} {...line} strokeWidth={4} />
      </>
    ),
  },
  pill: {
    ground: SKY,
    draw: (
      <>
        <rect x="8" y="24" width="48" height="18" rx="9" transform="rotate(-35 32 33)" fill={PAPER} {...shape} />
        <path d="M32 33L19 15a9 9 0 0 0-3 3l13 17z" fill={CLAY} {...shape} transform="rotate(0)" />
        <path d="M29 45l-9-8" stroke={INK} {...line} strokeWidth={2} />
        <circle cx="48" cy="48" r="6" fill={YELLOW} {...shape} />
      </>
    ),
  },
  tooth: {
    ground: MINT,
    draw: (
      <>
        <path d="M32 14c-5-4-17-3-17 9 0 8 4 10 5 20 1 8 4 10 6 10 3 0 3-12 6-12s3 12 6 12c2 0 5-2 6-10 1-10 5-12 5-20 0-12-12-13-17-9z" fill={PAPER} {...shape} />
        <path d="M22 22c1-3 3-4 6-4" stroke={BLUE} {...line} strokeWidth={2} />
        <path d="M50 12l3 4M53 8l-6 0M54 18l5-2" stroke={YELLOW} {...line} strokeWidth={2} />
      </>
    ),
  },
  shower: {
    ground: SKY,
    draw: (
      <>
        <path d="M14 14h22a10 10 0 0 1 10 10" stroke={INK} {...line} strokeWidth={4} />
        <path d="M38 24h18l-4 8H34z" fill={PAPER} {...shape} />
        <path d="M38 38l-3 8M45 38v10M52 38l3 8M41 50l-2 6M49 50l2 6" stroke={BLUE} {...line} strokeWidth={3} />
      </>
    ),
  },
  idea: {
    ground: SAND,
    draw: (
      <>
        <path d="M32 8a16 16 0 0 1 9 29c-2 2-3 4-3 7H26c0-3-1-5-3-7A16 16 0 0 1 32 8z" fill={YELLOW} {...shape} />
        <rect x="25" y="46" width="14" height="9" rx="3" fill={PAPER} {...shape} />
        <path d="M28 20c2-3 6-4 8-3M32 36v-9M28 27l4 4 4-4" stroke={CLAY} {...line} strokeWidth={2} />
      </>
    ),
  },
  laptop: {
    ground: "#26325a",
    draw: (
      <>
        <rect x="14" y="14" width="36" height="25" rx="3" fill={PAPER} {...shape} />
        <path d="M20 22l6 5-6 5M30 32h8" stroke={TEAL} {...line} strokeWidth={2.5} />
        <path d="M8 44h48l-4 7H12z" fill={YELLOW} {...shape} />
      </>
    ),
  },
  calendar: {
    ground: ROSE,
    draw: (
      <>
        <rect x="11" y="15" width="42" height="40" rx="4" fill={PAPER} {...shape} />
        <path d="M11 27h42" stroke={INK} {...line} strokeWidth={2} />
        <rect x="11" y="15" width="42" height="12" rx="4" fill={CLAY} {...shape} />
        <path d="M21 9v10M43 9v10" stroke={INK} {...line} strokeWidth={4} />
        <path d="M20 36h4M30 36h4M40 36h4M20 46h4M30 46h4" stroke={BLUE} {...line} strokeWidth={4} />
      </>
    ),
  },
  target: {
    ground: SKY,
    draw: (
      <>
        <circle cx="30" cy="34" r="21" fill={PAPER} {...shape} />
        <circle cx="30" cy="34" r="14" fill={CLAY} {...shape} />
        <circle cx="30" cy="34" r="7" fill={PAPER} {...shape} />
        <path d="M30 34L52 12M46 10l8-2-2 8" stroke={INK} {...line} strokeWidth={3} />
      </>
    ),
  },
  laundry: {
    ground: MINT,
    draw: (
      <>
        <rect x="10" y="10" width="44" height="46" rx="5" fill={PAPER} {...shape} />
        <circle cx="32" cy="36" r="14" fill={TEAL} {...shape} />
        <path d="M22 36c4-4 7 4 10 0s6-4 10 0" stroke={PAPER} {...line} strokeWidth={3} />
        <circle cx="19" cy="19" r="2.5" fill={YELLOW} />
        <path d="M27 19h20" stroke={INK} {...line} strokeWidth={2} />
      </>
    ),
  },
  dishes: {
    ground: SKY,
    draw: (
      <>
        <ellipse cx="32" cy="38" rx="22" ry="9" fill={PAPER} {...shape} />
        <ellipse cx="32" cy="36" rx="13" ry="5" fill={SKY} {...shape} />
        <path d="M10 38v6c0 6 10 10 22 10s22-4 22-10v-6" stroke={INK} {...line} strokeWidth={2} />
        <circle cx="22" cy="18" r="5" fill={PAPER} {...shape} />
        <circle cx="38" cy="12" r="7" fill={PAPER} {...shape} />
        <circle cx="46" cy="24" r="4" fill={PAPER} {...shape} />
      </>
    ),
  },
  trash: {
    ground: LEAF,
    draw: (
      <>
        <path d="M16 20h32l-3 36H19z" fill={GREEN} {...shape} />
        <path d="M12 20h40M26 20v-6h12v6" stroke={INK} {...line} strokeWidth={4} />
        <path d="M26 28v20M32 28v20M38 28v20" stroke={PAPER} {...line} strokeWidth={2} />
      </>
    ),
  },
  bed: {
    ground: SKY,
    draw: (
      <>
        <path d="M8 18v38M56 34v22M8 46h48" stroke={INK} {...line} strokeWidth={4} />
        <rect x="12" y="30" width="16" height="10" rx="4" fill={PAPER} {...shape} />
        <path d="M8 40h48v10H8z" fill={BLUE} {...shape} />
        <path d="M30 38h26v-4a4 4 0 0 0-4-4H34a4 4 0 0 0-4 4z" fill={YELLOW} {...shape} />
      </>
    ),
  },
  child: {
    ground: ROSE,
    draw: (
      <>
        <circle cx="32" cy="22" r="12" fill={YELLOW} {...shape} />
        <path d="M22 18c2-8 18-8 20 0" stroke={CLAY} {...line} strokeWidth={4} />
        <circle cx="28" cy="23" r="1.5" fill={INK} />
        <circle cx="36" cy="23" r="1.5" fill={INK} />
        <path d="M28 28c2 2 6 2 8 0" stroke={INK} {...line} strokeWidth={2} />
        <path d="M20 56c0-10 5-17 12-17s12 7 12 17z" fill={BLUE} {...shape} />
      </>
    ),
  },
  briefcase: {
    ground: SAND,
    draw: (
      <>
        <path d="M24 20v-5a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v5" stroke={INK} {...line} strokeWidth={3} />
        <rect x="9" y="20" width="46" height="34" rx="4" fill={CLAY} {...shape} />
        <path d="M9 34h46" stroke={INK} {...line} strokeWidth={2} />
        <rect x="28" y="31" width="8" height="7" rx="1" fill={YELLOW} {...shape} />
      </>
    ),
  },
  phone: {
    ground: MINT,
    draw: (
      <>
        <path d="M18 12l8-2 6 14-6 4c3 6 7 10 13 13l4-6 14 6-2 8c-1 3-4 5-8 5C27 54 10 36 10 20c0-4 3-7 8-8z" fill={TEAL} {...shape} />
        <path d="M40 10c7 1 12 6 13 13M40 18c3 1 5 3 6 6" stroke={INK} {...line} strokeWidth={3} />
      </>
    ),
  },
  mail: {
    ground: SKY,
    draw: (
      <>
        <rect x="8" y="16" width="48" height="34" rx="4" fill={PAPER} {...shape} />
        <path d="M8 20l24 18 24-18" stroke={BLUE} {...line} strokeWidth={3} />
        <circle cx="52" cy="18" r="7" fill={CLAY} {...shape} />
      </>
    ),
  },
  card: {
    ground: SAND,
    draw: (
      <>
        <rect x="8" y="16" width="48" height="32" rx="4" fill={BLUE} {...shape} />
        <path d="M8 26h48" stroke={INK} {...line} strokeWidth={6} />
        <rect x="14" y="36" width="12" height="6" rx="1" fill={YELLOW} {...shape} />
        <path d="M34 40h16" stroke={PAPER} {...line} strokeWidth={2} />
      </>
    ),
  },
  game: {
    ground: "#26325a",
    draw: (
      <>
        <path d="M18 22h28c7 0 10 6 11 14l1 8c1 5-5 7-8 3l-5-6H19l-5 6c-3 4-9 2-8-3l1-8c1-8 4-14 11-14z" fill={PAPER} {...shape} />
        <path d="M21 29v8M17 33h8" stroke={INK} {...line} strokeWidth={3} />
        <circle cx="42" cy="30" r="2.5" fill={CLAY} />
        <circle cx="47" cy="35" r="2.5" fill={TEAL} />
      </>
    ),
  },
  movie: {
    ground: ROSE,
    draw: (
      <>
        <rect x="8" y="22" width="48" height="32" rx="3" fill={INK} {...shape} />
        <path d="M8 22l6-12 10 3-6 9zM26 14l10 3-6 9-10-3zM38 17l10 3-6 9-10-3z" fill={PAPER} {...shape} />
        <path d="M28 32v14l12-7z" fill={YELLOW} {...shape} />
      </>
    ),
  },
  camera: {
    ground: SKY,
    draw: (
      <>
        <path d="M8 22h12l4-7h16l4 7h12v32H8z" fill={INK} {...shape} />
        <circle cx="32" cy="38" r="11" fill={PAPER} {...shape} />
        <circle cx="32" cy="38" r="6" fill={BLUE} {...shape} />
        <circle cx="48" cy="28" r="2" fill={YELLOW} />
      </>
    ),
  },
  paint: {
    ground: SAND,
    draw: (
      <>
        <path d="M32 8C16 8 8 20 8 31c0 9 7 14 14 14 5 0 4-5 8-5s5 5 5 9c0 3 4 5 8 3 10-4 13-14 13-23C56 16 46 8 32 8z" fill={PAPER} {...shape} />
        <circle cx="20" cy="28" r="4" fill={CLAY} />
        <circle cx="30" cy="20" r="4" fill={YELLOW} />
        <circle cx="42" cy="22" r="4" fill={GREEN} />
        <circle cx="47" cy="34" r="4" fill={BLUE} />
      </>
    ),
  },
  sun: {
    ground: SKY,
    draw: (
      <>
        <circle cx="32" cy="32" r="12" fill={YELLOW} {...shape} />
        <path d="M32 8v8M32 48v8M8 32h8M48 32h8M15 15l6 6M43 43l6 6M49 15l-6 6M21 43l-6 6" stroke={CLAY} {...line} strokeWidth={3} />
      </>
    ),
  },
  smile: {
    ground: ROSE,
    draw: (
      <>
        <circle cx="32" cy="32" r="22" fill={YELLOW} {...shape} />
        <circle cx="24" cy="27" r="2.5" fill={INK} />
        <circle cx="40" cy="27" r="2.5" fill={INK} />
        <path d="M21 38c4 8 18 8 22 0" stroke={INK} {...line} strokeWidth={3} />
      </>
    ),
  },
  apple: {
    ground: LEAF,
    draw: (
      <>
        <path d="M32 21c-6-6-20-3-20 12 0 12 8 22 14 22 3 0 4-1 6-1s3 1 6 1c6 0 14-10 14-22 0-15-14-18-20-12z" fill="#c8453f" {...shape} />
        <path d="M32 21c0-6 2-10 6-13" stroke={INK} {...line} strokeWidth={3} />
        <path d="M34 14c4-5 10-4 12-2-3 5-9 6-12 2z" fill={GREEN} {...shape} />
        <path d="M20 30c1-4 3-6 6-7" stroke={PAPER} {...line} strokeWidth={3} />
      </>
    ),
  },
  banana: {
    ground: SAND,
    draw: (
      <>
        <path d="M14 18c2 20 14 34 38 34 2 0 3-2 2-3-18-2-24-14-26-31z" fill={YELLOW} {...shape} />
        <path d="M14 18c0-4 2-6 5-6l3 1c0 4 1 7 2 10z" fill={GREEN} {...shape} />
        <path d="M24 30c4 8 10 13 18 16" stroke="#c9a52d" {...line} strokeWidth={2} />
      </>
    ),
  },
  orange: {
    ground: SAND,
    draw: (
      <>
        <circle cx="32" cy="35" r="21" fill="#e8973a" {...shape} />
        <path d="M32 14c0-4 2-6 5-7" stroke={INK} {...line} strokeWidth={3} />
        <path d="M33 13c5-4 11-3 13 0-4 4-10 4-13 0z" fill={GREEN} {...shape} />
        <path d="M22 30c1-4 4-7 8-8" stroke={PAPER} {...line} strokeWidth={3} />
      </>
    ),
  },
  grape: {
    ground: ROSE,
    draw: (
      <>
        <path d="M32 8c0 6-2 8-6 10" stroke={GREEN} {...line} strokeWidth={3} />
        <path d="M34 10c5-3 10-1 12 3-5 3-10 2-12-3z" fill={GREEN} {...shape} />
        <circle cx="22" cy="26" r="7" fill="#6b3f8a" {...shape} />
        <circle cx="36" cy="26" r="7" fill="#6b3f8a" {...shape} />
        <circle cx="29" cy="37" r="7" fill="#6b3f8a" {...shape} />
        <circle cx="43" cy="37" r="7" fill="#6b3f8a" {...shape} />
        <circle cx="36" cy="48" r="7" fill="#6b3f8a" {...shape} />
        <circle cx="21" cy="47" r="7" fill="#6b3f8a" {...shape} />
      </>
    ),
  },
  strawberry: {
    ground: ROSE,
    draw: (
      <>
        <path d="M12 24c0-6 8-8 20-8s20 2 20 8c0 14-10 30-20 34-10-4-20-20-20-34z" fill="#c8453f" {...shape} />
        <path d="M22 16l10 6 10-6-4-6-6 4-6-4z" fill={GREEN} {...shape} />
        <path d="M22 28v2M32 32v2M42 28v2M27 42v2M37 42v2M32 50v1" stroke={YELLOW} {...line} strokeWidth={3} />
      </>
    ),
  },
  watermelon: {
    ground: LEAF,
    draw: (
      <>
        <path d="M6 26a26 26 0 0 0 52 0z" fill={GREEN} {...shape} />
        <path d="M11 26a21 21 0 0 0 42 0z" fill="#e0524a" />
        <path d="M6 26h52" stroke={INK} {...line} strokeWidth={3} />
        <ellipse cx="24" cy="34" rx="2" ry="3" fill={INK} />
        <ellipse cx="32" cy="40" rx="2" ry="3" fill={INK} />
        <ellipse cx="40" cy="34" rx="2" ry="3" fill={INK} />
      </>
    ),
  },
  lemon: {
    ground: MINT,
    draw: (
      <>
        <path d="M8 32c4-12 14-18 24-18s20 6 24 18c-4 12-14 18-24 18S12 44 8 32z" fill={YELLOW} {...shape} />
        <path d="M8 32l-3-1M56 32l3 1" stroke={INK} {...line} strokeWidth={3} />
        <path d="M20 26c3-4 7-6 11-6" stroke={PAPER} {...line} strokeWidth={3} />
        <path d="M34 14c3-5 8-6 11-4-2 5-7 6-11 4z" fill={GREEN} {...shape} />
      </>
    ),
  },
  pineapple: {
    ground: SAND,
    draw: (
      <>
        <path d="M32 22l-7-14 7 6 7-6z" fill={GREEN} {...shape} />
        <path d="M24 16l-8-8 12 4zM40 16l8-8-12 4z" fill={GREEN} {...shape} />
        <ellipse cx="32" cy="40" rx="15" ry="19" fill="#e8b73a" {...shape} />
        <path d="M20 30l24 20M44 30L20 50M17 40h30" stroke={CLAY} {...line} strokeWidth={2} />
      </>
    ),
  },
  tomato: {
    ground: LEAF,
    draw: (
      <>
        <path d="M32 18C14 14 8 28 10 38c2 10 12 18 22 18s20-8 22-18c2-10-4-24-22-20z" fill="#d24a3f" {...shape} />
        <path d="M32 18l-8-4 4 6-8 2 8 2-2 6 6-4 6 4-2-6 8-2-8-2 4-6z" fill={GREEN} {...shape} />
        <path d="M18 34c1-4 3-6 6-8" stroke={PAPER} {...line} strokeWidth={3} />
      </>
    ),
  },
  carrot: {
    ground: SAND,
    draw: (
      <>
        <path d="M44 20L12 52c-3 3-1 5 2 4l32-14c6-3 6-9 2-13z" fill="#e8812f" {...shape} transform="rotate(0)" />
        <path d="M44 20c-2-6 0-10 4-14 1 6 4 8 8 8-3 3-7 6-12 6zM48 24c6 0 10 2 14 6-6 2-10 0-14-6z" fill={GREEN} {...shape} />
        <path d="M30 34l5 5M22 42l4 4M38 28l3 3" stroke="#a94f12" {...line} strokeWidth={2} />
      </>
    ),
  },
  onion: {
    ground: ROSE,
    draw: (
      <>
        <path d="M32 8c3 8 3 10 0 14-3-4-3-6 0-14z" fill={GREEN} {...shape} />
        <path d="M32 20c-16 2-24 14-22 24 2 8 12 14 22 14s20-6 22-14c2-10-6-22-22-24z" fill="#b66aa0" {...shape} />
        <path d="M32 22c-8 8-10 22 0 34M32 22c8 8 10 22 0 34" stroke={PAPER} {...line} strokeWidth={2} />
      </>
    ),
  },
  potato: {
    ground: SAND,
    draw: (
      <>
        <path d="M10 34c-2-12 8-20 22-20s24 6 22 20c-2 12-12 18-24 18S12 46 10 34z" fill="#b98a55" {...shape} />
        <circle cx="24" cy="30" r="2" fill="#7a5530" />
        <circle cx="38" cy="26" r="2" fill="#7a5530" />
        <circle cx="42" cy="40" r="2" fill="#7a5530" />
        <circle cx="28" cy="42" r="2" fill="#7a5530" />
      </>
    ),
  },
  broccoli: {
    ground: MINT,
    draw: (
      <>
        <path d="M26 56V40h12v16z" fill="#9dc46a" {...shape} />
        <circle cx="20" cy="28" r="10" fill={GREEN} {...shape} />
        <circle cx="32" cy="20" r="11" fill={GREEN} {...shape} />
        <circle cx="44" cy="28" r="10" fill={GREEN} {...shape} />
        <path d="M22 36c4 4 16 4 20 0" stroke={INK} {...line} strokeWidth={2} />
      </>
    ),
  },
  lettuce: {
    ground: LEAF,
    draw: (
      <>
        <path d="M32 56C10 54 6 30 16 20c4-4 8-4 10-2 2-6 10-8 14-4 6-2 12 2 12 8 6 4 6 12 2 20-4 10-12 16-22 14z" fill="#8cc152" {...shape} />
        <path d="M32 54V26M32 40l-10-10M32 44l12-10" stroke="#5f8f2e" {...line} strokeWidth={2.5} />
      </>
    ),
  },
  corn: {
    ground: SAND,
    draw: (
      <>
        <path d="M32 6c10 4 14 16 14 28 0 10-6 18-14 18S18 44 18 34C18 22 22 10 32 6z" fill={YELLOW} {...shape} />
        <path d="M26 18h12M24 26h16M24 34h16M26 42h12M32 8v42" stroke="#c9a52d" {...line} strokeWidth={2} />
        <path d="M32 58C18 52 10 42 12 24c6 6 10 14 20 20zM32 58c14-6 22-16 20-34-6 6-10 14-20 20z" fill={GREEN} {...shape} />
      </>
    ),
  },
  garlic: {
    ground: SKY,
    draw: (
      <>
        <path d="M32 6c2 6 2 8 0 12" stroke={INK} {...line} strokeWidth={3} />
        <path d="M32 16c-14 4-22 14-20 26 2 8 10 14 20 14s18-6 20-14c2-12-6-22-20-26z" fill={PAPER} {...shape} />
        <path d="M32 18c-8 8-10 24-2 36M32 18c8 8 10 24 2 36" stroke="#c8b9a0" {...line} strokeWidth={2} />
      </>
    ),
  },
  milk: {
    ground: SKY,
    draw: (
      <>
        <path d="M22 8h20l4 12v34H18V20z" fill={PAPER} {...shape} />
        <path d="M18 20h28" stroke={INK} {...line} strokeWidth={2} />
        <path d="M18 28h28v16H18z" fill={BLUE} />
        <path d="M32 31c-3 3-3 8 0 10 3-2 3-7 0-10z" fill={PAPER} />
      </>
    ),
  },
  cheese: {
    ground: SAND,
    draw: (
      <>
        <path d="M6 26L50 12l8 20v18H6z" fill={YELLOW} {...shape} />
        <path d="M6 26h52" stroke={INK} {...line} strokeWidth={2} />
        <circle cx="20" cy="38" r="5" fill="#e0b63a" stroke={INK} strokeWidth="2" />
        <circle cx="38" cy="42" r="4" fill="#e0b63a" stroke={INK} strokeWidth="2" />
        <circle cx="46" cy="32" r="3" fill="#e0b63a" stroke={INK} strokeWidth="2" />
      </>
    ),
  },
  yogurt: {
    ground: ROSE,
    draw: (
      <>
        <path d="M14 20h36l-5 34H19z" fill={PAPER} {...shape} />
        <rect x="12" y="14" width="40" height="8" rx="2" fill={BLUE} {...shape} />
        <path d="M17 32h30l-2 14H19z" fill="#e58aa6" />
        <circle cx="32" cy="39" r="4" fill="#c8453f" />
      </>
    ),
  },
  butter: {
    ground: SAND,
    draw: (
      <>
        <path d="M8 30l10-10h38v20L46 50H8z" fill={YELLOW} {...shape} />
        <path d="M8 30h38l10-10M46 30v20" stroke={INK} {...line} strokeWidth={2} />
        <path d="M16 40h22" stroke="#c9a52d" {...line} strokeWidth={3} />
      </>
    ),
  },
  chicken: {
    ground: SAND,
    draw: (
      <>
        <path d="M22 14c10-6 26 0 28 14 2 12-8 18-16 18l-6 8-8-6 4-8c-8-6-10-20-2-26z" fill="#e8b073" {...shape} />
        <path d="M24 52l-6 6M30 56l-4 4" stroke={INK} {...line} strokeWidth={4} />
        <circle cx="19" cy="60" r="3" fill={PAPER} {...shape} />
        <circle cx="25" cy="63" r="3" fill={PAPER} {...shape} />
        <path d="M30 22c4-2 10 0 12 5" stroke={PAPER} {...line} strokeWidth={3} />
      </>
    ),
  },
  steak: {
    ground: ROSE,
    draw: (
      <>
        <path d="M8 30c0-12 12-20 26-20 14 0 22 8 22 20 0 14-12 24-28 24C14 54 8 42 8 30z" fill="#c8453f" {...shape} />
        <path d="M18 32c4-8 12-10 18-8 6 2 8 8 4 12-4 4-14 4-18 0-2-2-4-3-4-4z" fill="#e58aa6" stroke={INK} strokeWidth="2" />
        <path d="M44 22c3 0 6 3 6 6" stroke={PAPER} {...line} strokeWidth={3} />
      </>
    ),
  },
  sausage: {
    ground: SAND,
    draw: (
      <>
        <path d="M10 44c-6-6-4-14 2-18L36 8c6-4 14-4 18 2 4 6 2 12-4 16L26 46c-6 4-12 4-16-2z" fill="#c8603f" {...shape} />
        <path d="M24 38l4 4M32 30l4 4M40 22l4 4" stroke="#8a3a22" {...line} strokeWidth={3} />
        <path d="M18 24c4-4 8-6 12-8" stroke={PAPER} {...line} strokeWidth={3} />
      </>
    ),
  },
  ham: {
    ground: ROSE,
    draw: (
      <>
        <path d="M8 22c10-8 24-8 34 0l14 12c2 8-6 16-16 16H20C10 50 4 34 8 22z" fill="#e58aa6" {...shape} />
        <path d="M18 30c4-4 12-4 16 0M16 40h22" stroke={PAPER} {...line} strokeWidth={3} />
        <circle cx="52" cy="42" r="5" fill={PAPER} {...shape} />
      </>
    ),
  },
  chocolate: {
    ground: SAND,
    draw: (
      <>
        <rect x="12" y="8" width="40" height="48" rx="4" fill="#7a4a2b" {...shape} />
        <path d="M12 24h40M12 40h40M25 8v48M38 8v48" stroke="#4d2c16" {...line} strokeWidth={2} />
        <path d="M16 12h6M29 28h6" stroke="#a46d45" {...line} strokeWidth={3} />
        <path d="M12 8h40v8H12z" fill={BLUE} opacity="0.0" />
      </>
    ),
  },
  icecream: {
    ground: ROSE,
    draw: (
      <>
        <path d="M20 30l12 28 12-28z" fill="#e8b073" {...shape} />
        <path d="M24 36l8 12M32 32l4 10M40 34l-6 10" stroke="#b98a55" {...line} strokeWidth={2} />
        <circle cx="32" cy="22" r="14" fill="#e58aa6" {...shape} />
        <path d="M19 26c2 6 10 8 13 6 3 2 10 0 13-6" fill="#f2d9a8" stroke={INK} strokeWidth="2" />
        <circle cx="32" cy="7" r="4" fill="#c8453f" {...shape} />
      </>
    ),
  },
  cake: {
    ground: ROSE,
    draw: (
      <>
        <path d="M10 34h44v20H10z" fill="#e0a56d" {...shape} />
        <path d="M10 34c0-8 8-12 22-12s22 4 22 12c-4 4-6 0-11 0s-6 4-11 4-6-4-11-4-7 4-11 0z" fill={PAPER} {...shape} />
        <path d="M32 22v-8" stroke={INK} {...line} strokeWidth={3} />
        <path d="M32 6c3 3 3 6 0 8-3-2-3-5 0-8z" fill={YELLOW} {...shape} />
        <circle cx="20" cy="44" r="2" fill="#c8453f" />
        <circle cx="32" cy="46" r="2" fill="#c8453f" />
        <circle cx="44" cy="44" r="2" fill="#c8453f" />
      </>
    ),
  },
  cookie: {
    ground: SAND,
    draw: (
      <>
        <circle cx="32" cy="32" r="22" fill="#d9a35f" {...shape} />
        <circle cx="24" cy="26" r="3" fill="#5a3418" />
        <circle cx="38" cy="24" r="3" fill="#5a3418" />
        <circle cx="42" cy="38" r="3" fill="#5a3418" />
        <circle cx="26" cy="40" r="3" fill="#5a3418" />
        <circle cx="33" cy="33" r="2" fill="#5a3418" />
        <path d="M16 38c-2-4-1-9 1-12" stroke={PAPER} {...line} strokeWidth={2} />
      </>
    ),
  },
  candy: {
    ground: ROSE,
    draw: (
      <>
        <path d="M20 24L8 18v16zM44 40l12 6V30z" fill={YELLOW} {...shape} />
        <circle cx="32" cy="32" r="14" fill="#c8453f" {...shape} />
        <path d="M22 28c4-4 10-6 14-4M24 38c6 3 12 2 16-2" stroke={PAPER} {...line} strokeWidth={3} />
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

const GROUNDS = { SKY, SAND, MINT, LEAF, ROSE } as const;

export function Art({ name, className = "size-16" }: { name: ArtKey | null; className?: string }) {
  const journal = name ? JOURNAL_DRAWINGS[name] : undefined;
  if (journal) {
    return (
      <svg aria-hidden viewBox="0 0 100 100" data-art={name} className={`shrink-0 rounded-md ${className}`}>
        <rect width="100" height="100" fill={GROUNDS[journal.ground]} />
        <g stroke="#34435a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: journal.svg }} />
      </svg>
    );
  }
  const { ground, draw } = (name && DRAWINGS[name]) || PLAIN;
  return (
    <svg aria-hidden viewBox="0 0 64 64" data-art={name ?? "plain"} className={`shrink-0 rounded-md ${className}`}>
      <rect width="64" height="64" fill={ground} />
      {draw}
    </svg>
  );
}
