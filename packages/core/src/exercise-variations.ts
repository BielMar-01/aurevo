import type { Modality, Muscle } from "./workout";

/**
 * Variações de exercícios: cada uma é um exercício do catálogo, com nome e texto próprios, e
 * entra numa família com a base e as outras variações (a tela mostra "Variações" e a busca acha
 * todas pelo nome).
 */
type Row = [id: string, name: string, muscles: Muscle[], modalities: Modality[], howTo: string, timed?: "timed"];

export const VARIATION_ROWS: Row[] = [
  // Peito
  ["supino-inclinado-maquina", "Supino inclinado na máquina", ["chest", "shoulders", "triceps"], ["gym"], "Sentado com o encosto inclinado, empurre as pegadas para cima e à frente e volte devagar. Foca a parte alta do peito."],
  ["supino-smith", "Supino reto no Smith", ["chest", "triceps", "shoulders"], ["gym"], "Deitado sob a barra guiada, desça até o meio do peito e empurre. A barra guiada pede menos equilíbrio."],
  ["supino-pegada-neutra", "Supino com halteres, pegada neutra", ["chest", "triceps"], ["gym"], "Palmas voltadas uma para a outra, cotovelos junto ao corpo; desça e empurre. Poupa mais o ombro."],
  ["flexao-inclinada", "Flexão inclinada (mãos elevadas)", ["chest", "triceps", "shoulders"], ["bodyweight"], "Mãos num banco ou barra alta, corpo reto; desça o peito e empurre. Mais fácil que a flexão no chão."],
  ["flexao-joelhos", "Flexão com joelhos apoiados", ["chest", "triceps"], ["bodyweight"], "Joelhos no chão e tronco reto da cabeça aos joelhos; desça o peito e empurre. Boa para começar."],
  ["flexao-aberta", "Flexão com pegada aberta", ["chest", "shoulders"], ["bodyweight"], "Mãos mais afastadas que os ombros; desça com o corpo reto. Dá mais ênfase ao peito."],
  ["crossover-unilateral", "Crossover unilateral na polia", ["chest"], ["gym"], "Em pé de lado para a polia, traga uma mão de cada vez à frente do peito, sem girar o tronco."],
  // Costas
  ["puxada-unilateral", "Puxada unilateral na polia", ["back", "biceps"], ["gym"], "Sentado, puxe uma alça de cada vez em direção ao ombro, levando o cotovelo para baixo."],
  ["remada-curvada-supinada", "Remada curvada supinada", ["back", "biceps"], ["gym"], "Pegada com as palmas para cima; puxe a barra ao abdômen. Envolve mais o bíceps e a parte baixa das costas."],
  ["remada-pegada-aberta", "Remada baixa, pegada aberta", ["back", "shoulders"], ["gym"], "Barra reta na polia baixa, mãos afastadas; puxe ao peito abrindo os cotovelos. Foca o meio das costas."],
  ["remada-smith", "Remada no Smith", ["back", "biceps"], ["gym"], "Tronco inclinado, puxe a barra guiada em direção ao umbigo e desça com controle."],
  ["remada-apoiada", "Remada com apoio no banco inclinado", ["back", "biceps"], ["gym"], "Peito apoiado no banco inclinado, puxe os halteres para os lados do tronco. Poupa a lombar."],
  ["remada-polia-unilateral", "Remada unilateral na polia", ["back", "biceps"], ["gym"], "Puxe uma alça de cada vez até a cintura, com o tronco firme e o cotovelo rente ao corpo."],
  ["barra-fixa-neutra", "Barra fixa, pegada neutra", ["back", "biceps"], ["bodyweight", "gym"], "Palmas voltadas uma para a outra; puxe o peito à barra. Costuma ser mais confortável para os ombros."],
  ["barra-fixa-aberta", "Barra fixa, pegada aberta", ["back"], ["bodyweight", "gym"], "Mãos mais afastadas que os ombros; puxe o peito à barra. Dá mais ênfase às costas largas."],
  ["barra-australiana", "Remada na barra baixa (australiana)", ["back", "biceps"], ["bodyweight"], "Deitado sob a barra, corpo reto; puxe o peito à barra. Boa preparação para a barra fixa."],
  ["terra-hexagonal", "Terra com barra hexagonal", ["quads", "hamstrings", "glutes", "back"], ["gym"], "Dentro da barra hexagonal, empurre o chão e estenda quadril e joelhos juntos. Pede menos da lombar."],
  ["stiff-halteres", "Stiff com halteres", ["hamstrings", "glutes"], ["gym"], "Halteres rente às pernas, quadril para trás e joelhos levemente flexionados; desça e volte."],
  // Ombros
  ["desenvolvimento-sentado-barra", "Desenvolvimento sentado com barra", ["shoulders", "triceps"], ["gym"], "Sentado com as costas apoiadas, empurre a barra da altura do queixo até acima da cabeça."],
  ["desenvolvimento-em-pe", "Desenvolvimento em pé com halteres", ["shoulders", "triceps", "core"], ["gym"], "Em pé, abdômen firme, empurre os halteres acima da cabeça sem arquear a lombar."],
  ["desenvolvimento-unilateral", "Desenvolvimento unilateral com halter", ["shoulders", "triceps", "core"], ["gym"], "Um halter por vez acima da cabeça; o tronco resiste a inclinar. Corrige diferenças entre os lados."],
  ["desenvolvimento-smith", "Desenvolvimento no Smith", ["shoulders", "triceps"], ["gym"], "Sentado sob a barra guiada, empurre acima da cabeça e desça até a altura do queixo."],
  ["elevacao-lateral-sentado", "Elevação lateral sentado", ["shoulders"], ["gym"], "Sentado, suba os halteres até a linha do ombro sem usar o impulso das pernas."],
  ["elevacao-lateral-unilateral", "Elevação lateral unilateral inclinada", ["shoulders"], ["gym"], "Apoiado numa mão, incline o corpo para o lado e suba o halter livre até a linha do ombro."],
  ["elevacao-frontal-polia", "Elevação frontal na polia", ["shoulders"], ["gym"], "De costas para a polia baixa, suba o braço à frente até o ombro com tensão contínua."],
  ["elevacao-frontal-anilha", "Elevação frontal com anilha", ["shoulders"], ["gym"], "Segure a anilha com as duas mãos e suba à frente até a altura dos olhos, devagar."],
  ["crucifixo-inverso-polia", "Crucifixo inverso na polia", ["shoulders", "back"], ["gym"], "Polias cruzadas na altura do ombro; abra os braços para trás apertando as escápulas."],
  // Braços
  ["rosca-barra-w", "Rosca com barra W", ["biceps", "forearm"], ["gym"], "Barra curvada, pegada nas curvas; flexione os cotovelos sem balançar. Pede menos dos punhos."],
  ["rosca-inclinada", "Rosca em banco inclinado", ["biceps"], ["gym"], "Deitado de costas no banco inclinado, braços soltos atrás; flexione e alongue o bíceps por inteiro."],
  ["rosca-martelo-corda", "Rosca martelo na corda", ["biceps", "forearm"], ["gym"], "Na polia baixa com a corda, flexione os cotovelos com as palmas voltadas uma para a outra."],
  ["triceps-unilateral-polia", "Tríceps unilateral na polia", ["triceps"], ["gym"], "Uma mão por vez na polia alta, cotovelo junto ao corpo; estenda o braço até o fim."],
  ["triceps-frances-polia", "Tríceps francês na polia", ["triceps"], ["gym"], "De costas para a polia, corda atrás da cabeça; estenda os braços para cima sem abrir os cotovelos."],
  ["triceps-testa-halteres", "Tríceps testa com halteres", ["triceps"], ["gym"], "Deitado, halteres acima do peito; flexione só os cotovelos em direção à testa e estenda."],
  // Abdômen
  ["prancha-alta", "Prancha alta (mãos no chão)", ["core", "shoulders"], ["bodyweight"], "Apoiado nas mãos e pontas dos pés, corpo reto, abdômen firme, pelo tempo marcado.", "timed"],
  ["prancha-elevando-perna", "Prancha com elevação de perna", ["core", "glutes"], ["bodyweight"], "Em prancha, suba uma perna de cada vez sem girar o quadril, mantendo o corpo reto."],
  ["abdominal-declinado", "Abdominal no banco declinado", ["core"], ["gym", "bodyweight"], "Pés presos no banco declinado, suba o tronco contraindo o abdômen e desça com controle."],
  ["abdominal-obliquo", "Abdominal oblíquo (cruzado)", ["core"], ["bodyweight"], "Deitado, suba o tronco girando um ombro em direção ao joelho oposto, alternando os lados."],
  ["elevacao-pernas-barra", "Elevação de pernas na barra", ["core"], ["bodyweight", "gym", "cross"], "Pendurado, suba as pernas retas até a altura do quadril ou mais e desça sem balançar."],
  ["elevacao-joelhos", "Elevação de joelhos pendurado", ["core"], ["bodyweight", "gym"], "Pendurado, leve os joelhos ao peito e desça devagar. Mais fácil que subir as pernas retas."],
  // Pernas e glúteos
  ["agachamento-sumo", "Agachamento sumô com halter", ["quads", "glutes"], ["gym"], "Pés bem abertos, pontas para fora, halter entre as pernas; agache com o tronco ereto."],
  ["agachamento-caixa", "Agachamento na caixa", ["quads", "glutes"], ["gym", "bodyweight"], "Agache até sentar de leve na caixa, sem relaxar, e suba. Ajuda a controlar a profundidade."],
  ["agachamento-pausa", "Agachamento com pausa", ["quads", "glutes", "core"], ["gym"], "Na parte de baixo, segure um segundo ou dois antes de subir. Treina o controle e a técnica."],
  ["leg-press-45", "Leg press 45°", ["quads", "glutes"], ["gym"], "Plataforma inclinada, pés na largura dos ombros; desça até 90° nos joelhos e empurre."],
  ["leg-press-horizontal", "Leg press horizontal", ["quads", "glutes"], ["gym"], "Sentado de frente para a plataforma, empurre sem travar os joelhos e volte devagar."],
  ["leg-press-pes-altos", "Leg press com pés altos", ["glutes", "hamstrings"], ["gym"], "Pés no alto da plataforma; desça com o quadril para trás. Dá mais ênfase a glúteos e posterior."],
  ["leg-press-unilateral", "Leg press unilateral", ["quads", "glutes"], ["gym"], "Uma perna por vez na plataforma, com o quadril apoiado. Corrige diferenças entre as pernas."],
  ["afundo-reverso", "Afundo reverso", ["quads", "glutes"], ["gym", "bodyweight"], "Dê um passo para trás e desça o joelho ao chão; volte pela perna da frente. Poupa o joelho."],
  ["afundo-lateral", "Afundo lateral", ["quads", "glutes"], ["gym", "bodyweight"], "Passo largo para o lado, quadril para trás, perna de apoio dobrada e a outra esticada; volte."],
  ["afundo-smith", "Afundo no Smith", ["quads", "glutes"], ["gym"], "Um pé à frente sob a barra guiada; desça o joelho de trás e suba. Dá mais estabilidade."],
  ["extensora-unilateral", "Cadeira extensora unilateral", ["quads"], ["gym"], "Estenda um joelho por vez e desça devagar. Mostra e corrige diferenças entre as pernas."],
  ["flexora-em-pe", "Flexora em pé unilateral", ["hamstrings"], ["gym"], "Em pé na máquina, flexione um joelho por vez trazendo o calcanhar ao glúteo."],
  ["flexora-nordica", "Flexora nórdica", ["hamstrings"], ["bodyweight"], "Joelhos no chão, pés presos; incline o corpo à frente o mais devagar que puder e volte com ajuda das mãos."],
  ["hip-thrust-maquina", "Hip thrust na máquina", ["glutes", "hamstrings"], ["gym"], "Costas no apoio, suba o quadril contraindo os glúteos e desça com controle."],
  ["ponte-unilateral", "Ponte de glúteos unilateral", ["glutes", "hamstrings"], ["bodyweight"], "Uma perna esticada no ar; suba o quadril com a outra e desça devagar, sem girar o corpo."],
  ["coice-maquina", "Coice na máquina", ["glutes"], ["gym"], "Apoiado na máquina, empurre a plataforma para trás com uma perna e volte devagar."],
  ["coice-quatro-apoios", "Coice no solo (quatro apoios)", ["glutes"], ["bodyweight"], "Em quatro apoios, estenda uma perna para trás e para cima contraindo o glúteo; alterne."],
  ["abducao-polia", "Abdução de quadril na polia", ["glutes"], ["gym"], "Tornozeleira na polia baixa; afaste a perna para o lado, sem inclinar o tronco, e volte devagar."],
  ["abducao-deitado", "Abdução de quadril deitado", ["glutes"], ["bodyweight"], "Deitado de lado, perna de cima esticada; suba-a sem girar o quadril e desça devagar."],
  ["abducao-elastico", "Abdução com elástico", ["glutes"], ["bodyweight"], "Elástico acima dos joelhos ou tornozelos; afaste as pernas contra a resistência e volte."],
  ["caminhada-lateral-elastico", "Caminhada lateral com elástico", ["glutes"], ["bodyweight"], "Elástico nas pernas, joelhos levemente flexionados; dê passos laterais mantendo a tensão."],
  ["aducao-polia", "Adução de quadril na polia", ["quads"], ["gym"], "Tornozeleira na polia baixa; leve a perna à frente e para dentro, cruzando o corpo, e volte."],
  ["panturrilha-unilateral", "Panturrilha unilateral em degrau", ["calves"], ["bodyweight", "gym"], "Em pé numa perna só na ponta de um degrau; suba e desça alongando bem, com apoio leve na parede."],
  ["panturrilha-smith", "Panturrilha no Smith", ["calves"], ["gym"], "Barra guiada nos ombros, pontas dos pés num apoio; suba o máximo e desça alongando."],
  ["panturrilha-burrinho", "Panturrilha burrinho", ["calves"], ["gym", "bodyweight"], "Tronco inclinado à frente, apoiado; suba na ponta dos pés e desça alongando a panturrilha."],
];

