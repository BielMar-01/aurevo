/**
 * O desenho do corpo que mostra onde o exercício trabalha: um boneco de frente e outro de costas, com um
 * leve relevo (luz e sombra) para parecer em 3D. Os músculos principais ficam em azul e os de apoio em azul
 * claro. Só texto SVG, sem dados da pessoa, então pode ser inserido na página sem risco.
 */
export type FigureMuscle =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "forearm"
  | "core"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves"
  | "full";

type Level = "main" | "support" | "none";

/** O primeiro músculo é o principal e os outros são de apoio. "Corpo todo" acende tudo como apoio. */
export function levels(muscles: readonly FigureMuscle[]): Record<Exclude<FigureMuscle, "full">, Level> {
  const all: Exclude<FigureMuscle, "full">[] = [
    "chest", "back", "shoulders", "biceps", "triceps", "forearm", "core", "quads", "hamstrings", "glutes", "calves",
  ];
  const result = Object.fromEntries(all.map((m) => [m, "none" as Level])) as Record<Exclude<FigureMuscle, "full">, Level>;
  muscles.forEach((muscle, index) => {
    if (muscle === "full") {
      for (const m of all) if (result[m] === "none") result[m] = index === 0 ? "main" : "support";
      return;
    }
    if (result[muscle] === "none") result[muscle] = index === 0 ? "main" : "support";
  });
  return result;
}

/** Um segmento do corpo: cápsula que afina de um círculo (x1,y1,r1) a outro (x2,y2,r2). */
function limb(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const nx = -dy / length;
  const ny = dx / length;
  const f = (n: number) => n.toFixed(1);
  return (
    `M${f(x1 + nx * r1)} ${f(y1 + ny * r1)} L${f(x2 + nx * r2)} ${f(y2 + ny * r2)} ` +
    `A${r2} ${r2} 0 0 0 ${f(x2 - nx * r2)} ${f(y2 - ny * r2)} L${f(x1 - nx * r1)} ${f(y1 - ny * r1)} ` +
    `A${r1} ${r1} 0 0 0 ${f(x1 + nx * r1)} ${f(y1 + ny * r1)} Z`
  );
}

/** Metade do corpo (o lado direito do desenho); a outra metade é o espelho. */
const BODY_HALF: string[] = [
  limb(142, 88, 12.5, 152, 150, 9.5), // braço
  limb(152, 152, 9.5, 156, 210, 6.5), // antebraço
  `M150 212 Q162 214 162 228 Q160 240 154 238 Q148 232 150 212 Z`, // mão
  limb(112, 226, 19, 116, 308, 12.5), // coxa
  limb(116, 310, 12.5, 112, 394, 7.5), // perna
  `M104 394 Q114 392 122 398 Q128 408 122 412 L100 412 Q98 400 104 394 Z`, // pé
];

const TORSO =
  "M66 74 Q82 64 100 66 Q118 64 134 74 C138 90 137 110 133 130 C130 150 124 170 121 186 " +
  "C119 198 124 208 126 222 L74 222 C76 208 81 198 79 186 C76 170 70 150 67 130 C63 110 62 90 66 74 Z";

const HEAD = `<ellipse cx="100" cy="30" rx="15.5" ry="19"/><path d="M91 44 L91 64 Q100 70 109 64 L109 44 Z"/>`;

/** Cada músculo é uma forma do lado direito; o espelho faz o esquerdo. `mid` não é espelhado. */
interface Shape {
  muscle: Exclude<FigureMuscle, "full">;
  d: string;
  mid?: boolean;
}

const FRONT: Shape[] = [
  { muscle: "shoulders", d: "M130 72 Q150 68 156 88 Q154 104 140 106 Q128 96 130 72 Z" },
  { muscle: "chest", d: "M101 78 Q122 72 134 86 Q136 104 124 116 Q110 121 101 113 Z" },
  { muscle: "biceps", d: "M141 106 Q153 100 156 112 Q157 134 150 148 Q142 148 140 132 Q138 118 141 106 Z" },
  { muscle: "forearm", d: "M147 156 Q158 152 160 166 Q161 188 156 206 Q148 208 146 192 Q144 172 147 156 Z" },
  { muscle: "core", d: "M90 124 Q100 120 110 124 L112 196 Q100 204 88 196 Z" },
  { muscle: "core", d: "M113 130 Q125 150 122 188 Q118 196 113 194 Z" },
  { muscle: "quads", d: "M102 230 Q125 226 130 254 Q132 284 121 304 Q108 308 103 292 Q98 262 102 230 Z" },
  { muscle: "calves", d: "M107 322 Q124 320 123 348 Q120 372 114 388 Q106 376 105 350 Q104 334 107 322 Z" },
];

