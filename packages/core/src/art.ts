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
  run: "Corrida",
  swim: "Natação",
  stretch: "Alongamento",
  pill: "Remédio",
  tooth: "Dentes",
  shower: "Banho",
  idea: "Ideia",
  laptop: "Computador",
  calendar: "Agenda",
  target: "Meta",
  laundry: "Roupa lavada",
  dishes: "Louça",
  trash: "Lixo",
  bed: "Cama",
  child: "Filhos",
  briefcase: "Trabalho",
  phone: "Ligação",
  mail: "E-mail",
  card: "Contas",
  game: "Jogos",
  movie: "Filme",
  camera: "Fotos",
  paint: "Pintura",
  sun: "Ar livre",
  smile: "Gratidão",
} as const;

/** "Sem imagem": a pessoa tirou a ilustração e não quer a sugerida pelo nome. */
export const NO_ART = "none";

export type ArtKey = keyof typeof ARTS;
export const ART_KEYS = Object.keys(ARTS) as ArtKey[];

/** O ícone das listas fixas. As listas criadas começam sem ícone. */
export const FIXED_LIST_ARTS: Record<string, ArtKey> = { market: "market", house: "home", wishes: "gift" };

export interface ArtCategory {
  key: string;
  label: string;
  arts: ArtKey[];
}

/** Hábitos e tarefas: a galeria por assunto, para achar sem rolar tudo. */
export const HABIT_CATEGORIES: ArtCategory[] = [
  { key: "body", label: "Corpo e saúde", arts: ["gym", "run", "walk", "bike", "swim", "stretch", "meditate", "sleep", "health", "pill", "tooth", "shower"] },
  { key: "food", label: "Comida e bebida", arts: ["water", "food", "coffee"] },
  { key: "mind", label: "Mente e estudo", arts: ["book", "study", "language", "write", "idea", "target", "calendar"] },
  { key: "home", label: "Casa e família", arts: ["home", "laundry", "dishes", "trash", "bed", "plant", "pet", "child", "heart"] },
  { key: "work", label: "Trabalho e dinheiro", arts: ["briefcase", "laptop", "phone", "mail", "money", "card"] },
  { key: "leisure", label: "Lazer e criação", arts: ["music", "game", "movie", "camera", "paint", "sun"] },
  { key: "spirit", label: "Espírito e gratidão", arts: ["faith", "smile"] },
];

/** Compras: a galeria por tipo de produto. */
export const SHOPPING_CATEGORIES: ArtCategory[] = [
  { key: "fresh", label: "Alimentos frescos", arts: ["fruit", "vegetable", "meat", "fish", "egg", "dairy", "bread"] },
  { key: "pantry", label: "Mantimentos e doces", arts: ["grain", "sweet", "snack", "frozen"] },
  { key: "drinks", label: "Bebidas", arts: ["drink", "coffee", "water"] },
  { key: "clean", label: "Limpeza e casa", arts: ["cleaning", "kitchen", "tool", "home", "plant"] },
  { key: "care", label: "Cuidados", arts: ["hygiene", "beauty", "health", "baby", "pet"] },
  { key: "other", label: "Outros", arts: ["market", "clothes", "electronics", "office", "car", "party", "travel", "gift"] },
];

const flatten = (categories: ArtCategory[]) => [...new Set(categories.flatMap((category) => category.arts))];

/** A parte da galeria oferecida em cada tela. */
export const HABIT_ARTS: ArtKey[] = flatten(HABIT_CATEGORIES);
export const SHOPPING_ARTS: ArtKey[] = flatten(SHOPPING_CATEGORIES);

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
  ["run", ["corrida", "correr", "running"]],
  ["swim", ["nata", "piscina", "nadar"]],
  ["stretch", ["alongar", "alongamento", "pilates"]],
  ["pill", ["remedio", "medicamento", "pilula", "vitamina", "suplemento"]],
  ["tooth", ["dente", "dentista", "escovar", "fio dental"]],
  ["shower", ["banho", "tomar banho", "skincare"]],
  ["idea", ["ideia", "brainstorm", "planejar", "criar"]],
  ["laptop", ["computador", "notebook", "programar", "codigo", "relatorio"]],
  ["calendar", ["agenda", "consulta", "reuniao", "marcar", "agendar"]],
  ["target", ["meta", "objetivo", "foco"]],
  ["laundry", ["lavar roupa", "roupa", "varal", "passar roupa", "lavanderia"]],
  ["dishes", ["lavar louca", "louca", "pratos"]],
  ["trash", ["lixo", "tirar o lixo", "reciclar"]],
  ["bed", ["arrumar a cama", "trocar roupa de cama", "lencol"]],
  ["child", ["filho", "filha", "crianca", "escola", "bebe", "licao"]],
  ["briefcase", ["trabalho", "projeto", "cliente", "proposta", "chefe"]],
  ["phone", ["ligar", "telefonar", "telefone", "chamada"]],
  ["mail", ["email", "e-mail", "carta", "responder mensagem", "correio"]],
  ["card", ["pagar", "boleto", "fatura", "conta de", "imposto"]],
  ["game", ["jogar", "videogame", "jogo", "tabuleiro"]],
  ["movie", ["filme", "serie", "cinema", "assistir"]],
  ["camera", ["foto", "fotografar", "camera", "album"]],
  ["paint", ["pintar", "desenhar", "desenho", "arte", "artesanato"]],
  ["sun", ["sol", "ao ar livre", "parque", "praia", "acampar"]],
  ["smile", ["gratidao", "grato", "sorrir", "elogiar", "gentileza"]],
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

