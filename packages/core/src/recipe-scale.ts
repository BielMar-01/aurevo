/**
 * Ajustar as porções de uma receita (RN-210): multiplica a quantidade de cada ingrediente por um
 * fator, só para mostrar. As quantidades são texto livre ("2 xícaras", "1 1/2 colher de sopa",
 * "500g", "2 a 3 dentes"): só o número do começo (e o segundo de um intervalo) muda; a unidade e o
 * resto ficam como foram escritos. O que não começa com número ("a gosto") não muda.
 */

const VULGAR: Record<string, number> = { "½": 1 / 2, "¼": 1 / 4, "¾": 3 / 4, "⅓": 1 / 3, "⅔": 2 / 3, "⅛": 1 / 8 };

/** Frações que dá para ler numa receita, da menor para a maior. */
const FRACTIONS: [number, string][] = [
  [1 / 8, "1/8"],
  [1 / 4, "1/4"],
  [1 / 3, "1/3"],
  [1 / 2, "1/2"],
  [2 / 3, "2/3"],
  [3 / 4, "3/4"],
];

interface Read {
  value: number;
  /** Onde o número termina no texto. */
  end: number;
}

/** Lê "1 1/2", "3/4", "1½", "½", "1,5" ou "2" no começo do texto. */
function readNumber(text: string): Read | null {
  let m = /^(\d+)\s+(\d+)\/(\d+)/.exec(text);
  if (m && Number(m[3]) !== 0) return { value: Number(m[1]) + Number(m[2]) / Number(m[3]), end: m[0].length };
  m = /^(\d+)\/(\d+)/.exec(text);
  if (m && Number(m[2]) !== 0) return { value: Number(m[1]) / Number(m[2]), end: m[0].length };
  m = /^(\d+)?([½¼¾⅓⅔⅛])/.exec(text);
  if (m) return { value: Number(m[1] ?? 0) + VULGAR[m[2]!]!, end: m[0].length };
  m = /^\d+(?:[.,]\d+)?/.exec(text);
  if (m) return { value: Number(m[0].replace(",", ".")), end: m[0].length };
  return null;
}

/** "2", "1/2", "1 1/2" ou "2,5": do jeito que se escreve numa receita. */
export function formatAmount(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const whole = Math.floor(rounded + 1e-9);
  const rest = rounded - whole;
  if (rest < 0.02) return String(whole);
  const near = FRACTIONS.find(([fraction]) => Math.abs(fraction - rest) < 0.02);
  if (near) return whole === 0 ? near[1] : `${whole} ${near[1]}`;
  return String(rounded).replace(".", ",");
}

/** Medidas comuns de receita que têm plural; as abreviadas (g, ml, cs) nunca mudam. */
const COUNTABLE = new Set([
  "xícara", "colher", "copo", "pitada", "dente", "fatia", "lata", "pacote", "caixa", "pote", "folha", "ramo", "maço",
  "unidade", "ovo", "fio", "cubo", "barra", "tablete", "saco", "sachê", "gota", "punhado", "porção", "litro", "grama",
  "tablet", "caixinha", "cabeça", "talo", "pedaço", "bife", "filé", "fruta", "garrafa", "vidro",
]);

const pluralOf = (word: string) => {
  if (word.endsWith("ão")) return word.slice(0, -2) + "ões";
  if (/[rz]$/.test(word)) return word + "es";
  return word + "s";
};

const PLURALS = new Map([...COUNTABLE].map((word) => [pluralOf(word), word]));

/** "xícara" com mais de 1 vira "xícaras"; com 1 ou menos volta a "xícara". Só as medidas conhecidas. */
function agree(word: string, amount: number): string {
  const lower = word.toLowerCase();
  const singular = COUNTABLE.has(lower) ? lower : PLURALS.get(lower);
  if (!singular) return word;
  const adjusted = amount > 1 ? pluralOf(singular) : singular;
  return word[0] === word[0]!.toUpperCase() && word[0] !== word[0]!.toLowerCase()
    ? adjusted[0]!.toUpperCase() + adjusted.slice(1)
    : adjusted;
}

export interface Scaled {
  text: string;
  /** false quando não começa com número e ficou como estava. */
  scaled: boolean;
}

/** Multiplica a quantidade escrita por `factor`. Fator 1, texto vazio ou sem número: o mesmo texto. */
export function scaleQuantity(text: string | null | undefined, factor: number): Scaled {
  const typed = (text ?? "").trim();
  if (!typed || !Number.isFinite(factor) || factor <= 0) return { text: typed, scaled: false };
  const first = readNumber(typed);
  if (!first) return { text: typed, scaled: false };
  if (factor === 1) return { text: typed, scaled: true };

  let head = formatAmount(first.value * factor);
  let end = first.end;
  let last = first.value * factor;
  // "2 a 3", "2-3", "2 ou 3": os dois lados mudam.
  const range = /^(\s*(?:a|ou|-|–|até)\s*)/.exec(typed.slice(end));
  if (range) {
    const second = readNumber(typed.slice(end + range[1]!.length));
    if (second) {
      head += range[1] + formatAmount(second.value * factor);
      end += range[1]!.length + second.end;
      last = second.value * factor;
    }
  }
  const rest = typed.slice(end);
  const word = /^(\s*)(\p{L}+)(.*)$/su.exec(rest);
  const tail = word ? `${word[1]}${agree(word[2]!, last)}${word[3]}` : rest;
  return { text: head + tail, scaled: true };
}

/** Os fatores que a tela oferece. */
export const PORTION_FACTORS = [0.5, 1, 2, 3, 4, 6] as const;

/** "½×", "1×", "2×". */
export const factorLabel = (factor: number) => `${factor === 0.5 ? "½" : factor}×`;
