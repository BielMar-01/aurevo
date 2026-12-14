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
  fruit: "Frutas",
  vegetable: "Verduras",
  bread: "Padaria",
  dairy: "Laticínios",
  meat: "Carnes",
  egg: "Ovos",
  grain: "Mantimentos",
  drink: "Bebidas",
  coffee: "Café",
  sweet: "Doces",
  cleaning: "Limpeza",
  hygiene: "Higiene",
  tool: "Ferramentas",
  gift: "Presente",
  fish: "Peixes",
  frozen: "Congelados",
  snack: "Petiscos",
  baby: "Bebê",
  clothes: "Roupas",
  electronics: "Eletrônicos",
  office: "Papelaria",
  car: "Carro",
  party: "Festa",
  travel: "Viagem",
  kitchen: "Cozinha",
  beauty: "Beleza",
} as const;

/** "Sem imagem": a pessoa tirou a ilustração e não quer a sugerida pelo nome. */
export const NO_ART = "none";

export type ArtKey = keyof typeof ARTS;
export const ART_KEYS = Object.keys(ARTS) as ArtKey[];

/** O ícone das listas fixas. As listas criadas começam sem ícone. */
export const FIXED_LIST_ARTS: Record<string, ArtKey> = { market: "market", house: "home", wishes: "gift" };

/** A parte da galeria oferecida em cada tela. */
export const HABIT_ARTS: ArtKey[] = ART_KEYS.slice(0, ART_KEYS.indexOf("fruit"));
export const SHOPPING_ARTS: ArtKey[] = [
  ...ART_KEYS.slice(ART_KEYS.indexOf("fruit")),
  "market",
  "water",
  "health",
  "home",
  "pet",
  "plant",
];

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

/**
 * Para itens de lista. Um espaço no fim pede a palavra inteira ("maca " não é "macarrão").
 * A ordem importa: "água sanitária" é limpeza antes de ser água.
 */
const SHOPPING_HINTS: [ArtKey, string[]][] = [
  ["cleaning", ["agua sanitaria", "detergente", "sabao", "amaciante", "desinfetante", "esponja", "vassoura", "saco de lixo", "limpador", "alvejante", "multiuso", "pano de"]],
  ["hygiene", ["papel higienico", "sabonete", "shampoo", "xampu", "condicionador", "pasta de dente", "creme dental", "escova", "desodorante", "absorvente", "fralda", "fio dental", "algodao", "barbeador"]],
  ["pet", ["racao", "areia de gato", "petisco", "coleira"]],
  ["health", ["remedio", "vitamina", "curativo", "farmacia", "dipirona", "protetor"]],
  ["egg", ["ovo ", "ovos "]],
  ["dairy", ["leite", "queijo", "iogurte", "manteiga", "requeijao", "creme de leite", "nata ", "margarina"]],
  ["meat", ["carne", "frango", "peixe", "linguica", "salsicha", "presunto", "mortadela", "bacon", "file ", "picanha", "costela", "atum", "sardinha"]],
  ["bread", ["pao ", "paes ", "paozinho", "bolo", "biscoito", "bolacha", "torrada", "baguete", "croissant"]],
  ["coffee", ["cafe", "cha ", "filtro de cafe", "capsula"]],
  ["sweet", ["chocolate", "doce", "sorvete", "bala ", "balas ", "acucar", "geleia", "mel ", "sobremesa"]],
  ["drink", ["suco", "refrigerante", "cerveja", "vinho", "refri", "energetico", "bebida"]],
  ["water", ["agua"]],
  ["grain", ["arroz", "feijao", "macarrao", "massa", "farinha", "aveia", "lentilha", "milho", "oleo ", "azeite", "sal ", "molho", "tempero", "granola", "cereal"]],
  ["fruit", ["banana", "maca ", "macas ", "laranja", "uva", "limao", "limoes", "mamao", "manga", "morango", "abacaxi", "melancia", "melao", "pera ", "peras ", "abacate", "fruta"]],
  ["vegetable", ["alface", "tomate", "cebola", "alho", "batata", "cenoura", "couve", "brocolis", "abobr", "abobora", "pepino", "pimentao", "mandioca", "verdura", "legume", "salsinha", "cheiro verde", "rucula", "espinafre"]],
  ["tool", ["lampada", "pilha", "parafuso", "prego", "fita ", "tinta", "ferramenta", "extensao", "tomada"]],
  ["plant", ["planta", "vaso", "terra ", "adubo", "semente"]],
  ["gift", ["presente"]],
];

const plainWords = (title: string) => {
  const plain = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
  return ` ${plain.replace(/[^a-z0-9]+/g, " ").trim()} `;
};

const match = (table: [ArtKey, string[]][], title: string): ArtKey | null => {
  const words = plainWords(title);
  // A busca é pelo começo de uma palavra: "ler" não pode casar com o meio de outra.
  return table.find(([, hints]) => hints.some((hint) => words.includes(` ${hint}`)))?.[0] ?? null;
};

export const suggestShoppingArt = (title: string) => match(SHOPPING_HINTS, title);

/** Uma sugestão a partir do nome de um hábito, para a pessoa não precisar escolher. */
export function suggestArt(title: string): ArtKey | null {
  return match(HINTS, title);
}