/**
 * As famílias: o primeiro é a base. Cada exercício está em uma família só, e ela precisa de pelo
 * menos dois membros.
 */
export const FAMILIES: Record<string, { label: string; members: string[] }> = {
  supino: {
    label: "Supino",
    members: ["supino-reto", "supino-reto-halteres", "supino-smith", "supino-pegada-neutra", "supino-inclinado", "supino-inclinado-barra", "supino-inclinado-maquina", "supino-declinado", "supino-maquina", "supino-fechado"],
  },
  flexao: { label: "Flexão", members: ["flexao", "flexao-declinada", "flexao-diamante", "flexao-inclinada", "flexao-joelhos", "flexao-aberta"] },
  crucifixo: { label: "Crucifixo e crossover", members: ["crucifixo", "crucifixo-inclinado", "peck-deck", "crossover", "crossover-baixo", "crossover-unilateral"] },
  puxada: { label: "Puxada", members: ["puxada-frontal", "puxada-supinada", "puxada-triangulo", "puxada-unilateral", "pulldown-corda"] },
  remada: {
    label: "Remada",
    members: ["remada-curvada", "remada-curvada-supinada", "remada-baixa", "remada-pegada-aberta", "remada-unilateral", "remada-polia-unilateral", "remada-apoiada", "remada-smith", "remada-cavalinho", "remada-maquina", "barra-australiana"],
  },
  "barra-fixa": { label: "Barra fixa", members: ["barra-fixa", "barra-fixa-supinada", "barra-fixa-neutra", "barra-fixa-aberta"] },
  terra: { label: "Levantamento terra", members: ["levantamento-terra", "terra-romeno", "terra-sumo", "terra-hexagonal", "stiff", "stiff-halteres", "stiff-unilateral"] },
  desenvolvimento: {
    label: "Desenvolvimento",
    members: ["desenvolvimento", "desenvolvimento-sentado-barra", "desenvolvimento-em-pe", "desenvolvimento-unilateral", "desenvolvimento-barra", "desenvolvimento-maquina", "desenvolvimento-smith", "arnold"],
  },
  "elevacao-lateral": { label: "Elevação lateral", members: ["elevacao-lateral", "elevacao-lateral-sentado", "elevacao-lateral-unilateral", "elevacao-lateral-polia"] },
  "elevacao-frontal": { label: "Elevação frontal", members: ["elevacao-frontal", "elevacao-frontal-polia", "elevacao-frontal-anilha"] },
  "deltoide-posterior": { label: "Parte de trás do ombro", members: ["crucifixo-inverso", "crucifixo-inverso-maquina", "crucifixo-inverso-polia", "face-pull"] },
  rosca: {
    label: "Rosca",
    members: ["rosca-direta", "rosca-barra-w", "rosca-alternada", "rosca-inclinada", "rosca-martelo", "rosca-martelo-corda", "rosca-scott", "rosca-concentrada", "rosca-polia", "rosca-inversa"],
  },
  triceps: {
    label: "Tríceps",
    members: ["triceps-polia", "triceps-corda", "triceps-unilateral-polia", "triceps-testa", "triceps-testa-halteres", "triceps-frances", "triceps-frances-polia", "triceps-coice"],
  },
  prancha: { label: "Prancha", members: ["prancha", "prancha-alta", "prancha-lateral", "prancha-elevando-perna"] },
  abdominal: {
    label: "Abdominal",
    members: ["abdominal", "abdominal-declinado", "abdominal-obliquo", "abdominal-infra", "abdominal-bicicleta", "abdominal-maquina", "abdominal-polia"],
  },
  "elevacao-pernas": { label: "Elevação de pernas", members: ["elevacao-pernas", "elevacao-pernas-barra", "elevacao-joelhos"] },
  agachamento: {
    label: "Agachamento",
    members: ["agachamento-barra", "agachamento-livre", "agachamento-frontal", "agachamento-smith", "agachamento-hack", "agachamento-bulgaro", "agachamento-sumo", "agachamento-caixa", "agachamento-pausa"],
  },
  "leg-press": { label: "Leg press", members: ["leg-press", "leg-press-45", "leg-press-horizontal", "leg-press-pes-altos", "leg-press-unilateral"] },
  afundo: { label: "Afundo", members: ["afundo", "afundo-reverso", "afundo-lateral", "afundo-smith", "passada", "step-up"] },
  "perna-isolados": {
    label: "Extensora e flexora",
    members: ["cadeira-extensora", "extensora-unilateral", "mesa-flexora", "cadeira-flexora", "flexora-em-pe", "flexora-nordica"],
  },
  gluteos: {
    label: "Glúteos",
    members: ["hip-thrust", "hip-thrust-maquina", "elevacao-pelvica", "ponte-gluteos", "ponte-unilateral", "coice-polia", "coice-maquina", "coice-quatro-apoios"],
  },
  abducao: { label: "Abdução de quadril", members: ["cadeira-abdutora", "abducao-polia", "abducao-deitado", "abducao-elastico", "caminhada-lateral-elastico"] },
  aducao: { label: "Adução de quadril", members: ["cadeira-adutora", "aducao-polia"] },
  panturrilha: {
    label: "Panturrilha",
    members: ["panturrilha-pe", "panturrilha-sentado", "panturrilha-leg-press", "panturrilha-unilateral", "panturrilha-smith", "panturrilha-burrinho"],
  },
  swing: { label: "Swing de kettlebell", members: ["kettlebell-swing", "kb-swing-um-braco"] },
  snatch: { label: "Snatch", members: ["snatch", "kettlebell-snatch", "dumbbell-snatch"] },
  clean: { label: "Clean", members: ["power-clean", "kettlebell-clean", "sandbag-clean", "clean-and-jerk"] },
};

const FAMILY_OF = new Map<string, string>(
  Object.entries(FAMILIES).flatMap(([key, { members }]) => members.map((id) => [id, key] as const)),
);

/** A família do exercício (chave e nome), se ele tiver variações. */
export function familyOf(id: string): { key: string; label: string } | null {
  const key = FAMILY_OF.get(id);
  return key ? { key, label: FAMILIES[key]!.label } : null;
}

/** Os outros exercícios da mesma família, na ordem dela. */
export function variationsOf(id: string): string[] {
  const key = FAMILY_OF.get(id);
  return key ? FAMILIES[key]!.members.filter((member) => member !== id) : [];
}