const BACK: Shape[] = [
  { muscle: "back", d: "M100 66 Q116 70 130 80 Q122 96 100 114 Q78 96 70 80 Q84 70 100 66 Z", mid: true },
  { muscle: "back", d: "M102 118 Q126 106 135 96 Q141 124 125 164 Q108 158 102 138 Z" },
  { muscle: "shoulders", d: "M130 72 Q150 68 156 88 Q154 104 140 106 Q128 96 130 72 Z" },
  { muscle: "triceps", d: "M141 106 Q154 100 157 114 Q158 136 150 150 Q141 148 139 132 Q137 118 141 106 Z" },
  { muscle: "forearm", d: "M147 156 Q158 152 160 166 Q161 188 156 206 Q148 208 146 192 Q144 172 147 156 Z" },
  { muscle: "core", d: "M90 168 Q100 163 110 168 L112 206 Q100 214 88 206 Z", mid: true },
  { muscle: "glutes", d: "M101 214 Q126 204 133 226 Q135 254 115 262 Q103 260 101 246 Z" },
  { muscle: "hamstrings", d: "M102 268 Q125 264 130 286 Q132 304 121 318 Q108 320 103 304 Q99 286 102 268 Z" },
  { muscle: "calves", d: "M105 326 Q125 322 124 352 Q120 378 113 392 Q104 380 104 352 Q103 338 105 326 Z" },
];

const COLORS = {
  none: ["#d9d1bd", "#bdb39a"],
  support: ["#a9bcf2", "#6f88d6"],
  main: ["#4a6bd0", "#1d3787"],
} as const;

/** O SVG completo, de frente e de costas. `uid` evita repetir ids quando há mais de um desenho na página. */
export function muscleFigureSvg(muscles: readonly FigureMuscle[], uid: string, label: string): string {
  const level = levels(muscles);
  const fill = (m: Exclude<FigureMuscle, "full">) => `url(#${uid}-${level[m]})`;
  const view = (shapes: Shape[], x: number) => {
    const parts = shapes
      .map((shape) => {
        const path = `<path d="${shape.d}" fill="${fill(shape.muscle)}"/>`;
        return shape.mid ? path : `${path}<g transform="translate(200 0) scale(-1 1)">${path}</g>`;
      })
      .join("");
    // Cada parte é um traçado próprio: dentro de um só, as sobreposições virariam buracos.
    const half = BODY_HALF.map((d) => `<path d="${d}"/>`).join("");
    return (
      `<g transform="translate(${x} 0)">` +
      `<g fill="#cfc6b0" filter="url(#${uid}-puff)">${HEAD}<path d="${TORSO}"/>${half}` +
      `<g transform="translate(200 0) scale(-1 1)">${half}</g></g>` +
      `<g filter="url(#${uid}-puff)">${parts}</g>` +
      `</g>`
    );
  };
  const gradient = (id: Level) =>
    `<linearGradient id="${uid}-${id}" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${COLORS[id][0]}"/><stop offset="1" stop-color="${COLORS[id][1]}"/></linearGradient>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 430" role="img" aria-label="${label}" class="muscle-figure">` +
    `<defs>${gradient("none")}${gradient("support")}${gradient("main")}` +
    // Relevo: a forma "incha" com luz vinda de cima à esquerda.
    `<filter id="${uid}-puff" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">` +
    `<feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="blur"/>` +
    `<feDiffuseLighting in="blur" surfaceScale="5" diffuseConstant="1.05" lighting-color="#ffffff" result="diffuse">` +
    `<feDistantLight azimuth="225" elevation="52"/></feDiffuseLighting>` +
    `<feSpecularLighting in="blur" surfaceScale="5" specularConstant="0.55" specularExponent="26" lighting-color="#ffffff" result="spec">` +
    `<feDistantLight azimuth="225" elevation="52"/></feSpecularLighting>` +
    `<feComposite in="SourceGraphic" in2="diffuse" operator="arithmetic" k1="1.15" k2="0" k3="0" k4="0" result="lit"/>` +
    `<feComposite in="lit" in2="spec" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0" result="shiny"/>` +
    `<feComposite in="shiny" in2="SourceAlpha" operator="in"/></filter></defs>` +
    `${view(FRONT, 0)}${view(BACK, 210)}</svg>`
  );
}
