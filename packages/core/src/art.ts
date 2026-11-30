/** A galeria de ilustrações do app. Os desenhos ficam em apps/web/src/components/art.tsx. */
export const ARTS = {
  book: "Livro",
  water: "Água",
  walk: "Caminhada",
  gym: "Academia",
  bike: "Bicicleta",
  meditate: "Meditação",
  sleep: "Sono",
  food: "Alimentação",
  study: "Estudo",
  language: "Idiomas",
  music: "Música",
  write: "Escrita",
  health: "Saúde",
  home: "Casa",
  plant: "Plantas",
  pet: "Pet",
  money: "Dinheiro",
  market: "Mercado",
  heart: "Carinho",
  faith: "Fé",
} as const;

export type ArtKey = keyof typeof ARTS;
export const ART_KEYS = Object.keys(ARTS) as ArtKey[];

/** Começos de palavra que sugerem cada ilustração. */
const HINTS: [ArtKey, string[]][] = [
  ["book", ["ler", "leit", "livro", "capitulo", "pagina", "biblia"]],
  ["water", ["agua", "beber", "hidrat"]],
  ["walk", ["caminh", "corr", "passo", "trilha"]],
  ["gym", ["academia", "treino", "muscul", "exercic", "alongar", "alongamento"]],
  ["bike", ["bike", "bicicleta", "pedal"]],
  ["meditate", ["medit", "respir", "yoga", "ioga"]],
  ["sleep", ["dormir", "sono", "deitar", "acordar"]],
  ["food", ["fruta", "comer", "aliment", "salada", "dieta", "cozinh"]],
  ["language", ["ingles", "espanhol", "idioma", "frances", "duolingo"]],
  ["study", ["estud", "curso", "aula", "prova"]],
  ["music", ["violao", "piano", "musica", "cantar", "tocar", "bateria"]],
  ["write", ["escrev", "diario", "journal", "texto"]],
  ["health", ["remedio", "vitamina", "medico", "dentista", "fio dental", "dente"]],
  ["home", ["arrumar", "limpar", "casa", "louca", "organiz"]],
  ["plant", ["planta", "regar", "horta", "jardim"]],
  ["pet", ["pet", "cachorro", "gato", "passear com"]],
  ["money", ["econom", "poupar", "guardar dinheiro", "gasto", "investir"]],
  ["market", ["mercado", "compra", "feira"]],
  ["heart", ["namor", "casal", "ligar para", "familia", "agradec"]],
  ["faith", ["orar", "rezar", "oracao", "devocional", "igreja"]],
];

/** Uma sugestão a partir do nome, para a pessoa não precisar escolher. */
export function suggestArt(title: string): ArtKey | null {
  const plain = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  const words = ` ${plain.replace(/[^a-z0-9]+/g, " ")} `;
  // "Ler" não pode casar com o meio de outra palavra: a busca é pelo começo.
  return HINTS.find(([, hints]) => hints.some((hint) => words.includes(` ${hint}`)))?.[0] ?? null;
}
